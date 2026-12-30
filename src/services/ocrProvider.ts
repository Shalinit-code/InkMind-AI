import { GoogleGenAI } from '@google/genai';
import { clampBox, classifyToken } from '../utils/ocrAnalysis.ts';
import type { BoundingBox2D, OcrLine, OcrToken } from '../types/ocr.ts';

export interface RawOcrOutput {
  fullText: string;
  lines: OcrLine[];
  tokens: OcrToken[];
  overallConfidence: number | null;
  language: string;
  handwritingStyle: string;
  provider: string;
}

export interface OcrProvider {
  name: string;
  recognize(imageBase64: string, mimeType: string): Promise<RawOcrOutput>;
}

const OCR_JSON_SCHEMA = {
  type: 'object',
  properties: {
    fullText: {
      type: 'string',
      description:
        'Complete exact transcription of all handwritten and printed text visible in the image, preserving line breaks accurately.',
    },
    language: {
      type: 'string',
      description: 'Primary detected language (e.g. English).',
    },
    handwritingStyle: {
      type: 'string',
      description:
        'Short description of writing style (e.g. Neat print, Cursive, Mixed print and digits, Angled notes).',
    },
    lines: {
      type: 'array',
      description: 'Ordered text lines from top to bottom.',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          lineIndex: { type: 'integer' },
          box_2d: {
            type: 'array',
            description:
              'Normalized bounding box [ymin, xmin, ymax, xmax] with integers 0 to 1000.',
            items: { type: 'integer' },
          },
        },
        required: ['text', 'lineIndex', 'box_2d'],
      },
    },
    tokens: {
      type: 'array',
      description:
        'Every individual word, number, standalone symbol, or punctuation token in reading order with tight bounding box coordinates.',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          confidence: {
            type: 'number',
            description:
              'Estimated recognition confidence between 0.0 and 1.0 based on legibility.',
          },
          lineIndex: { type: 'integer' },
          box_2d: {
            type: 'array',
            description:
              'Tight normalized bounding box [ymin, xmin, ymax, xmax] with integers 0 to 1000.',
            items: { type: 'integer' },
          },
        },
        required: ['text', 'lineIndex', 'box_2d'],
      },
    },
  },
  required: ['fullText', 'lines', 'tokens', 'language', 'handwritingStyle'],
};

function parseBox(raw: unknown): BoundingBox2D {
  if (Array.isArray(raw) && raw.length === 4) {
    const nums = raw.map((n) => (typeof n === 'number' && Number.isFinite(n) ? n : 0));
    return clampBox([nums[0], nums[1], nums[2], nums[3]]);
  }
  return [0, 0, 100, 100];
}

function createGeminiClient() {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'OCR service is not configured. Please add GEMINI_API_KEY in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export class GeminiHandwritingOcrProvider implements OcrProvider {
  public readonly name = 'InkMind Vision OCR (Gemini)';

  async recognize(imageBase64: string, mimeType: string): Promise<RawOcrOutput> {
    const ai = createGeminiClient();

    const prompt = [
      'Carefully transcribe every visible handwritten and printed character in this image.',
      'Capture English letters (A-Z, a-z), digits (0-9), numbers, emails, URLs, words, sentences, punctuation, and special characters like @, #, +, =, -, /, :, !, ?. ',
      'Handle blurry, rotated, tilted, shadowed, or low-contrast writing accurately without hallucinating words that are not present.',
      'For every line and every individual whitespace-separated token (word, number, standalone symbol), return tight normalized bounding box coordinates [ymin, xmin, ymax, xmax] on a 0 to 1000 scale where (0,0) is top-left and (1000,1000) is bottom-right.',
      'Assign an honest confidence score from 0.0 to 1.0 for each token based strictly on how legible the ink strokes are.',
      'If the image contains no readable text, return an empty fullText string and empty arrays for lines and tokens.',
      'Return only JSON matching the requested schema.',
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      system_instruction:
        'You are a precision handwriting OCR and document layout localization engine. Never invent, extrapolate, or substitute words that are not visibly written in the image.',
      input: [
        {
          type: 'image',
          mime_type: mimeType,
          data: imageBase64,
        },
        {
          type: 'text',
          text: prompt,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: OCR_JSON_SCHEMA,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      throw new Error('OCR engine returned an empty response. Please try again.');
    }

    let parsed: {
      fullText?: string;
      language?: string;
      handwritingStyle?: string;
      lines?: Array<{ text?: string; lineIndex?: number; box_2d?: unknown }>;
      tokens?: Array<{
        text?: string;
        confidence?: number;
        lineIndex?: number;
        box_2d?: unknown;
      }>;
    };

    try {
      parsed = JSON.parse(rawText);
    } catch {
      const cleaned = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```\s*$/, '')
        .trim();
      parsed = JSON.parse(cleaned);
    }

    const lines: OcrLine[] = Array.isArray(parsed.lines)
      ? parsed.lines
          .filter((l) => typeof l?.text === 'string' && l.text.trim().length > 0)
          .map((l, idx) => ({
            text: l.text!.trim(),
            lineIndex: typeof l.lineIndex === 'number' ? l.lineIndex : idx,
            box_2d: parseBox(l.box_2d),
          }))
      : [];

    const tokens: OcrToken[] = Array.isArray(parsed.tokens)
      ? parsed.tokens
          .filter((t) => typeof t?.text === 'string' && t.text.trim().length > 0)
          .map((t) => {
            const text = t.text!.trim();
            const rawConf = t.confidence;
            const confidence =
              typeof rawConf === 'number' && Number.isFinite(rawConf)
                ? Math.max(0, Math.min(1, rawConf > 1 ? rawConf / 100 : rawConf))
                : null;
            return {
              text,
              confidence,
              box_2d: parseBox(t.box_2d),
              lineIndex: typeof t.lineIndex === 'number' ? t.lineIndex : 0,
              category: classifyToken(text),
            };
          })
      : [];

    const fullText =
      typeof parsed.fullText === 'string'
        ? parsed.fullText.trim()
        : lines.map((l) => l.text).join('\n');

    const confValues = tokens
      .map((t) => t.confidence)
      .filter((c): c is number => typeof c === 'number' && Number.isFinite(c));
    const overallConfidence =
      confValues.length > 0
        ? confValues.reduce((sum, val) => sum + val, 0) / confValues.length
        : null;

    return {
      fullText,
      lines,
      tokens,
      overallConfidence,
      language: typeof parsed.language === 'string' && parsed.language ? parsed.language : 'English',
      handwritingStyle:
        typeof parsed.handwritingStyle === 'string' ? parsed.handwritingStyle : '',
      provider: this.name,
    };
  }
}

export function getOcrProvider(): OcrProvider {
  return new GeminiHandwritingOcrProvider();
}

import type {
  BoundingBox2D,
  CharacterStats,
  OcrToken,
  SearchMatch,
} from '../types/ocr.ts';

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
] as const;

export const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'] as const;
export const MAX_IMAGE_FILE_BYTES = 12 * 1024 * 1024; // 12 MB

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export function validateImageFileMeta(
  filename: string,
  mimeType: string,
  sizeBytes: number
): FileValidationResult {
  const lowerName = (filename || '').toLowerCase();
  const hasValidExt = ALLOWED_IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const normalizedMime = (mimeType || '').toLowerCase();
  const hasValidMime = (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(normalizedMime);

  if (!hasValidMime && !hasValidExt) {
    return {
      valid: false,
      error: 'Unsupported file format. Please upload a JPG, JPEG, PNG, or WEBP image.',
    };
  }

  if (sizeBytes <= 0) {
    return {
      valid: false,
      error: 'The selected file is empty. Please choose a valid image.',
    };
  }

  if (sizeBytes > MAX_IMAGE_FILE_BYTES) {
    return {
      valid: false,
      error: `Image is too large (${(sizeBytes / (1024 * 1024)).toFixed(1)} MB). Maximum allowed size is 12 MB.`,
    };
  }

  return { valid: true };
}

export function classifyToken(text: string): 'word' | 'number' | 'symbol' | 'mixed' {
  const trimmed = text.trim();
  if (!trimmed) return 'symbol';
  if (/^[A-Za-z]+$/.test(trimmed)) return 'word';
  if (/^\d+([.,]\d+)?$/.test(trimmed)) return 'number';
  if (/^[^A-Za-z0-9\s]+$/.test(trimmed)) return 'symbol';
  return 'mixed';
}

export function computeCharacterStats(text: string): CharacterStats {
  const safeText = text || '';
  const totalChars = safeText.length;
  let uppercaseLetters = 0;
  let lowercaseLetters = 0;
  let digits = 0;
  let spaces = 0;
  let punctuationAndSymbols = 0;
  const uniqueSet = new Set<string>();
  const symbolSet = new Set<string>();

  for (const ch of safeText) {
    if (/\s/.test(ch)) {
      spaces += 1;
      continue;
    }
    uniqueSet.add(ch);
    if (/[A-Z]/.test(ch)) {
      uppercaseLetters += 1;
    } else if (/[a-z]/.test(ch)) {
      lowercaseLetters += 1;
    } else if (/[0-9]/.test(ch)) {
      digits += 1;
    } else {
      punctuationAndSymbols += 1;
      symbolSet.add(ch);
    }
  }

  const lines = safeText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0).length;

  const words = safeText
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0).length;

  const numbersFound = safeText.match(/\d+(?:[.,]\d+)?/g) ?? [];

  return {
    totalChars,
    nonSpaceChars: totalChars - spaces,
    letters: uppercaseLetters + lowercaseLetters,
    uppercaseLetters,
    lowercaseLetters,
    digits,
    words,
    lines,
    spaces,
    punctuationAndSymbols,
    numbersFound,
    symbolsFound: Array.from(symbolSet),
    uniqueChars: uniqueSet.size,
  };
}

export function clampBox(box: BoundingBox2D): BoundingBox2D {
  const ymin = Math.max(0, Math.min(1000, Math.round(box[0])));
  const xmin = Math.max(0, Math.min(1000, Math.round(box[1])));
  const ymax = Math.max(ymin + 1, Math.min(1000, Math.round(box[2])));
  const xmax = Math.max(xmin + 1, Math.min(1000, Math.round(box[3])));
  return [ymin, xmin, ymax, xmax];
}

export function normalizeBoxToPercent(box: BoundingBox2D): {
  top: number;
  left: number;
  width: number;
  height: number;
} {
  const [ymin, xmin, ymax, xmax] = clampBox(box);
  return {
    top: ymin / 10,
    left: xmin / 10,
    width: Math.max(0.4, (xmax - xmin) / 10),
    height: Math.max(0.4, (ymax - ymin) / 10),
  };
}

function unionBoxes(boxes: BoundingBox2D[]): BoundingBox2D {
  let ymin = Infinity;
  let xmin = Infinity;
  let ymax = -Infinity;
  let xmax = -Infinity;
  for (const b of boxes) {
    ymin = Math.min(ymin, b[0]);
    xmin = Math.min(xmin, b[1]);
    ymax = Math.max(ymax, b[2]);
    xmax = Math.max(xmax, b[3]);
  }
  return clampBox([ymin, xmin, ymax, xmax]);
}

function sliceHorizontalBox(
  box: BoundingBox2D,
  startIdx: number,
  matchLen: number,
  totalLen: number
): BoundingBox2D {
  if (totalLen <= 0 || (startIdx === 0 && matchLen >= totalLen)) {
    return clampBox(box);
  }
  const [ymin, xmin, ymax, xmax] = box;
  const width = xmax - xmin;
  const subXmin = xmin + (startIdx / totalLen) * width;
  const subXmax = xmin + ((startIdx + matchLen) / totalLen) * width;
  return clampBox([ymin, subXmin, ymax, subXmax]);
}

export function findMatchesInOcr(
  tokens: OcrToken[],
  query: string,
  caseSensitive = false
): SearchMatch[] {
  const rawQuery = query ?? '';
  const trimmedQuery = rawQuery.trim();
  if (!trimmedQuery || tokens.length === 0) {
    return [];
  }

  const compareQuery = caseSensitive ? trimmedQuery : trimmedQuery.toLowerCase();
  const isPhrase = /\s+/.test(trimmedQuery);
  const matches: SearchMatch[] = [];

  if (isPhrase) {
    const queryWords = compareQuery.split(/\s+/).filter(Boolean);
    const maxStart = tokens.length - queryWords.length;
    for (let i = 0; i <= maxStart; i++) {
      let allMatch = true;
      const matchedTokens: OcrToken[] = [];
      for (let j = 0; j < queryWords.length; j++) {
        const token = tokens[i + j];
        const tText = caseSensitive ? token.text : token.text.toLowerCase();
        const cleanedToken = tText.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, '');
        const cleanedQuery = queryWords[j].replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, '');
        if (tText === queryWords[j] || (cleanedQuery && cleanedToken === cleanedQuery)) {
          matchedTokens.push(token);
        } else {
          allMatch = false;
          break;
        }
      }
      if (allMatch && matchedTokens.length > 0) {
        const confidences = matchedTokens
          .map((t) => t.confidence)
          .filter((c): c is number => typeof c === 'number' && !Number.isNaN(c));
        const avgConfidence =
          confidences.length > 0
            ? confidences.reduce((a, b) => a + b, 0) / confidences.length
            : null;
        matches.push({
          id: `phrase-${i}-${matches.length}`,
          matchedText: matchedTokens.map((t) => t.text).join(' '),
          tokenText: matchedTokens.map((t) => t.text).join(' '),
          lineIndex: matchedTokens[0].lineIndex,
          box_2d: unionBoxes(matchedTokens.map((t) => t.box_2d)),
          confidence: avgConfidence,
          matchType: 'phrase',
        });
      }
    }
    return matches;
  }

  // Single token, character, digit, or symbol search (finds EVERY occurrence inside every token)
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const haystack = caseSensitive ? token.text : token.text.toLowerCase();
    if (!haystack) continue;

    if (haystack === compareQuery) {
      matches.push({
        id: `tok-${i}-0`,
        matchedText: token.text,
        tokenText: token.text,
        lineIndex: token.lineIndex,
        box_2d: clampBox(token.box_2d),
        confidence: token.confidence,
        matchType: 'exact-token',
      });
      continue;
    }

    let searchFrom = 0;
    let occIdx = 0;
    while (searchFrom <= haystack.length - compareQuery.length) {
      const foundAt = haystack.indexOf(compareQuery, searchFrom);
      if (foundAt === -1) break;
      const subBox = sliceHorizontalBox(
        token.box_2d,
        foundAt,
        compareQuery.length,
        token.text.length
      );
      matches.push({
        id: `sub-${i}-${occIdx}`,
        matchedText: token.text.slice(foundAt, foundAt + compareQuery.length),
        tokenText: token.text,
        lineIndex: token.lineIndex,
        box_2d: subBox,
        confidence: token.confidence,
        matchType: 'substring',
      });
      searchFrom = foundAt + compareQuery.length;
      occIdx += 1;
    }
  }

  return matches;
}

export function formatConfidence(confidence: number | null | undefined): string {
  if (typeof confidence !== 'number' || Number.isNaN(confidence)) {
    return 'Not reported';
  }
  const pct = confidence <= 1 ? confidence * 100 : confidence;
  return `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`;
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '0 ms';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

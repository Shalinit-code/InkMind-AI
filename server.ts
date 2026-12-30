import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import multer from 'multer';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { getOcrProvider } from './src/services/ocrProvider.ts';
import {
  computeCharacterStats,
  findMatchesInOcr,
  MAX_IMAGE_FILE_BYTES,
  validateImageFileMeta,
} from './src/utils/ocrAnalysis.ts';
import type { OcrToken } from './src/types/ocr.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env['NODE_ENV'] === 'production';
const PORT = Number(process.env['PORT'] || 3000);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

// CORS headers for cross-origin preview or separate frontend usage
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

// Memory storage avoids writing temporary user images to disk
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_FILE_BYTES, files: 1 },
});

function parseDataUrl(dataUrl: string): { mimeType: string; base64: string } | null {
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i.exec(dataUrl);
  if (!match) return null;
  const normalizedMime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  return {
    mimeType: normalizedMime,
    base64: match[2].replace(/\s+/g, ''),
  };
}

function safeJsonParse<T>(input: unknown, fallback: T): T {
  if (typeof input !== 'string') return fallback;
  try {
    return JSON.parse(input) as T;
  } catch {
    return fallback;
  }
}

// Health Check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'InkMind AI',
    ocrConfigured: Boolean(
      process.env['GEMINI_API_KEY'] && process.env['GEMINI_API_KEY'] !== 'MY_GEMINI_API_KEY'
    ),
    databaseConfigured: Boolean(
      process.env['SQL_HOST'] && process.env['SQL_DB_NAME'] && process.env['SQL_USER']
    ),
    timestamp: new Date().toISOString(),
  });
});

// Public handwriting OCR processing
app.post(
  '/api/recognition/process',
  upload.single('image'),
  async (req: Request, res: Response) => {
    const startMs = Date.now();
    try {
      let base64 = '';
      let mimeType = 'image/png';
      let filename = 'handwriting.png';
      let originalImageData = '';
      let enhancedImageData: string | null = null;

      if (req.file) {
        const validation = validateImageFileMeta(
          req.file.originalname,
          req.file.mimetype,
          req.file.size
        );
        if (!validation.valid) {
          res.status(400).json({ error: validation.error });
          return;
        }
        mimeType = req.file.mimetype === 'image/jpg' ? 'image/jpeg' : req.file.mimetype;
        filename = req.file.originalname.slice(0, 140);
        base64 = req.file.buffer.toString('base64');
        originalImageData = `data:${mimeType};base64,${base64}`;
      } else if (typeof req.body?.imageData === 'string') {
        const parsed = parseDataUrl(req.body.imageData);
        if (!parsed) {
          res.status(400).json({
            error: 'Invalid image payload. Expected a base64 JPG, JPEG, PNG, or WEBP image.',
          });
          return;
        }
        const approxBytes = Math.floor((parsed.base64.length * 3) / 4);
        const validation = validateImageFileMeta(
          String(req.body.filename || 'handwriting.png'),
          parsed.mimeType,
          approxBytes
        );
        if (!validation.valid) {
          res.status(400).json({ error: validation.error });
          return;
        }
        mimeType = parsed.mimeType;
        base64 = parsed.base64;
        filename = String(req.body.filename || 'handwriting.png').slice(0, 140);
        originalImageData = `data:${mimeType};base64,${base64}`;
      } else {
        res.status(400).json({ error: 'Please provide an image file to recognize.' });
        return;
      }

      // If client sent an enhanced image for OCR input, prefer it for recognition while keeping both
      let ocrBase64 = base64;
      let ocrMime = mimeType;
      if (typeof req.body?.enhancedImageData === 'string') {
        const enhParsed = parseDataUrl(req.body.enhancedImageData);
        if (enhParsed) {
          enhancedImageData = `data:${enhParsed.mimeType};base64,${enhParsed.base64}`;
          if (req.body.useEnhancedForOcr === true || req.body.useEnhancedForOcr === 'true') {
            ocrBase64 = enhParsed.base64;
            ocrMime = enhParsed.mimeType;
          }
        }
      }

      const provider = getOcrProvider();
      const ocrResult = await provider.recognize(ocrBase64, ocrMime);
      const processingTimeMs = Date.now() - startMs;
      const stats = computeCharacterStats(ocrResult.fullText);

      const blurScoreRaw = Number(req.body?.blurScore);
      const blurScore = Number.isFinite(blurScoreRaw) ? blurScoreRaw : null;
      const blurLabel =
        typeof req.body?.blurLabel === 'string' && req.body.blurLabel.trim()
          ? req.body.blurLabel.trim().slice(0, 40)
          : null;
      const imageWidth = Number.isFinite(Number(req.body?.imageWidth))
        ? Math.max(0, Math.round(Number(req.body.imageWidth)))
        : 0;
      const imageHeight = Number.isFinite(Number(req.body?.imageHeight))
        ? Math.max(0, Math.round(Number(req.body.imageHeight)))
        : 0;
      const titleInput =
        typeof req.body?.title === 'string' && req.body.title.trim()
          ? req.body.title.trim().slice(0, 120)
          : filename.replace(/\.[^.]+$/, '') || 'Handwriting Scan';
      const enhancementOptions =
        typeof req.body?.enhancementOptions === 'string'
          ? safeJsonParse(req.body.enhancementOptions, undefined)
          : req.body?.enhancementOptions;

      res.json({
        title: titleInput,
        originalFilename: filename,
        originalMime: mimeType,
        originalImageData,
        enhancedImageData,
        extractedText: ocrResult.fullText,
        editedText: ocrResult.fullText,
        confidence: ocrResult.overallConfidence,
        processingTimeMs,
        blurScore,
        blurLabel,
        provider: ocrResult.provider,
        handwritingStyle: ocrResult.handwritingStyle,
        language: ocrResult.language,
        imageWidth,
        imageHeight,
        tokens: ocrResult.tokens,
        lines: ocrResult.lines,
        stats,
        enhancementOptions,
        savedToCloud: false,
        createdAt: new Date().toISOString(),
      });
    } catch (error: unknown) {
      console.error('OCR processing failed:', error);
      const rawMessage = error instanceof Error ? error.message : 'Handwriting recognition failed.';
      const status =
        rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('not configured')
          ? 500
          : rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')
            ? 429
            : rawMessage.includes('PERMISSION_DENIED')
              ? 403
              : 502;
      res.status(status).json({ error: rawMessage });
    }
  }
);

// Image Enhancement Validation / Metadata Endpoint (pairs with browser pixel DSP & FastAPI OpenCV backend)
app.post('/api/recognition/enhance', (req: Request, res: Response) => {
  const options = req.body?.options ?? {};
  const appliedSteps: string[] = [];
  if (options.grayscale) appliedSteps.push('Grayscale conversion');
  if (options.denoise) appliedSteps.push('Noise removal (3x3 median filter)');
  if (options.contrast) appliedSteps.push('Contrast enhancement');
  if (options.sharpen) appliedSteps.push('Unsharp-mask sharpening');
  if (options.autoDeskew) appliedSteps.push('Projection-profile skew correction');
  if (options.rotationDeg) appliedSteps.push(`Manual rotation (${options.rotationDeg}°)`);
  if (options.adaptiveThreshold) appliedSteps.push('Adaptive local thresholding');

  res.json({
    status: 'ok',
    engine: 'InkMind Real-Time Canvas DSP (OpenCV-compatible parameters)',
    appliedSteps,
    note: 'For server-side OpenCV (cv2) batch enhancement, switch to the included Python FastAPI backend in Settings.',
  });
});

// Character / Word / Number / Symbol Bounding-Box Search Endpoint
app.post('/api/recognition/search', (req: Request, res: Response) => {
  const query = typeof req.body?.query === 'string' ? req.body.query : '';
  const caseSensitive = Boolean(req.body?.caseSensitive);
  const tokens: OcrToken[] = Array.isArray(req.body?.tokens) ? req.body.tokens : [];

  if (!query.trim()) {
    res.json({ query, caseSensitive, count: 0, matches: [] });
    return;
  }

  const matches = findMatchesInOcr(tokens, query, caseSensitive);
  res.json({
    query,
    caseSensitive,
    count: matches.length,
    matches,
  });
});

// Downloadable ZIP of the full InkMind AI source code (strict allowlist; excludes secrets/node_modules)
app.get('/api/export/source-zip', (req: Request, res: Response) => {
  const scope = req.query['scope'] === 'backend' ? 'backend' : 'full';
  const projectRoot = path.resolve(__dirname);
  const zipFilename =
    scope === 'backend' ? 'inkmind-ai-fastapi-backend.zip' : 'inkmind-ai-source.zip';

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${zipFilename}"`);

  const require = createRequire(import.meta.url);
  const { ZipArchive } = require('archiver') as {
    ZipArchive: new (options?: { zlib?: { level?: number } }) => {
      on(event: 'error', listener: (err: Error) => void): void;
      pipe(dest: Response): void;
      file(filepath: string, data: { name: string }): void;
      glob(pattern: string, options: Record<string, unknown>, data?: { prefix?: string }): void;
      finalize(): Promise<void>;
    };
  };
  const archive = new ZipArchive({ zlib: { level: 6 } });
  archive.on('error', (err: Error) => {
    console.error('ZIP archive error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to create ZIP archive.' });
    }
  });

  archive.pipe(res);

  const addIfExists = (relPath: string) => {
    const resolved = path.resolve(projectRoot, relPath);
    if (!resolved.startsWith(projectRoot + path.sep)) return;
    if (!fs.existsSync(resolved)) return;
    const stat = fs.statSync(resolved);
    if (stat.isDirectory()) {
      archive.glob('**/*', {
        cwd: resolved,
        ignore: ['**/__pycache__/**', '**/.venv/**', '**/node_modules/**', '**/.env', '**/.env.local'],
        dot: true,
      }, { prefix: relPath });
    } else {
      archive.file(resolved, { name: relPath });
    }
  };

  if (scope === 'backend') {
    addIfExists('backend');
    addIfExists('README.md');
  } else {
    addIfExists('src');
    addIfExists('backend');
    addIfExists('server.ts');
    addIfExists('index.html');
    addIfExists('metadata.json');
    addIfExists('package.json');
    addIfExists('tsconfig.json');
    addIfExists('vite.config.ts');
    addIfExists('.gitignore');
    addIfExists('.env.example');
    addIfExists('README.md');
  }

  void archive.finalize();
});

async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`InkMind AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start InkMind AI server:', err);
  process.exit(1);
});

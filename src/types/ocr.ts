export type BoundingBox2D = [number, number, number, number]; // [ymin, xmin, ymax, xmax] normalized 0..1000

export interface OcrToken {
  text: string;
  confidence: number | null; // 0..1 when provided by the OCR engine, null if unavailable
  box_2d: BoundingBox2D;
  lineIndex: number;
  category?: 'word' | 'number' | 'symbol' | 'mixed';
}

export interface OcrLine {
  text: string;
  lineIndex: number;
  box_2d: BoundingBox2D;
}

export interface CharacterStats {
  totalChars: number;
  nonSpaceChars: number;
  letters: number;
  uppercaseLetters: number;
  lowercaseLetters: number;
  digits: number;
  words: number;
  lines: number;
  spaces: number;
  punctuationAndSymbols: number;
  numbersFound: string[];
  symbolsFound: string[];
  uniqueChars: number;
}

export interface SearchMatch {
  id: string;
  matchedText: string;
  tokenText: string;
  lineIndex: number;
  box_2d: BoundingBox2D;
  confidence: number | null;
  matchType: 'exact-token' | 'substring' | 'phrase';
}

export interface EnhancementOptions {
  grayscale: boolean;
  denoise: boolean;
  sharpen: boolean;
  contrast: boolean;
  adaptiveThreshold: boolean;
  autoDeskew: boolean;
  rotationDeg: number; // Manual rotation -180..180
  thresholdBlockSize: number; // 9..41 odd
  contrastGain: number; // 1.0..2.2
  sharpenAmount: number; // 0..1.5
}

export interface BlurAssessment {
  score: number; // Laplacian variance
  label: 'Sharp' | 'Moderate' | 'Blurry';
  recommendation: string;
}

export interface EnhancementResult {
  dataUrl: string;
  width: number;
  height: number;
  blurBefore: BlurAssessment;
  blurAfter: BlurAssessment;
  detectedSkewDeg: number;
  appliedSteps: string[];
}

export interface RecognitionResult {
  id?: number;
  title: string;
  originalFilename: string;
  originalMime: string;
  originalImageData: string;
  enhancedImageData: string | null;
  extractedText: string;
  editedText: string;
  confidence: number | null;
  processingTimeMs: number;
  blurScore: number | null;
  blurLabel: string | null;
  provider: string;
  handwritingStyle?: string;
  language?: string;
  imageWidth: number;
  imageHeight: number;
  tokens: OcrToken[];
  lines: OcrLine[];
  stats: CharacterStats;
  enhancementOptions?: EnhancementOptions;
  savedToCloud: boolean;
  createdAt: string;
}

export interface HistorySummaryItem {
  id: number;
  title: string;
  originalFilename: string;
  extractedText: string;
  editedText: string;
  confidence: number | null;
  processingTimeMs: number;
  blurScore: number | null;
  blurLabel: string | null;
  provider: string;
  stats: CharacterStats;
  thumbnailData: string;
  createdAt: string;
}

export interface UserSettings {
  ocrMode: 'builtin' | 'fastapi';
  fastApiUrl: string;
  defaultCaseSensitive: boolean;
  autoEnhanceOnUpload: boolean;
  autoContrast: boolean;
  autoSharpen: boolean;
  autoDeskew: boolean;
  highlightColor: string;
}

export const DEFAULT_ENHANCEMENT_OPTIONS: EnhancementOptions = {
  grayscale: false,
  denoise: false,
  sharpen: false,
  contrast: false,
  adaptiveThreshold: false,
  autoDeskew: false,
  rotationDeg: 0,
  thresholdBlockSize: 17,
  contrastGain: 1.35,
  sharpenAmount: 0.7,
};

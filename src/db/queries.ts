import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { recognitions, users } from './schema.ts';
import type {
  CharacterStats,
  EnhancementOptions,
  HistorySummaryItem,
  OcrLine,
  OcrToken,
  RecognitionResult,
} from '../types/ocr.ts';

function sanitizeDbError(error: unknown, context: string): Error {
  console.error(`Database error (${context}):`, error);
  return new Error('Database request failed. Please try again later.', { cause: error });
}

export async function getOrCreateUser(uid: string, email: string, displayName = '') {
  try {
    const result = await db
      .insert(users)
      .values({ uid, email, displayName })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          ...(displayName ? { displayName } : {}),
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    throw sanitizeDbError(error, 'getOrCreateUser');
  }
}

export interface CreateRecognitionInput {
  userId: number;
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
}

export async function saveRecognition(input: CreateRecognitionInput): Promise<RecognitionResult> {
  try {
    const [row] = await db
      .insert(recognitions)
      .values({
        userId: input.userId,
        title: input.title,
        originalFilename: input.originalFilename,
        originalMime: input.originalMime,
        originalImageData: input.originalImageData,
        enhancedImageData: input.enhancedImageData,
        extractedText: input.extractedText,
        editedText: input.editedText,
        confidence: input.confidence,
        processingTimeMs: Math.round(input.processingTimeMs),
        blurScore: input.blurScore,
        blurLabel: input.blurLabel,
        provider: input.provider,
        handwritingStyle: input.handwritingStyle ?? '',
        language: input.language ?? 'English',
        imageWidth: input.imageWidth,
        imageHeight: input.imageHeight,
        tokensJson: JSON.stringify(input.tokens),
        linesJson: JSON.stringify(input.lines),
        statsJson: JSON.stringify(input.stats),
        enhancementOptionsJson: input.enhancementOptions
          ? JSON.stringify(input.enhancementOptions)
          : null,
      })
      .returning();

    return mapRowToRecognition(row);
  } catch (error) {
    throw sanitizeDbError(error, 'saveRecognition');
  }
}

function mapRowToRecognition(row: typeof recognitions.$inferSelect): RecognitionResult {
  return {
    id: row.id,
    title: row.title,
    originalFilename: row.originalFilename,
    originalMime: row.originalMime,
    originalImageData: row.originalImageData,
    enhancedImageData: row.enhancedImageData,
    extractedText: row.extractedText,
    editedText: row.editedText,
    confidence: row.confidence,
    processingTimeMs: row.processingTimeMs,
    blurScore: row.blurScore,
    blurLabel: row.blurLabel,
    provider: row.provider,
    handwritingStyle: row.handwritingStyle ?? undefined,
    language: row.language ?? 'English',
    imageWidth: row.imageWidth,
    imageHeight: row.imageHeight,
    tokens: safeParseJson<OcrToken[]>(row.tokensJson, []),
    lines: safeParseJson<OcrLine[]>(row.linesJson, []),
    stats: safeParseJson<CharacterStats>(row.statsJson, {
      totalChars: 0,
      nonSpaceChars: 0,
      letters: 0,
      uppercaseLetters: 0,
      lowercaseLetters: 0,
      digits: 0,
      words: 0,
      lines: 0,
      spaces: 0,
      punctuationAndSymbols: 0,
      numbersFound: [],
      symbolsFound: [],
      uniqueChars: 0,
    }),
    enhancementOptions: row.enhancementOptionsJson
      ? safeParseJson<EnhancementOptions | undefined>(row.enhancementOptionsJson, undefined)
      : undefined,
    savedToCloud: true,
    createdAt: row.createdAt ? row.createdAt.toISOString() : new Date().toISOString(),
  };
}

function safeParseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function listHistoryForUid(uid: string): Promise<HistorySummaryItem[]> {
  try {
    const rows = await db
      .select({
        id: recognitions.id,
        title: recognitions.title,
        originalFilename: recognitions.originalFilename,
        extractedText: recognitions.extractedText,
        editedText: recognitions.editedText,
        confidence: recognitions.confidence,
        processingTimeMs: recognitions.processingTimeMs,
        blurScore: recognitions.blurScore,
        blurLabel: recognitions.blurLabel,
        provider: recognitions.provider,
        statsJson: recognitions.statsJson,
        originalImageData: recognitions.originalImageData,
        createdAt: recognitions.createdAt,
      })
      .from(recognitions)
      .innerJoin(users, eq(recognitions.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(recognitions.createdAt));

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      originalFilename: row.originalFilename,
      extractedText: row.extractedText,
      editedText: row.editedText,
      confidence: row.confidence,
      processingTimeMs: row.processingTimeMs,
      blurScore: row.blurScore,
      blurLabel: row.blurLabel,
      provider: row.provider,
      stats: safeParseJson<CharacterStats>(row.statsJson, {
        totalChars: 0,
        nonSpaceChars: 0,
        letters: 0,
        uppercaseLetters: 0,
        lowercaseLetters: 0,
        digits: 0,
        words: 0,
        lines: 0,
        spaces: 0,
        punctuationAndSymbols: 0,
        numbersFound: [],
        symbolsFound: [],
        uniqueChars: 0,
      }),
      thumbnailData: row.originalImageData,
      createdAt: row.createdAt ? row.createdAt.toISOString() : new Date().toISOString(),
    }));
  } catch (error) {
    throw sanitizeDbError(error, 'listHistoryForUid');
  }
}

export async function getRecognitionByIdForUid(
  id: number,
  uid: string
): Promise<RecognitionResult | null> {
  try {
    const rows = await db
      .select({ rec: recognitions })
      .from(recognitions)
      .innerJoin(users, eq(recognitions.userId, users.id))
      .where(and(eq(recognitions.id, id), eq(users.uid, uid)))
      .limit(1);

    if (rows.length === 0) return null;
    return mapRowToRecognition(rows[0].rec);
  } catch (error) {
    throw sanitizeDbError(error, 'getRecognitionByIdForUid');
  }
}

export async function updateRecognitionEditedText(
  id: number,
  uid: string,
  editedText: string,
  stats: CharacterStats
): Promise<RecognitionResult | null> {
  try {
    const owner = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (owner.length === 0) return null;

    const updated = await db
      .update(recognitions)
      .set({
        editedText,
        statsJson: JSON.stringify(stats),
      })
      .where(and(eq(recognitions.id, id), eq(recognitions.userId, owner[0].id)))
      .returning();

    if (updated.length === 0) return null;
    return mapRowToRecognition(updated[0]);
  } catch (error) {
    throw sanitizeDbError(error, 'updateRecognitionEditedText');
  }
}

export async function deleteRecognitionForUid(id: number, uid: string): Promise<boolean> {
  try {
    const owner = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (owner.length === 0) return false;

    const deleted = await db
      .delete(recognitions)
      .where(and(eq(recognitions.id, id), eq(recognitions.userId, owner[0].id)))
      .returning({ id: recognitions.id });

    return deleted.length > 0;
  } catch (error) {
    throw sanitizeDbError(error, 'deleteRecognitionForUid');
  }
}


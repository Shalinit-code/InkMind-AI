import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyToken,
  computeCharacterStats,
  findMatchesInOcr,
  formatConfidence,
  normalizeBoxToPercent,
  validateImageFileMeta,
} from './ocrAnalysis';
import type { OcrToken } from '../types/ocr';

const SAMPLE_TOKENS: OcrToken[] = [
  { text: 'Project:', confidence: 0.98, box_2d: [100, 100, 160, 260], lineIndex: 0 },
  { text: 'InkMind', confidence: 0.97, box_2d: [100, 280, 160, 460], lineIndex: 0 },
  { text: 'AI', confidence: 0.99, box_2d: [100, 480, 160, 540], lineIndex: 0 },
  { text: '705-A', confidence: 0.94, box_2d: [220, 100, 280, 240], lineIndex: 1 },
  { text: '@', confidence: 0.99, box_2d: [220, 260, 280, 300], lineIndex: 1 },
  { text: 'Lab', confidence: 0.95, box_2d: [220, 320, 280, 410], lineIndex: 1 },
  { text: '7', confidence: 0.96, box_2d: [220, 430, 280, 470], lineIndex: 1 },
  { text: 'Computer', confidence: 0.97, box_2d: [340, 100, 400, 310], lineIndex: 2 },
  { text: 'Vision', confidence: 0.96, box_2d: [340, 330, 400, 470], lineIndex: 2 },
  { text: 'notes@inkmind.ai', confidence: 0.93, box_2d: [460, 100, 520, 480], lineIndex: 3 },
];

test('validateImageFileMeta accepts JPG, PNG, WEBP and rejects invalid files', () => {
  assert.equal(validateImageFileMeta('note.jpg', 'image/jpeg', 1024).valid, true);
  assert.equal(validateImageFileMeta('scan.PNG', 'image/png', 2048).valid, true);
  assert.equal(validateImageFileMeta('hand.webp', 'image/webp', 5000).valid, true);
  assert.equal(validateImageFileMeta('doc.pdf', 'application/pdf', 1024).valid, false);
  assert.equal(validateImageFileMeta('empty.png', 'image/png', 0).valid, false);
  assert.equal(validateImageFileMeta('huge.png', 'image/png', 20 * 1024 * 1024).valid, false);
});

test('computeCharacterStats accurately counts letters, digits, numbers, and symbols', () => {
  const stats = computeCharacterStats('Project: A-79 @ Lab 7\nComputer!');
  assert.equal(stats.lines, 2);
  assert.equal(stats.words, 6);
  assert.equal(stats.digits, 3);
  assert.deepEqual(stats.numbersFound, ['79', '7']);
  assert.equal(stats.uppercaseLetters, 4); // P, A, L, C
  assert.equal(stats.punctuationAndSymbols, 4); // :, -, @, !
  assert.equal(stats.symbolsFound.includes('@'), true);
});

test('classifyToken distinguishes words, numbers, symbols, and mixed strings', () => {
  assert.equal(classifyToken('Computer'), 'word');
  assert.equal(classifyToken('705'), 'number');
  assert.equal(classifyToken('@'), 'symbol');
  assert.equal(classifyToken('705-A'), 'mixed');
});

test('findMatchesInOcr finds all occurrences of digit 7 with bounding boxes', () => {
  const matches = findMatchesInOcr(SAMPLE_TOKENS, '7', false);
  assert.equal(matches.length, 2);
  assert.equal(matches[0].tokenText, '705-A');
  assert.equal(matches[1].tokenText, '7');
  assert.equal(matches[1].matchType, 'exact-token');
  // Substring box inside 705-A should be strictly narrower than full token
  assert.ok(matches[0].box_2d[3] < SAMPLE_TOKENS[3].box_2d[3]);
});

test('findMatchesInOcr respects case-sensitive vs case-insensitive search for letter A', () => {
  const sensitive = findMatchesInOcr(SAMPLE_TOKENS, 'A', true);
  const insensitive = findMatchesInOcr(SAMPLE_TOKENS, 'a', false);
  assert.equal(sensitive.length, 2); // 'AI', '705-A'
  assert.equal(insensitive.length, 4); // 'AI', '705-A', 'Lab', 'notes@inkmind.ai'
});

test('findMatchesInOcr finds special character @ and words/phrases', () => {
  const atMatches = findMatchesInOcr(SAMPLE_TOKENS, '@', false);
  assert.equal(atMatches.length, 2); // '@', 'notes@inkmind.ai'

  const wordMatches = findMatchesInOcr(SAMPLE_TOKENS, 'computer', false);
  assert.equal(wordMatches.length, 1);
  assert.equal(wordMatches[0].matchedText, 'Computer');

  const phraseMatches = findMatchesInOcr(SAMPLE_TOKENS, 'Computer Vision', false);
  assert.equal(phraseMatches.length, 1);
  assert.equal(phraseMatches[0].matchType, 'phrase');
  assert.equal(phraseMatches[0].box_2d[1], 100);
  assert.equal(phraseMatches[0].box_2d[3], 470);
});

test('normalizeBoxToPercent and formatConfidence behave cleanly', () => {
  const pct = normalizeBoxToPercent([100, 200, 300, 600]);
  assert.deepEqual(pct, { top: 10, left: 20, width: 40, height: 20 });
  assert.equal(formatConfidence(0.954), '95.4%');
  assert.equal(formatConfidence(null), 'Not reported');
});

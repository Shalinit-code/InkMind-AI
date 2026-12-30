import { jsPDF } from 'jspdf';
import type { RecognitionResult } from '../types/ocr.ts';
import { formatConfidence, formatDuration } from './ocrAnalysis.ts';

function sanitizeFilename(name: string): string {
  return (name || 'inkmind-scan')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'inkmind-scan';
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTxt(record: RecognitionResult) {
  const text = record.editedText || record.extractedText;
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFilename(record.title)}.txt`);
}

export function downloadJson(record: RecognitionResult) {
  const payload = {
    title: record.title,
    originalFilename: record.originalFilename,
    provider: record.provider,
    language: record.language ?? 'English',
    handwritingStyle: record.handwritingStyle ?? '',
    confidence: record.confidence,
    processingTimeMs: record.processingTimeMs,
    blurScore: record.blurScore,
    blurLabel: record.blurLabel,
    extractedText: record.extractedText,
    editedText: record.editedText,
    stats: record.stats,
    lines: record.lines,
    tokens: record.tokens,
    createdAt: record.createdAt,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  triggerDownload(blob, `${sanitizeFilename(record.title)}.json`);
}

export function downloadEnhancedImage(record: RecognitionResult) {
  const target = record.enhancedImageData || record.originalImageData;
  if (!target) return;
  const link = document.createElement('a');
  link.href = target;
  link.download = `${sanitizeFilename(record.title)}-enhanced.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function downloadPdf(record: RecognitionResult) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;
  const contentWidth = pageWidth - margin * 2;
  let y = 52;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('InkMind AI — Recognition Report', margin, y);
  y += 20;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Document: ${record.title}  ·  Engine: ${record.provider}  ·  Confidence: ${formatConfidence(record.confidence)}  ·  Time: ${formatDuration(record.processingTimeMs)}`,
    margin,
    y
  );
  y += 18;

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 20;

  // Include image preview if available
  const imgSrc = record.enhancedImageData || record.originalImageData;
  if (imgSrc && (imgSrc.startsWith('data:image/png') || imgSrc.startsWith('data:image/jpeg'))) {
    try {
      const format = imgSrc.startsWith('data:image/png') ? 'PNG' : 'JPEG';
      const maxImgW = contentWidth;
      const maxImgH = 220;
      const aspect =
        record.imageWidth > 0 && record.imageHeight > 0
          ? record.imageWidth / record.imageHeight
          : 4 / 3;
      let drawW = maxImgW;
      let drawH = drawW / aspect;
      if (drawH > maxImgH) {
        drawH = maxImgH;
        drawW = drawH * aspect;
      }
      doc.addImage(imgSrc, format, margin, y, drawW, drawH);
      y += drawH + 22;
    } catch {
      // Skip image embedding if format is unsupported by jsPDF
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('Extracted Text', margin, y);
  y += 16;

  doc.setFont('courier', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  const textToPrint = record.editedText || record.extractedText || '(No text extracted)';
  const wrappedLines = doc.splitTextToSize(textToPrint, contentWidth);
  for (const line of wrappedLines) {
    if (y > doc.internal.pageSize.getHeight() - 56) {
      doc.addPage();
      y = 52;
    }
    doc.text(String(line), margin, y);
    y += 14;
  }

  y += 16;
  if (y > doc.internal.pageSize.getHeight() - 90) {
    doc.addPage();
    y = 52;
  }
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Character Statistics', margin, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  const s = record.stats;
  doc.text(
    `Total characters: ${s.totalChars}   |   Letters: ${s.letters} (${s.uppercaseLetters} upper, ${s.lowercaseLetters} lower)   |   Digits: ${s.digits}`,
    margin,
    y
  );
  y += 15;
  doc.text(
    `Words: ${s.words}   |   Lines: ${s.lines}   |   Punctuation & symbols: ${s.punctuationAndSymbols}`,
    margin,
    y
  );

  doc.save(`${sanitizeFilename(record.title)}.pdf`);
}

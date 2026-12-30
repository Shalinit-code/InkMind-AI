import React from 'react';
import type { OcrToken, SearchMatch } from '../types/ocr';
import { formatConfidence, normalizeBoxToPercent } from '../utils/ocrAnalysis';

interface BoundingBoxViewerProps {
  imageSrc: string;
  alt: string;
  tokens?: OcrToken[];
  matches?: SearchMatch[];
  showAllTokens?: boolean;
  highlightColor?: string;
  selectedMatchId?: string | null;
  onSelectMatch?: (match: SearchMatch) => void;
  className?: string;
}

export const BoundingBoxViewer: React.FC<BoundingBoxViewerProps> = ({
  imageSrc,
  alt,
  tokens = [],
  matches = [],
  showAllTokens = false,
  highlightColor = '#2563eb',
  selectedMatchId = null,
  onSelectMatch,
  className = '',
}) => {
  return (
    <div
      className={`relative inline-block w-full overflow-hidden rounded-lg bg-slate-100 select-none ${className}`}
      data-testid="bounding-box-viewer"
    >
      <img
        src={imageSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        className="block w-full h-auto"
      />

      {/* Subtle token overlay when user enables "Show OCR regions" */}
      {showAllTokens &&
        tokens.map((token, idx) => {
          const pct = normalizeBoxToPercent(token.box_2d);
          return (
            <div
              key={`tok-${idx}-${token.text}`}
              title={`${token.text} · Confidence: ${formatConfidence(token.confidence)}`}
              style={{
                top: `${pct.top}%`,
                left: `${pct.left}%`,
                width: `${pct.width}%`,
                height: `${pct.height}%`,
              }}
              className="absolute border border-slate-500/45 bg-slate-900/5 pointer-events-none"
            />
          );
        })}

      {/* Highlighted search matches from actual OCR bounding boxes */}
      {matches.map((match) => {
        const pct = normalizeBoxToPercent(match.box_2d);
        const isSelected = selectedMatchId === match.id;
        return (
          <button
            key={match.id}
            type="button"
            onClick={() => onSelectMatch?.(match)}
            aria-label={`Match "${match.matchedText}" on line ${match.lineIndex + 1}`}
            title={`"${match.matchedText}" in "${match.tokenText}" · Line ${match.lineIndex + 1} · ${formatConfidence(match.confidence)}`}
            data-testid="search-match-box"
            style={{
              top: `${pct.top}%`,
              left: `${pct.left}%`,
              width: `${pct.width}%`,
              height: `${pct.height}%`,
              borderColor: isSelected ? '#7c3aed' : highlightColor,
              backgroundColor: isSelected
                ? 'rgba(124, 58, 237, 0.28)'
                : `${highlightColor}33`,
            }}
            className={`absolute rounded-[3px] border-2 transition-transform focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600 cursor-pointer ${
              isSelected ? 'z-20 scale-[1.03]' : 'z-10 hover:z-20'
            }`}
          />
        );
      })}
    </div>
  );
};

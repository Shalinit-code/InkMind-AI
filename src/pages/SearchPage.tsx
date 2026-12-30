import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, UploadCloud, Loader2, ArrowRight } from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { BoundingBoxViewer } from '../components/BoundingBoxViewer';
import { useApp } from '../context/AppContext';
import type { SearchMatch } from '../types/ocr';
import { formatConfidence, validateImageFileMeta } from '../utils/ocrAnalysis';
import { fileToDataUrl, urlToDataUrl } from '../utils/imageEnhance';
import { SAMPLE_IMAGES } from '../utils/samples';

export const SearchPage: React.FC = () => {
  const {
    activeResult,
    settings,
    updateSettings,
    setStagedImage,
    runOcrRequest,
    pushToast,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(settings.defaultCaseSensitive);
  const [showAllTokens, setShowAllTokens] = useState(false);
  const [matches, setMatches] = useState<SearchMatch[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Execute search via real POST /api/recognition/search endpoint
  useEffect(() => {
    if (!activeResult || !query.trim()) {
      setMatches([]);
      setSelectedMatchId(null);
      return;
    }

    let cancelled = false;
    setSearching(true);

    const timer = window.setTimeout(() => {
      fetch('/api/recognition/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query,
          caseSensitive,
          tokens: activeResult.tokens,
        }),
      })
        .then(async (res) => {
          const data = (await res.json()) as { matches?: SearchMatch[] };
          if (!cancelled && res.ok) {
            setMatches(Array.isArray(data.matches) ? data.matches : []);
          }
        })
        .catch(() => {
          if (!cancelled) setMatches([]);
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeResult, query, caseSensitive]);

  const handleUploadAndProcess = async (file: File) => {
    const check = validateImageFileMeta(file.name, file.type, file.size);
    if (!check.valid) {
      pushToast('error', check.error || 'Invalid image file.');
      return;
    }
    setUploading(true);
    try {
      const decoded = await fileToDataUrl(file);
      const img = {
        filename: file.name,
        mimeType: file.type === 'image/jpg' ? 'image/jpeg' : file.type || 'image/png',
        dataUrl: decoded.dataUrl,
        width: decoded.width,
        height: decoded.height,
        sizeBytes: file.size,
      };
      setStagedImage(img);
      await runOcrRequest({
        image: img,
        enhancedImageData: null,
        useEnhancedForOcr: false,
        blurScore: null,
        blurLabel: null,
        title: file.name.replace(/\.[^.]+$/, ''),
        enhancementOptions: {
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
        },
      });
      pushToast('success', 'Image processed. Enter any character, digit, or word to search.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to process image.');
    } finally {
      setUploading(false);
    }
  };

  const handleSampleProcess = async (sample: (typeof SAMPLE_IMAGES)[number]) => {
    setUploading(true);
    try {
      const decoded = await urlToDataUrl(sample.url);
      const img = {
        filename: sample.filename,
        mimeType: sample.mimeType,
        dataUrl: decoded.dataUrl,
        width: decoded.width,
        height: decoded.height,
        sizeBytes: Math.round((decoded.dataUrl.length * 3) / 4),
      };
      setStagedImage(img);
      await runOcrRequest({
        image: img,
        enhancedImageData: null,
        useEnhancedForOcr: false,
        blurScore: null,
        blurLabel: null,
        title: sample.label,
        enhancementOptions: {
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
        },
      });
      setQuery('7');
      pushToast('success', `Loaded ${sample.label} and searched for "7".`);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Could not run sample OCR.');
    } finally {
      setUploading(false);
    }
  };

  const lineGrouped = useMemo(() => {
    const map = new Map<number, number>();
    for (const m of matches) {
      map.set(m.lineIndex, (map.get(m.lineIndex) || 0) + 1);
    }
    return map;
  }, [matches]);

  return (
    <WorkspaceLayout
      title="Find Specific Text"
      breadcrumb="Character Search"
      action={
        <Link
          to="/studio"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-slate-700 border border-slate-300 bg-white hover:bg-slate-50 whitespace-nowrap"
        >
          Open Studio
        </Link>
      }
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleUploadAndProcess(f);
        }}
      />

      {!activeResult ? (
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
              <Search className="w-6 h-6" />
            </div>
            <h2 className="font-display text-xl font-semibold text-slate-950">
              No active recognized document yet
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Upload a handwritten image here (or open a scan from this session’s Recognition History)
              to find letters, digits, words, and symbols with highlighted regions.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-600 hover:to-indigo-600 disabled:opacity-60"
              >
                {uploading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <UploadCloud className="w-4 h-4" />
                )}
                {uploading ? 'Recognizing...' : 'Upload & Recognize'}
              </button>
              <Link
                to="/history"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium text-slate-700 border border-slate-300 hover:bg-slate-50"
              >
                Choose from History
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {SAMPLE_IMAGES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                disabled={uploading}
                onClick={() => void handleSampleProcess(sample)}
                className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-indigo-400 transition-colors flex items-center gap-4 disabled:opacity-60"
              >
                <img
                  src={sample.url}
                  alt={sample.label}
                  referrerPolicy="no-referrer"
                  className="w-24 h-20 object-cover rounded-lg border border-slate-100 shrink-0"
                />
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-slate-950">{sample.label}</div>
                  <div className="text-xs text-slate-600">
                    Load & run OCR, then search: {sample.suggestedQueries.join(', ')}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Image with Live Bounding Box Highlights */}
          <div className="xl:col-span-8 space-y-4">
            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-950">
                    {activeResult.title}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {activeResult.tokens.length} localized tokens ·{' '}
                    {activeResult.lines.length} detected lines
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showAllTokens}
                      onChange={(e) => setShowAllTokens(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600"
                    />
                    Show all OCR boxes
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <span>Highlight:</span>
                    <input
                      type="color"
                      aria-label="Highlight color"
                      value={settings.highlightColor}
                      onChange={(e) => updateSettings({ highlightColor: e.target.value })}
                      className="w-6 h-6 rounded border border-slate-200 cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              <BoundingBoxViewer
                imageSrc={activeResult.originalImageData}
                alt={`Search highlights on ${activeResult.title}`}
                tokens={activeResult.tokens}
                matches={matches}
                showAllTokens={showAllTokens}
                highlightColor={settings.highlightColor}
                selectedMatchId={selectedMatchId}
                onSelectMatch={(m) => setSelectedMatchId(m.id)}
              />
            </section>
          </div>

          {/* Search Controls & Match List */}
          <div className="xl:col-span-4 space-y-6">
            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="space-y-2">
                <label htmlFor="find-text-input" className="text-sm font-semibold text-slate-950">
                  Search letters, digits, words, or symbols
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="find-text-input"
                    type="text"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setSelectedMatchId(null);
                    }}
                    placeholder="e.g. A, 7, Computer, 5, @"
                    className="w-full rounded-lg border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={caseSensitive}
                    onChange={(e) => setCaseSensitive(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  Case-sensitive matching
                </label>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs text-slate-500">Try searching for</div>
                <div className="flex flex-wrap gap-2">
                  {['A', '7', 'Computer', '5', '@', '2026'].map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setQuery(term)}
                      className={`px-2.5 py-1 rounded-md border text-xs font-mono transition-colors ${
                        query === term
                          ? 'border-blue-600 bg-blue-50 text-blue-800'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300'
                      }`}
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">Total matches</span>
                  <span
                    className="font-mono text-lg font-bold text-slate-950 tabular-nums"
                    data-testid="search-match-count"
                  >
                    {searching ? '...' : matches.length}
                  </span>
                </div>
                {lineGrouped.size > 0 && (
                  <div className="text-xs text-slate-500 mt-1">
                    Across {lineGrouped.size} {lineGrouped.size === 1 ? 'line' : 'lines'}
                  </div>
                )}
              </div>
            </section>

            {/* Detailed Match Breakdown */}
            <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 text-sm font-semibold text-slate-950">
                Match Locations
              </div>
              {!query.trim() ? (
                <div className="p-6 text-xs text-slate-500 text-center">
                  Enter a character, number, word, or punctuation mark above to highlight its
                  exact bounding boxes.
                </div>
              ) : matches.length === 0 ? (
                <div className="p-6 text-xs text-slate-600 text-center">
                  No matches found for &ldquo;{query}&rdquo;
                  {caseSensitive ? ' (case-sensitive).' : '.'}
                </div>
              ) : (
                <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-100">
                  {matches.map((match, idx) => {
                    const selected = selectedMatchId === match.id;
                    return (
                      <button
                        key={match.id}
                        type="button"
                        onClick={() => setSelectedMatchId(match.id)}
                        className={`w-full text-left px-5 py-3 transition-colors flex items-start justify-between gap-3 ${
                          selected ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-sm font-semibold text-slate-950 font-mono">
                            #{idx + 1} · &ldquo;{match.matchedText}&rdquo;
                          </div>
                          <div className="text-xs text-slate-600 truncate">
                            In token: {match.tokenText} · Line {match.lineIndex + 1}
                          </div>
                        </div>
                        <div className="text-right shrink-0 space-y-0.5">
                          <div className="text-xs font-mono text-slate-700 tabular-nums">
                            {formatConfidence(match.confidence)}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                            [{match.box_2d.join(', ')}]
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </WorkspaceLayout>
  );
};

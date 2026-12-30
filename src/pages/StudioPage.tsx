import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  UploadCloud,
  ScanText,
  SlidersHorizontal,
  RotateCcw,
  Trash2,
  Copy,
  Download,
  FileJson,
  FileText,
  ImageDown,
  Search,
  Save,
  Check,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { BoundingBoxViewer } from '../components/BoundingBoxViewer';
import { useApp } from '../context/AppContext';
import { DEFAULT_ENHANCEMENT_OPTIONS, type EnhancementOptions } from '../types/ocr';
import {
  computeCharacterStats,
  findMatchesInOcr,
  formatConfidence,
  formatDuration,
  validateImageFileMeta,
} from '../utils/ocrAnalysis';
import { fileToDataUrl, runImageEnhancement, urlToDataUrl } from '../utils/imageEnhance';
import {
  downloadEnhancedImage,
  downloadJson,
  downloadPdf,
  downloadTxt,
} from '../utils/exporters';
import { SAMPLE_IMAGES } from '../utils/samples';

type CompareMode = 'side-by-side' | 'original' | 'enhanced';

export const StudioPage: React.FC = () => {
  const {
    settings,
    updateSettings,
    stagedImage,
    setStagedImage,
    enhancementOptions,
    setEnhancementOptions,
    enhancementResult,
    setEnhancementResult,
    activeResult,
    setActiveResult,
    runOcrRequest,
    saveEditedText,
    pushToast,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [enhancing, setEnhancing] = useState(false);
  const [recognizing, setRecognizing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [compareMode, setCompareMode] = useState<CompareMode>('side-by-side');
  const [useEnhancedForOcr, setUseEnhancedForOcr] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [editedText, setEditedText] = useState('');
  const [copied, setCopied] = useState(false);

  // Inline quick character search
  const [quickQuery, setQuickQuery] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(settings.defaultCaseSensitive);
  const [showAllTokens, setShowAllTokens] = useState(false);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);

  useEffect(() => {
    if (activeResult) {
      setEditedText(activeResult.editedText ?? activeResult.extractedText);
      if (!docTitle) setDocTitle(activeResult.title);
    } else if (stagedImage && !docTitle) {
      setDocTitle(stagedImage.filename.replace(/\.[^.]+$/, ''));
    }
  }, [activeResult, stagedImage, docTitle]);

  // Run enhancement whenever options or stagedImage change
  useEffect(() => {
    if (!stagedImage) return;
    let cancelled = false;
    setEnhancing(true);
    runImageEnhancement(stagedImage.dataUrl, enhancementOptions)
      .then((res) => {
        if (!cancelled) {
          setEnhancementResult(res);
          const anyActive =
            enhancementOptions.grayscale ||
            enhancementOptions.denoise ||
            enhancementOptions.sharpen ||
            enhancementOptions.contrast ||
            enhancementOptions.adaptiveThreshold ||
            enhancementOptions.autoDeskew ||
            enhancementOptions.rotationDeg !== 0;
          setUseEnhancedForOcr(anyActive);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error(err);
          pushToast('error', 'Failed to apply image enhancement.');
        }
      })
      .finally(() => {
        if (!cancelled) setEnhancing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [stagedImage, enhancementOptions, setEnhancementResult, pushToast]);

  const handleSelectedFile = useCallback(
    async (file: File) => {
      setError(null);
      const check = validateImageFileMeta(file.name, file.type, file.size);
      if (!check.valid) {
        setError(check.error || 'Invalid file.');
        pushToast('error', check.error || 'Invalid file.');
        return;
      }

      setUploadProgress(25);
      try {
        const decoded = await fileToDataUrl(file);
        setUploadProgress(80);
        setStagedImage({
          filename: file.name,
          mimeType: file.type === 'image/jpg' ? 'image/jpeg' : file.type || 'image/png',
          dataUrl: decoded.dataUrl,
          width: decoded.width,
          height: decoded.height,
          sizeBytes: file.size,
        });
        setDocTitle(file.name.replace(/\.[^.]+$/, ''));
        setActiveResult(null);
        setQuickQuery('');
        setSelectedMatchId(null);

        if (settings.autoEnhanceOnUpload) {
          setEnhancementOptions({
            ...DEFAULT_ENHANCEMENT_OPTIONS,
            grayscale: true,
            contrast: settings.autoContrast,
            sharpen: settings.autoSharpen,
            autoDeskew: settings.autoDeskew,
          });
        } else {
          setEnhancementOptions(DEFAULT_ENHANCEMENT_OPTIONS);
        }
        setUploadProgress(100);
        window.setTimeout(() => setUploadProgress(0), 500);
        pushToast('success', `Loaded ${file.name}.`);
      } catch (err) {
        setUploadProgress(0);
        const msg = err instanceof Error ? err.message : 'Could not read image file.';
        setError(msg);
        pushToast('error', msg);
      }
    },
    [
      pushToast,
      setActiveResult,
      setEnhancementOptions,
      setStagedImage,
      settings.autoEnhanceOnUpload,
      settings.autoContrast,
      settings.autoSharpen,
      settings.autoDeskew,
    ]
  );

  const handleSampleLoad = async (sample: (typeof SAMPLE_IMAGES)[number]) => {
    setError(null);
    setUploadProgress(40);
    try {
      const decoded = await urlToDataUrl(sample.url);
      setStagedImage({
        filename: sample.filename,
        mimeType: sample.mimeType,
        dataUrl: decoded.dataUrl,
        width: decoded.width,
        height: decoded.height,
        sizeBytes: Math.round((decoded.dataUrl.length * 3) / 4),
      });
      setDocTitle(sample.label);
      setActiveResult(null);
      setQuickQuery('');
      setSelectedMatchId(null);
      setEnhancementOptions(DEFAULT_ENHANCEMENT_OPTIONS);
      setUploadProgress(100);
      window.setTimeout(() => setUploadProgress(0), 400);
      pushToast('info', `Loaded sample: ${sample.label}`);
    } catch {
      setUploadProgress(0);
      pushToast('error', 'Could not load sample image.');
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleSelectedFile(file);
  };

  const clearImage = () => {
    setStagedImage(null);
    setEnhancementResult(null);
    setActiveResult(null);
    setDocTitle('');
    setEditedText('');
    setQuickQuery('');
    setSelectedMatchId(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const applyEnhancementPreset = () => {
    setEnhancementOptions({
      ...DEFAULT_ENHANCEMENT_OPTIONS,
      grayscale: true,
      denoise: true,
      contrast: true,
      sharpen: true,
      autoDeskew: true,
      contrastGain: 1.4,
      sharpenAmount: 0.85,
    });
    setCompareMode('side-by-side');
    pushToast('info', 'Applied clarity enhancement preset.');
  };

  const toggleEnhancement = (key: keyof EnhancementOptions) => {
    setEnhancementOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleRecognize = async () => {
    const sourceImage =
      stagedImage ||
      (activeResult
        ? {
            filename: activeResult.originalFilename,
            mimeType: activeResult.originalMime,
            dataUrl: activeResult.originalImageData,
            width: activeResult.imageWidth,
            height: activeResult.imageHeight,
            sizeBytes: Math.round((activeResult.originalImageData.length * 3) / 4),
          }
        : null);

    if (!sourceImage) {
      setError('Please upload a handwritten image first.');
      return;
    }

    setRecognizing(true);
    setError(null);
    try {
      const result = await runOcrRequest({
        image: sourceImage,
        enhancedImageData: enhancementResult?.dataUrl ?? null,
        useEnhancedForOcr,
        blurScore: enhancementResult?.blurBefore.score ?? null,
        blurLabel: enhancementResult?.blurBefore.label ?? null,
        title: docTitle.trim() || sourceImage.filename.replace(/\.[^.]+$/, '') || 'Handwriting Scan',
        enhancementOptions,
      });
      setEditedText(result.editedText);
      pushToast(
        'success',
        result.savedToCloud
          ? `Recognized ${result.stats.words} words and saved to history.`
          : `Recognized ${result.stats.words} words in ${(result.processingTimeMs / 1000).toFixed(2)}s.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Handwriting recognition failed.';
      setError(msg);
      pushToast('error', msg);
    } finally {
      setRecognizing(false);
    }
  };

  const liveStats = useMemo(() => {
    if (activeResult) return computeCharacterStats(editedText);
    return null;
  }, [activeResult, editedText]);

  const quickMatches = useMemo(() => {
    if (!activeResult || !quickQuery.trim()) return [];
    return findMatchesInOcr(activeResult.tokens, quickQuery, caseSensitive);
  }, [activeResult, quickQuery, caseSensitive]);

  const handleCopyText = async () => {
    if (!editedText) return;
    try {
      await navigator.clipboard.writeText(editedText);
      setCopied(true);
      pushToast('success', 'Extracted text copied to clipboard.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      pushToast('error', 'Clipboard permission denied.');
    }
  };

  const handleSaveEdit = async () => {
    if (!activeResult) return;
    if (activeResult.id !== undefined) {
      setSavingEdit(true);
      await saveEditedText(activeResult.id, editedText);
      setSavingEdit(false);
    } else {
      setActiveResult({
        ...activeResult,
        editedText,
        stats: computeCharacterStats(editedText),
      });
      pushToast('success', 'Changes updated for this session.');
    }
  };

  const activeOriginalSrc = stagedImage?.dataUrl || activeResult?.originalImageData || '';
  const activeEnhancedSrc =
    enhancementResult?.dataUrl || activeResult?.enhancedImageData || activeOriginalSrc;

  return (
    <WorkspaceLayout
      title="AI Recognition Studio"
      breadcrumb="Studio"
      action={
        activeOriginalSrc && (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-slate-700 border border-slate-300 bg-white hover:bg-slate-50 whitespace-nowrap"
          >
            <UploadCloud className="w-4 h-4" />
            Upload New
          </button>
        )
      }
    >
      <div className="space-y-6">
        {settings.ocrMode === 'fastapi' && !settings.fastApiUrl.trim() && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
              <span>
                External FastAPI backend URL (<code className="font-mono text-xs">VITE_FASTAPI_API_URL</code>) is not configured yet.
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Link
                to="/settings"
                className="text-xs font-semibold text-amber-900 underline underline-offset-2 hover:text-slate-950"
              >
                Setup instructions
              </Link>
              <button
                type="button"
                onClick={() => updateSettings({ ocrMode: 'builtin' })}
                className="px-3 py-1 rounded-md text-xs font-semibold bg-slate-900 text-white hover:bg-blue-700"
              >
                Use Built-in OCR
              </button>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Hidden file input always available for Replace */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          className="sr-only"
          aria-label="Upload handwritten image"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleSelectedFile(file);
          }}
        />

        {/* Upload Empty State */}
        {!activeOriginalSrc ? (
          <div className="space-y-6">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`rounded-xl border-2 border-dashed p-12 text-center transition-colors bg-white ${
                dragActive ? 'border-blue-600 bg-blue-50/50' : 'border-slate-300'
              }`}
            >
              <div className="mx-auto w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mb-4">
                <UploadCloud className="w-6 h-6" />
              </div>
              <h2 className="font-display text-xl font-semibold text-slate-950">
                Upload a handwritten image
              </h2>
              <p className="text-sm text-slate-600 mt-1.5 max-w-md mx-auto">
                Drag and drop your photo or scan here, or browse your device. Supports JPG, JPEG,
                PNG, and WEBP up to 12 MB.
              </p>

              {uploadProgress > 0 && (
                <div className="max-w-xs mx-auto mt-5">
                  <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full bg-blue-600 transition-all duration-200"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-600 hover:to-indigo-600 transition-all"
                >
                  Browse Files
                </button>
              </div>
            </div>

            {/* One-click sample handwritten sheets */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Or test with a real sample handwritten scan
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {SAMPLE_IMAGES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => void handleSampleLoad(sample)}
                    className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-blue-400 transition-colors flex items-center gap-4"
                  >
                    <img
                      src={sample.url}
                      alt={sample.label}
                      referrerPolicy="no-referrer"
                      className="w-24 h-20 object-cover rounded-lg border border-slate-100 shrink-0"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="text-sm font-semibold text-slate-950">{sample.label}</div>
                      <p className="text-xs text-slate-600 line-clamp-2">{sample.description}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Left Column: Image Workspace + Enhancement Comparison */}
            <div className="xl:col-span-7 space-y-6">
              <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
                {/* Document title & image actions */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div className="flex-1 min-w-0">
                    <label htmlFor="doc-title-input" className="sr-only">
                      Document title
                    </label>
                    <input
                      id="doc-title-input"
                      type="text"
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      placeholder="Document title"
                      className="w-full font-display text-base font-semibold text-slate-950 bg-transparent border border-transparent hover:border-slate-200 focus:border-blue-500 rounded-md px-2 py-1 focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 px-2 mt-0.5">
                      <span>{stagedImage?.filename || activeResult?.originalFilename}</span>
                      {enhancementResult && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {enhancementResult.width}×{enhancementResult.height}px
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            Blur: {enhancementResult.blurBefore.label} (
                            <span className="font-mono tabular-nums">
                              {enhancementResult.blurBefore.score}
                            </span>
                            )
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 whitespace-nowrap"
                    >
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={clearImage}
                      aria-label="Remove image"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                </div>

                {/* Comparison Segmented Switch */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div
                    role="tablist"
                    aria-label="Image view mode"
                    className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100"
                  >
                    {(
                      [
                        { id: 'side-by-side', label: 'Side by side' },
                        { id: 'original', label: 'Original' },
                        { id: 'enhanced', label: 'Enhanced' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={compareMode === tab.id}
                        onClick={() => setCompareMode(tab.id)}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                          compareMode === tab.id
                            ? 'bg-white text-slate-950 shadow-sm'
                            : 'text-slate-600 hover:text-slate-950'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {activeResult && (
                    <div className="flex items-center gap-3 text-xs text-slate-600">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showAllTokens}
                          onChange={(e) => setShowAllTokens(e.target.checked)}
                          className="rounded border-slate-300 text-blue-600"
                        />
                        Show OCR regions
                      </label>
                    </div>
                  )}
                </div>

                {/* Image Viewport(s) */}
                {compareMode === 'side-by-side' ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <div className="text-xs font-medium text-slate-500">Original</div>
                      <BoundingBoxViewer
                        imageSrc={activeOriginalSrc}
                        alt="Original uploaded handwriting"
                        tokens={activeResult?.tokens}
                        matches={quickMatches}
                        showAllTokens={showAllTokens}
                        highlightColor={settings.highlightColor}
                        selectedMatchId={selectedMatchId}
                        onSelectMatch={(m) => setSelectedMatchId(m.id)}
                      />
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-medium">
                          Enhanced {enhancing ? '(updating...)' : ''}
                        </span>
                        {enhancementResult && (
                          <span className="font-mono tabular-nums">
                            Sharpness: {enhancementResult.blurAfter.score}
                          </span>
                        )}
                      </div>
                      <BoundingBoxViewer
                        imageSrc={activeEnhancedSrc}
                        alt="Enhanced handwriting preview"
                        tokens={activeResult?.tokens}
                        matches={quickMatches}
                        showAllTokens={showAllTokens}
                        highlightColor={settings.highlightColor}
                        selectedMatchId={selectedMatchId}
                        onSelectMatch={(m) => setSelectedMatchId(m.id)}
                      />
                    </div>
                  </div>
                ) : (
                  <BoundingBoxViewer
                    imageSrc={compareMode === 'original' ? activeOriginalSrc : activeEnhancedSrc}
                    alt={compareMode === 'original' ? 'Original image' : 'Enhanced image'}
                    tokens={activeResult?.tokens}
                    matches={quickMatches}
                    showAllTokens={showAllTokens}
                    highlightColor={settings.highlightColor}
                    selectedMatchId={selectedMatchId}
                    onSelectMatch={(m) => setSelectedMatchId(m.id)}
                  />
                )}

                {enhancementResult && enhancementResult.appliedSteps.length > 0 && (
                  <div className="text-xs text-slate-500 pt-1">
                    Applied: {enhancementResult.appliedSteps.join(' · ')}
                  </div>
                )}
              </section>

              {/* Inline Character Search over Active OCR Result */}
              {activeResult && (
                <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Search className="w-4 h-4 text-blue-700" />
                      <h2 className="font-display text-base font-semibold text-slate-950">
                        Find Specific Characters
                      </h2>
                    </div>
                    <Link
                      to="/search"
                      className="text-xs font-semibold text-blue-700 hover:text-blue-800"
                    >
                      Open full search view
                    </Link>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        value={quickQuery}
                        onChange={(e) => {
                          setQuickQuery(e.target.value);
                          setSelectedMatchId(null);
                        }}
                        placeholder="Find letter A, digit 7, word Computer, or symbol @"
                        aria-label="Search characters in recognized image"
                        className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                      />
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 px-2 shrink-0 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={caseSensitive}
                        onChange={(e) => setCaseSensitive(e.target.checked)}
                        className="rounded border-slate-300 text-blue-600"
                      />
                      Case sensitive
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-slate-500">Quick search:</span>
                    {['A', '7', 'Computer', '5', '@'].map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setQuickQuery(term)}
                        className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-slate-700 font-mono transition-colors"
                      >
                        {term}
                      </button>
                    ))}
                  </div>

                  {quickQuery.trim() && (
                    <div className="text-xs text-slate-600 border-t border-slate-100 pt-3">
                      {quickMatches.length === 0 ? (
                        <span>No matches found for &ldquo;{quickQuery}&rdquo;.</span>
                      ) : (
                        <span>
                          Found <strong className="font-mono text-slate-950">{quickMatches.length}</strong>{' '}
                          {quickMatches.length === 1 ? 'occurrence' : 'occurrences'} of &ldquo;
                          {quickQuery}&rdquo; highlighted on the image above.
                        </span>
                      )}
                    </div>
                  )}
                </section>
              )}
            </div>

            {/* Right Column: Enhancement Controls OR Recognition Results */}
            <div className="xl:col-span-5 space-y-6">
              {/* Image Enhancement Panel */}
              <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-indigo-700" />
                    <h2 className="font-display text-base font-semibold text-slate-950">
                      Image Enhancement
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={applyEnhancementPreset}
                      className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap"
                    >
                      Auto enhance
                    </button>
                    <button
                      type="button"
                      onClick={() => setEnhancementOptions(DEFAULT_ENHANCEMENT_OPTIONS)}
                      aria-label="Reset enhancements"
                      className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset
                    </button>
                  </div>
                </div>

                {enhancementResult && (
                  <div className="rounded-lg bg-slate-50 border border-slate-100 p-3 text-xs text-slate-600 flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-800">
                        Sharpness check: {enhancementResult.blurBefore.label}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500">
                        Variance {enhancementResult.blurBefore.score}
                      </span>
                    </div>
                    <p>{enhancementResult.blurBefore.recommendation}</p>
                    {enhancementResult.detectedSkewDeg !== 0 && (
                      <p className="text-blue-700 font-medium">
                        Detected skew angle: {enhancementResult.detectedSkewDeg > 0 ? '+' : ''}
                        {enhancementResult.detectedSkewDeg}°
                      </p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5 text-sm">
                  {(
                    [
                      ['grayscale', 'Grayscale'],
                      ['denoise', 'Noise removal'],
                      ['contrast', 'Contrast boost'],
                      ['sharpen', 'Sharpen edges'],
                      ['adaptiveThreshold', 'Adaptive threshold'],
                      ['autoDeskew', 'Auto deskew'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer transition-colors ${
                        enhancementOptions[key]
                          ? 'border-blue-500 bg-blue-50/70 text-blue-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(enhancementOptions[key])}
                        onChange={() => toggleEnhancement(key)}
                        className="rounded border-slate-300 text-blue-600"
                      />
                      {label}
                    </label>
                  ))}
                </div>

                {/* Fine sliders */}
                <div className="space-y-3 pt-1">
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-slate-600">
                      <label htmlFor="rotation-slider">Manual rotation</label>
                      <span className="font-mono tabular-nums">
                        {enhancementOptions.rotationDeg}°
                      </span>
                    </div>
                    <input
                      id="rotation-slider"
                      type="range"
                      min={-30}
                      max={30}
                      step={1}
                      value={enhancementOptions.rotationDeg}
                      onChange={(e) =>
                        setEnhancementOptions((prev) => ({
                          ...prev,
                          rotationDeg: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-blue-700"
                    />
                  </div>

                  {enhancementOptions.contrast && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs text-slate-600">
                        <label htmlFor="contrast-slider">Contrast gain</label>
                        <span className="font-mono tabular-nums">
                          {enhancementOptions.contrastGain.toFixed(2)}×
                        </span>
                      </div>
                      <input
                        id="contrast-slider"
                        type="range"
                        min={1}
                        max={2.2}
                        step={0.05}
                        value={enhancementOptions.contrastGain}
                        onChange={(e) =>
                          setEnhancementOptions((prev) => ({
                            ...prev,
                            contrastGain: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-blue-700"
                      />
                    </div>
                  )}

                  {enhancementOptions.sharpen && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs text-slate-600">
                        <label htmlFor="sharpen-slider">Sharpen strength</label>
                        <span className="font-mono tabular-nums">
                          {enhancementOptions.sharpenAmount.toFixed(2)}
                        </span>
                      </div>
                      <input
                        id="sharpen-slider"
                        type="range"
                        min={0.1}
                        max={1.5}
                        step={0.05}
                        value={enhancementOptions.sharpenAmount}
                        onChange={(e) =>
                          setEnhancementOptions((prev) => ({
                            ...prev,
                            sharpenAmount: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-blue-700"
                      />
                    </div>
                  )}
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-600 pt-1 cursor-pointer border-t border-slate-100">
                  <input
                    type="checkbox"
                    checked={useEnhancedForOcr}
                    onChange={(e) => setUseEnhancedForOcr(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 mt-0.5"
                  />
                  Send enhanced image to OCR engine
                </label>

                <button
                  type="button"
                  disabled={recognizing}
                  onClick={() => void handleRecognize()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-600 hover:to-indigo-600 disabled:opacity-60 transition-all"
                >
                  {recognizing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Reading handwriting...
                    </>
                  ) : (
                    <>
                      <ScanText className="w-4 h-4" />
                      {activeResult ? 'Re-run Handwriting OCR' : 'Recognize Handwriting'}
                    </>
                  )}
                </button>
              </section>

              {/* Results Dashboard Panel */}
              {activeResult ? (
                <section
                  className="rounded-xl border border-slate-200 bg-white p-5 space-y-5"
                  data-testid="ocr-results-panel"
                >
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <h2 className="font-display text-base font-semibold text-slate-950">
                        Extracted Text
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {activeResult.provider} · {formatDuration(activeResult.processingTimeMs)} ·
                        Confidence: {formatConfidence(activeResult.confidence)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={savingEdit}
                      onClick={() => void handleSaveEdit()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-slate-900 hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {savingEdit ? 'Saving...' : 'Save edits'}
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="extracted-text-editor" className="sr-only">
                      Editable extracted text
                    </label>
                    <textarea
                      id="extracted-text-editor"
                      rows={7}
                      value={editedText}
                      onChange={(e) => setEditedText(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-slate-50/50 p-3.5 font-mono text-sm text-slate-900 leading-relaxed focus:bg-white focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                    />
                    {activeResult.handwritingStyle && (
                      <p className="text-xs text-slate-500">
                        Detected style: {activeResult.handwritingStyle} · Language:{' '}
                        {activeResult.language || 'English'}
                      </p>
                    )}
                  </div>

                  {/* Export Toolbar */}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyText()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50"
                    >
                      {copied ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadTxt({ ...activeResult, editedText })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      TXT
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadPdf({ ...activeResult, editedText })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadJson({ ...activeResult, editedText })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50"
                    >
                      <FileJson className="w-3.5 h-3.5" />
                      JSON
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadEnhancedImage({
                          ...activeResult,
                          enhancedImageData: enhancementResult?.dataUrl ?? activeResult.enhancedImageData,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50"
                    >
                      <ImageDown className="w-3.5 h-3.5" />
                      Image
                    </button>
                  </div>

                  {/* Character Statistics */}
                  {liveStats && (
                    <div className="border-t border-slate-100 pt-4 space-y-3">
                      <h3 className="text-xs font-semibold text-slate-700">Character Statistics</h3>
                      <div className="grid grid-cols-3 gap-3">
                        {[
                          { label: 'Total Chars', val: liveStats.totalChars },
                          { label: 'Letters', val: liveStats.letters },
                          { label: 'Digits', val: liveStats.digits },
                          { label: 'Words', val: liveStats.words },
                          { label: 'Lines', val: liveStats.lines },
                          { label: 'Symbols', val: liveStats.punctuationAndSymbols },
                        ].map((s) => (
                          <div
                            key={s.label}
                            className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2"
                          >
                            <div className="font-mono text-base font-semibold text-slate-950 tabular-nums">
                              {s.val}
                            </div>
                            <div className="text-[11px] text-slate-500">{s.label}</div>
                          </div>
                        ))}
                      </div>

                      <div className="space-y-1.5 text-xs text-slate-600">
                        <div>
                          <span className="font-medium text-slate-800">Numbers found:</span>{' '}
                          <span className="font-mono">
                            {liveStats.numbersFound.length > 0
                              ? liveStats.numbersFound.join(', ')
                              : 'None'}
                          </span>
                        </div>
                        <div>
                          <span className="font-medium text-slate-800">Special symbols:</span>{' '}
                          <span className="font-mono">
                            {liveStats.symbolsFound.length > 0
                              ? liveStats.symbolsFound.join(' ')
                              : 'None'}
                          </span>
                        </div>
                        <div>
                          <span className="font-medium text-slate-800">Case breakdown:</span>{' '}
                          <span className="font-mono tabular-nums">
                            {liveStats.uppercaseLetters} uppercase · {liveStats.lowercaseLetters}{' '}
                            lowercase
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              ) : (
                <section className="rounded-xl border border-slate-200 bg-white p-6 text-center space-y-2">
                  <div className="text-sm font-semibold text-slate-900">Ready to recognize</div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Adjust image enhancement controls if the handwriting is blurry or angled, then
                    click <strong>Recognize Handwriting</strong> to extract text, bounding boxes,
                    and character statistics.
                  </p>
                </section>
              )}
            </div>
          </div>
        )}
      </div>
    </WorkspaceLayout>
  );
};

import React, { useState } from 'react';
import {
  AlertCircle,
  BrainCircuit,
  CheckCircle2,
  ImagePlus,
  PlugZap,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { useApp } from '../context/AppContext';

type ConnectionState = 'idle' | 'checking' | 'connected' | 'error';

const ENHANCEMENT_OPTIONS = [
  { key: 'autoContrast', label: 'Contrast enhancement', detail: 'Improve faint or uneven writing.' },
  { key: 'autoSharpen', label: 'Image sharpening', detail: 'Bring soft edges into clearer focus.' },
  { key: 'autoDeskew', label: 'Automatic deskew', detail: 'Straighten tilted pages before OCR.' },
] as const;

export const SettingsPage: React.FC = () => {
  const { settings, updateSettings, clearLocalData } = useApp();
  const [connectionState, setConnectionState] = useState<ConnectionState>('idle');
  const [connectionMessage, setConnectionMessage] = useState('Connection has not been checked yet.');
  const [clearing, setClearing] = useState(false);

  const testConnection = async () => {
    if (settings.ocrMode === 'fastapi' && !settings.fastApiUrl.trim()) {
      setConnectionState('error');
      setConnectionMessage('Enter your OCR service address to test its connection.');
      return;
    }

    setConnectionState('checking');
    setConnectionMessage('Checking connection...');
    try {
      const baseUrl = settings.ocrMode === 'fastapi'
        ? settings.fastApiUrl.trim().replace(/\/+$/, '')
        : '';
      const response = await fetch(`${baseUrl}/api/health`);
      const data = (await response.json()) as {
        status?: string;
        service?: string;
        ocrConfigured?: boolean;
      };

      if (!response.ok || data.status !== 'ok') {
        throw new Error(`Service returned HTTP ${response.status}.`);
      }

      setConnectionState('connected');
      setConnectionMessage(
        settings.ocrMode === 'builtin' && data.ocrConfigured === false
          ? 'App server connected. Gemini OCR still needs to be configured.'
          : `${data.service || 'OCR service'} is connected and ready.`
      );
    } catch (error) {
      setConnectionState('error');
      setConnectionMessage(error instanceof Error ? error.message : 'Could not reach the OCR service.');
    }
  };

  const handleClearData = async () => {
    const confirmed = window.confirm(
      'Clear this session, saved preferences, and any older InkMind AI scans stored in this browser? This cannot be undone.'
    );
    if (!confirmed) return;

    setClearing(true);
    await clearLocalData();
    setConnectionState('idle');
    setConnectionMessage('Connection has not been checked yet.');
    setClearing(false);
  };

  return (
    <WorkspaceLayout title="Settings" breadcrumb="Preferences">
      <div className="w-full max-w-6xl space-y-5">
        <header className="max-w-2xl">
          <p className="text-sm font-semibold text-blue-700">Your preferences</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 mt-1.5">
            Make InkMind work your way
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed mt-2">
            Changes are saved in this browser and take effect the next time you recognize or search an image.
          </p>
        </header>

        <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <BrainCircuit className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-display text-base font-semibold text-slate-950">OCR preferences</h3>
              <p className="text-sm text-slate-600 mt-1">Choose how handwriting is recognized and check service availability.</p>
            </div>
          </div>

          <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <legend className="sr-only">OCR engine</legend>
            {[
              { value: 'builtin', title: 'Gemini Vision', description: 'Use InkMind AI’s built-in handwriting recognition.' },
              { value: 'fastapi', title: 'Custom OCR service', description: 'Use a compatible service address provided to you.' },
            ].map((engine) => (
              <label
                key={engine.value}
                className={`rounded-lg border p-4 cursor-pointer transition-colors ${
                  settings.ocrMode === engine.value
                    ? 'border-blue-600 bg-blue-50/60'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2 text-sm font-semibold text-slate-950">
                  <input
                    type="radio"
                    name="ocr-engine"
                    value={engine.value}
                    checked={settings.ocrMode === engine.value}
                    onChange={() => {
                      updateSettings({ ocrMode: engine.value as 'builtin' | 'fastapi' });
                      setConnectionState('idle');
                      setConnectionMessage('Connection has not been checked yet.');
                    }}
                    className="accent-blue-700"
                  />
                  {engine.title}
                </span>
                <span className="block text-xs text-slate-600 leading-relaxed pl-6 mt-1.5">
                  {engine.description}
                </span>
              </label>
            ))}
          </fieldset>

          {settings.ocrMode === 'fastapi' && (
            <div className="space-y-2">
              <label htmlFor="ocr-service-url" className="text-sm font-medium text-slate-800">
                OCR service address
              </label>
              <input
                id="ocr-service-url"
                type="url"
                value={settings.fastApiUrl}
                onChange={(event) => {
                  updateSettings({ fastApiUrl: event.target.value });
                  setConnectionState('idle');
                  setConnectionMessage('Connection has not been checked yet.');
                }}
                placeholder="https://your-ocr-service.example"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div className="flex items-start gap-2.5 text-sm" aria-live="polite">
              {connectionState === 'error' ? (
                <AlertCircle className="w-4 h-4 mt-0.5 text-rose-700 shrink-0" />
              ) : (
                <CheckCircle2 className={`w-4 h-4 mt-0.5 shrink-0 ${connectionState === 'connected' ? 'text-emerald-700' : 'text-slate-400'}`} />
              )}
              <span className={connectionState === 'error' ? 'text-rose-700' : 'text-slate-600'}>
                {connectionMessage}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void testConnection()}
              disabled={connectionState === 'checking'}
              className="inline-flex items-center justify-center gap-2 min-h-10 rounded-lg border border-slate-300 px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <PlugZap className="w-4 h-4" />
              {connectionState === 'checking' ? 'Checking...' : 'Check connection'}
            </button>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <ImagePlus className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-display text-base font-semibold text-slate-950">Image enhancement</h3>
              <p className="text-sm text-slate-600 mt-1">Choose which adjustments are used when auto-enhancement is enabled.</p>
            </div>
          </div>

          <label className="flex items-center justify-between gap-4 rounded-lg bg-slate-50 p-4 cursor-pointer">
            <span>
              <span className="block text-sm font-semibold text-slate-900">Auto-enhance on upload</span>
              <span className="block text-xs text-slate-500 mt-1">Apply your selected image adjustments automatically in Studio.</span>
            </span>
            <input
              type="checkbox"
              checked={settings.autoEnhanceOnUpload}
              onChange={(event) => updateSettings({ autoEnhanceOnUpload: event.target.checked })}
              className="h-5 w-5 shrink-0 rounded border-2 border-slate-400 bg-white accent-blue-700 focus:ring-2 focus:ring-blue-500"
              aria-label="Auto-enhance on upload"
            />
          </label>

          <div className="divide-y divide-slate-100">
            {ENHANCEMENT_OPTIONS.map((option) => (
              <label key={option.key} className="flex items-center justify-between gap-4 py-3 cursor-pointer">
                <span>
                  <span className="block text-sm font-medium text-slate-900">{option.label}</span>
                  <span className="block text-xs text-slate-500 mt-0.5">{option.detail}</span>
                </span>
                <input
                  type="checkbox"
                  checked={settings[option.key]}
                  disabled={!settings.autoEnhanceOnUpload}
                  onChange={(event) => updateSettings({ [option.key]: event.target.checked })}
                  className="h-5 w-5 shrink-0 rounded border-2 border-slate-400 bg-white accent-blue-700 focus:ring-2 focus:ring-blue-500 disabled:opacity-40"
                  aria-label={option.label}
                />
              </label>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
              <Search className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-display text-base font-semibold text-slate-950">Search preferences</h3>
              <p className="text-sm text-slate-600 mt-1">Set how text matches are found and displayed.</p>
            </div>
          </div>

          <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
            <span>
              <span className="block text-sm font-medium text-slate-900">Case-sensitive by default</span>
              <span className="block text-xs text-slate-500 mt-1">Treat uppercase and lowercase letters as different matches.</span>
            </span>
            <input
              type="checkbox"
              checked={settings.defaultCaseSensitive}
              onChange={(event) => updateSettings({ defaultCaseSensitive: event.target.checked })}
              className="h-5 w-5 shrink-0 rounded border-2 border-slate-400 bg-white accent-blue-700 focus:ring-2 focus:ring-blue-500"
            />
          </label>

          <label className="flex items-center justify-between gap-4 border-t border-slate-100 pt-4">
            <span>
              <span className="block text-sm font-medium text-slate-900">Match highlight color</span>
              <span className="block text-xs text-slate-500 mt-1">Used for matching regions on the original image.</span>
            </span>
            <input
              type="color"
              aria-label="Match highlight color"
              value={settings.highlightColor}
              onChange={(event) => updateSettings({ highlightColor: event.target.value })}
              className="w-10 h-10 rounded-md border border-slate-200 cursor-pointer"
            />
          </label>
        </section>
        </div>

        <section className="rounded-lg border border-rose-200 bg-white p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center shrink-0">
                <RotateCcw className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-display text-base font-semibold text-slate-950">Clear local application data</h3>
                <p className="text-sm text-slate-600 leading-relaxed mt-1">
                  Remove current-session scans, saved preferences, and older InkMind scans in this browser.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={clearing}
              onClick={() => void handleClearData()}
              className="inline-flex items-center justify-center gap-2 min-h-10 rounded-lg border border-rose-300 px-3.5 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
            >
              <Trash2 className="w-4 h-4" />
              {clearing ? 'Clearing...' : 'Clear data'}
            </button>
          </div>
        </section>
      </div>
    </WorkspaceLayout>
  );
};
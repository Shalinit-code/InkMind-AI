import React, { createContext, useCallback, useContext, useState } from 'react';
import type {
  EnhancementOptions,
  EnhancementResult,
  RecognitionResult,
  UserSettings,
} from '../types/ocr';
import { DEFAULT_ENHANCEMENT_OPTIONS } from '../types/ocr';
import { computeCharacterStats } from '../utils/ocrAnalysis';
import { clearLegacyRecognitionDatabase } from '../utils/historyStorage';

export interface ToastItem {
  id: string;
  tone: 'success' | 'error' | 'info';
  message: string;
}

const DEFAULT_SETTINGS: UserSettings = {
  ocrMode: 'builtin',
  fastApiUrl: (import.meta.env.VITE_FASTAPI_API_URL as string) || '',
  defaultCaseSensitive: false,
  autoEnhanceOnUpload: false,
  autoContrast: true,
  autoSharpen: true,
  autoDeskew: true,
  highlightColor: '#2563eb',
};

const SETTINGS_STORAGE_KEY = 'inkmind_settings_v1';

type SessionRecognition = RecognitionResult & { id: number };

interface SessionStats {
  imagesProcessed: number;
  charactersRecognized: number;
  wordsExtracted: number;
}

function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      ocrMode: parsed.ocrMode === 'fastapi' ? 'fastapi' : 'builtin',
      fastApiUrl: typeof parsed.fastApiUrl === 'string' ? parsed.fastApiUrl : '',
      defaultCaseSensitive: Boolean(parsed.defaultCaseSensitive),
      autoEnhanceOnUpload: Boolean(parsed.autoEnhanceOnUpload),
      autoContrast:
        typeof parsed.autoContrast === 'boolean' ? parsed.autoContrast : DEFAULT_SETTINGS.autoContrast,
      autoSharpen:
        typeof parsed.autoSharpen === 'boolean' ? parsed.autoSharpen : DEFAULT_SETTINGS.autoSharpen,
      autoDeskew:
        typeof parsed.autoDeskew === 'boolean' ? parsed.autoDeskew : DEFAULT_SETTINGS.autoDeskew,
      highlightColor:
        typeof parsed.highlightColor === 'string' && /^#[0-9a-f]{6}$/i.test(parsed.highlightColor)
          ? parsed.highlightColor
          : '#2563eb',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export interface StagedImage {
  filename: string;
  mimeType: string;
  dataUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
}

interface AppContextValue {
  settings: UserSettings;
  updateSettings: (patch: Partial<UserSettings>) => void;
  stagedImage: StagedImage | null;
  setStagedImage: (img: StagedImage | null) => void;
  enhancementOptions: EnhancementOptions;
  setEnhancementOptions: React.Dispatch<React.SetStateAction<EnhancementOptions>>;
  enhancementResult: EnhancementResult | null;
  setEnhancementResult: (res: EnhancementResult | null) => void;
  activeResult: RecognitionResult | null;
  setActiveResult: (res: RecognitionResult | null) => void;
  history: SessionRecognition[];
  recognitionStatus: 'ready' | 'recognizing';
  sessionStats: SessionStats;
  deleteHistoryRecord: (id: number) => Promise<boolean>;
  loadHistoryRecord: (id: number) => Promise<RecognitionResult | null>;
  saveEditedText: (id: number, editedText: string) => Promise<RecognitionResult | null>;
  clearLocalData: () => Promise<void>;
  runOcrRequest: (params: {
    image: StagedImage;
    enhancedImageData: string | null;
    useEnhancedForOcr: boolean;
    blurScore: number | null;
    blurLabel: string | null;
    title: string;
    enhancementOptions: EnhancementOptions;
  }) => Promise<RecognitionResult>;
  toasts: ToastItem[];
  pushToast: (tone: ToastItem['tone'], message: string) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<UserSettings>(loadSettings);
  const [stagedImage, setStagedImage] = useState<StagedImage | null>(null);
  const [enhancementOptions, setEnhancementOptions] = useState<EnhancementOptions>(
    DEFAULT_ENHANCEMENT_OPTIONS
  );
  const [enhancementResult, setEnhancementResult] = useState<EnhancementResult | null>(null);
  const [activeResult, setActiveResult] = useState<RecognitionResult | null>(null);
  const [history, setHistory] = useState<SessionRecognition[]>([]);
  const [recognitionStatus, setRecognitionStatus] = useState<'ready' | 'recognizing'>('ready');
  const [sessionStats, setSessionStats] = useState<SessionStats>({
    imagesProcessed: 0,
    charactersRecognized: 0,
    wordsExtracted: 0,
  });
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((tone: ToastItem['tone'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const deleteHistoryRecord = useCallback(
    async (id: number): Promise<boolean> => {
      setHistory((prev) => prev.filter((item) => item.id !== id));
      setActiveResult((prev) => (prev?.id === id ? null : prev));
      pushToast('success', 'Session record removed.');
      return true;
    },
    [pushToast]
  );

  const loadHistoryRecord = useCallback(
    async (id: number): Promise<RecognitionResult | null> => {
      const record = history.find((item) => item.id === id);
      if (!record) {
        pushToast('error', 'This scan is no longer available in the current session.');
        return null;
      }
      setActiveResult(record);
      return record;
    },
    [history, pushToast]
  );

  const saveEditedText = useCallback(
    async (id: number, editedText: string): Promise<RecognitionResult | null> => {
      const existing = history.find((item) => item.id === id);
      if (!existing) {
        pushToast('error', 'This scan is no longer available in the current session.');
        return null;
      }
      const data = { ...existing, editedText, stats: computeCharacterStats(editedText) };
      setActiveResult(data);
      setHistory((prev) => prev.map((item) => item.id === id ? data : item));
      pushToast('success', 'Edits updated for this session.');
      return data;
    },
    [history, pushToast]
  );

  const clearLocalData = useCallback(async () => {
    setHistory([]);
    setRecognitionStatus('ready');
    setSessionStats({ imagesProcessed: 0, charactersRecognized: 0, wordsExtracted: 0 });
    setActiveResult(null);
    setStagedImage(null);
    setEnhancementResult(null);
    setEnhancementOptions(DEFAULT_ENHANCEMENT_OPTIONS);
    setSettings(DEFAULT_SETTINGS);
    try {
      localStorage.removeItem(SETTINGS_STORAGE_KEY);
    } catch {
      // Continue clearing in-memory data if browser storage is unavailable.
    }
    try {
      await clearLegacyRecognitionDatabase();
      pushToast('success', 'Session data and saved preferences cleared.');
    } catch {
      pushToast('error', 'Session data cleared, but older saved scans could not be removed.');
    }
  }, [pushToast]);

  const runOcrRequest = useCallback(
    async (params: {
      image: StagedImage;
      enhancedImageData: string | null;
      useEnhancedForOcr: boolean;
      blurScore: number | null;
      blurLabel: string | null;
      title: string;
      enhancementOptions: EnhancementOptions;
    }): Promise<RecognitionResult> => {
      setRecognitionStatus('recognizing');
      try {
      const payload = {
        imageData: params.image.dataUrl,
        enhancedImageData: params.enhancedImageData,
        useEnhancedForOcr: params.useEnhancedForOcr,
        filename: params.image.filename,
        title: params.title,
        blurScore: params.blurScore,
        blurLabel: params.blurLabel,
        imageWidth: params.image.width,
        imageHeight: params.image.height,
        enhancementOptions: params.enhancementOptions,
      };

      const useCustomFastApi =
        settings.ocrMode === 'fastapi' && settings.fastApiUrl.trim().length > 0;

      let res: Response;
      if (useCustomFastApi) {
        const cleanBase = settings.fastApiUrl.trim().replace(/\/+$/, '');
        if (!/^https?:\/\//i.test(cleanBase)) {
          throw new Error('FastAPI Backend URL must start with http:// or https://.');
        }
        res = await fetch(`${cleanBase}/api/recognition/process`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } else {
        res = await fetch('/api/recognition/process', {
          method: 'POST',
          body: JSON.stringify(payload),
          headers: { 'Content-Type': 'application/json' },
        });
      }

      const data = (await res.json()) as RecognitionResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Handwriting recognition failed. Please try again.');
      }

      const record: RecognitionResult = {
        ...data,
        id: data.id ?? Date.now(),
        savedToCloud: false,
      };
      setActiveResult(record);
      setHistory((prev) => [record as SessionRecognition, ...prev]);
      setSessionStats((prev) => ({
        imagesProcessed: prev.imagesProcessed + 1,
        charactersRecognized: prev.charactersRecognized + record.stats.totalChars,
        wordsExtracted: prev.wordsExtracted + record.stats.words,
      }));
      return record;
      } finally {
        setRecognitionStatus('ready');
      }
    },
    [pushToast, settings.fastApiUrl, settings.ocrMode]
  );

  return (
    <AppContext.Provider
      value={{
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
        history,
        recognitionStatus,
        sessionStats,
        deleteHistoryRecord,
        loadHistoryRecord,
        saveEditedText,
        clearLocalData,
        runOcrRequest,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider.');
  return ctx;
}

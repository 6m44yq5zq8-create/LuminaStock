import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowUp,
  ArrowUpCircle,
  Check,
  CheckCircle2,
  Compass,
  Database,
  Download,
  Eye,
  EyeOff,
  FileText,
  FolderInput,
  FolderOpen,
  Globe,
  HardDrive,
  KeyRound,
  Keyboard,
  Newspaper,
  Palette,
  Pause,
  Play,
  PlugZap,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  MAX_CUSTOM_API_PROFILES,
  type AiCopilotConfigSummary,
  type AiProviderPreset,
  type AiTestResult,
  type AppSettings,
  type CustomApiAuthMode,
  type CustomStockApiCollection,
  type CustomStockApiConfigSummary,
  type CustomStockApiProvider,
  type CustomStockApiTestResult,
  type DataSourceHealthEntry,
  type DataSourceMode,
  type HistoryCacheStats,
  type IntradayDepth,
  type LanguageCode,
  type MentionSpikeCheckResult,
  type MentionSpikeConfigSummary,
  type NewsApiProvider,
  type NewsProviderConfigSummary,
  type PortfolioCurrency,
  type ResolvedAppearance,
  type StorageLocationInfo,
  type DiagnosticLogInfo,
  type UpdateStatus,
} from '../../shared/types';
import { normalizeIntradayDepth } from '../../shared/timeframeUtils';
import { LANGUAGES } from '../i18n/translations';
import type { FullTranslationDict } from '../i18n/extra';
import { api } from '../services/api';
import { AnimatedModal, GlassPill } from './LiquidGlass';
import { ThemeStudio } from './ThemeStudio';

const REFRESH_OPTIONS = [0, 15, 30, 60];
const BASE_CURRENCIES: PortfolioCurrency[] = ['USD', 'CNY', 'EUR', 'JPY', 'HKD', 'GBP'];
const DAILY_CACHE_HOURS = [6, 24, 72, 168, 720];
const INTRADAY_CACHE_MINS = [0, 2, 5, 15];

const AI_PRESETS: Array<{
  id: AiProviderPreset;
  baseUrl: string;
  model: string;
}> = [
  { id: 'ollama', baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen2.5:7b' },
  { id: 'openai', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { id: 'deepseek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  { id: 'openrouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini' },
  { id: 'custom', baseUrl: '', model: '' },
];

const CUSTOM_ADAPTERS: Array<{ id: CustomStockApiProvider; label: string; hint: string }> = [
  { id: 'twelvedata', label: 'Twelve Data', hint: 'https://api.twelvedata.com' },
  { id: 'finnhub', label: 'Finnhub', hint: 'https://finnhub.io/api/v1' },
  { id: 'alphavantage', label: 'Alpha Vantage', hint: 'https://www.alphavantage.co' },
  { id: 'polygon', label: 'Polygon.io', hint: 'https://api.polygon.io' },
  { id: 'custom-http', label: 'Custom REST', hint: 'https://your-host/kline?symbol={symbol}' },
];

function formatCacheBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  resolvedMode: ResolvedAppearance;
  updateStatus?: UpdateStatus;
  storageInfo?: StorageLocationInfo | null;
  t: FullTranslationDict;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onCustomApiSaved?: () => void;
  onNewsProviderSaved?: (cfg: NewsProviderConfigSummary) => void;
  onToast?: (msg: string) => void;
  onOpenUpdater?: () => void;
  onOpenStorageFolder?: () => void;
  onChangeStorageFolder?: () => void;
  onResetStorageFolder?: () => void;
  onReplayOnboarding?: () => void;
  onExportBackup: () => void;
  onImportBackup: () => void;
  onClose: () => void;
}

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  desc?: string;
  disabled?: boolean;
}> = ({ checked, onChange, label, desc, disabled }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl glass-tile text-left transition-colors ${
      disabled ? 'opacity-45 cursor-not-allowed' : 'hover:bg-[var(--glass-bg-hover)] cursor-pointer'
    }`}
  >
    <div className="min-w-0">
      <div className="text-xs font-medium text-[var(--text-primary)]">{label}</div>
      {desc && <div className="text-[10.5px] text-[var(--text-muted)] mt-0.5">{desc}</div>}
    </div>
    <span
      className={`w-9 h-5 rounded-full p-0.5 transition-colors duration-200 shrink-0 flex items-center ${
        checked ? 'bg-[var(--accent)]' : 'bg-slate-400/35'
      }`}
    >
      <span
        className={`w-4 h-4 rounded-full shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-4' : 'translate-x-0'
        }`}
        style={{ backgroundColor: checked ? 'var(--accent-fg)' : '#ffffff' }}
      />
    </span>
  </button>
);

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  resolvedMode,
  updateStatus,
  storageInfo,
  t,
  onUpdate,
  onCustomApiSaved,
  onNewsProviderSaved,
  onToast,
  onOpenUpdater,
  onOpenStorageFolder,
  onChangeStorageFolder,
  onResetStorageFolder,
  onReplayOnboarding,
  onExportBackup,
  onImportBackup,
  onClose,
}) => {
  const [apiProfiles, setApiProfiles] = useState<CustomStockApiConfigSummary[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [isAddingProfile, setIsAddingProfile] = useState(false);
  const [profileName, setProfileName] = useState('');
  const [profileEnabled, setProfileEnabled] = useState(true);
  const [provider, setProvider] = useState<CustomStockApiProvider>('twelvedata');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [baseUrl, setBaseUrl] = useState('');
  const [chartUrlTemplate, setChartUrlTemplate] = useState('');
  const [quoteUrlTemplate, setQuoteUrlTemplate] = useState('');
  const [searchUrlTemplate, setSearchUrlTemplate] = useState('');
  const [authMode, setAuthMode] = useState<CustomApiAuthMode>('query');
  const [authHeaderName, setAuthHeaderName] = useState('X-API-Key');
  const [authQueryParam, setAuthQueryParam] = useState('apikey');
  const [fallbackToBuiltin, setFallbackToBuiltin] = useState(true);
  const [savingApi, setSavingApi] = useState(false);
  const [testingApi, setTestingApi] = useState(false);
  const [testResult, setTestResult] = useState<CustomStockApiTestResult | null>(null);

  const [cacheStats, setCacheStats] = useState<HistoryCacheStats | null>(null);
  const [clearingCache, setClearingCache] = useState(false);
  const [sourceHealth, setSourceHealth] = useState<DataSourceHealthEntry[]>([]);
  const [diagnosticLogInfo, setDiagnosticLogInfo] = useState<DiagnosticLogInfo | null>(null);

  // BYOK / Local Ollama AI Copilot state
  const [aiSummary, setAiSummary] = useState<AiCopilotConfigSummary | null>(null);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [aiPreset, setAiPreset] = useState<AiProviderPreset>('ollama');
  const [aiBaseUrl, setAiBaseUrl] = useState('http://127.0.0.1:11434/v1');
  const [aiModel, setAiModel] = useState('qwen2.5:7b');
  const [aiKeyInput, setAiKeyInput] = useState('');
  const [showAiKey, setShowAiKey] = useState(false);
  const [savingAi, setSavingAi] = useState(false);
  const [testingAi, setTestingAi] = useState(false);
  const [aiTestResult, setAiTestResult] = useState<AiTestResult | null>(null);

  // Optional mention-spike alert state
  const [mentionSummary, setMentionSummary] = useState<MentionSpikeConfigSummary | null>(null);
  const [mentionEnabled, setMentionEnabled] = useState(false);
  const [mentionKeyInput, setMentionKeyInput] = useState('');
  const [showMentionKey, setShowMentionKey] = useState(false);
  const [savingMention, setSavingMention] = useState(false);
  const [checkingMention, setCheckingMention] = useState(false);
  const [mentionNote, setMentionNote] = useState<{ ok: boolean; message: string } | null>(null);

  // Optional third-party news API state (off by default)
  const [newsSummary, setNewsSummary] = useState<NewsProviderConfigSummary | null>(null);
  const [newsEnabled, setNewsEnabled] = useState(false);
  const [newsProvider, setNewsProvider] = useState<NewsApiProvider>('finnhub');
  const [newsKeyInput, setNewsKeyInput] = useState('');
  const [showNewsKey, setShowNewsKey] = useState(false);
  const [newsUrlTemplate, setNewsUrlTemplate] = useState('');
  const [savingNews, setSavingNews] = useState(false);
  const [newsErrorMsg, setNewsErrorMsg] = useState<string | null>(null);

  const editingProfile = editingProfileId
    ? (apiProfiles.find((p) => p.id === editingProfileId) ?? null)
    : null;

  const isProfileUsable = (p?: CustomStockApiConfigSummary | null) =>
    Boolean(
      p &&
        p.enabled !== false &&
        (p.provider === 'custom-http'
          ? Boolean(p.chartUrlTemplate?.trim() || p.quoteUrlTemplate?.trim() || p.baseUrl?.trim())
          : p.hasApiKey)
    );

  const hasUsableCustomProfile = apiProfiles.some((p) => isProfileUsable(p));

  const resetFormForNewProfile = (nextProvider: CustomStockApiProvider = 'twelvedata') => {
    setEditingProfileId(null);
    setIsAddingProfile(true);
    setProfileName('');
    setProfileEnabled(true);
    setProvider(nextProvider);
    setApiKeyInput('');
    setBaseUrl('');
    setChartUrlTemplate('');
    setQuoteUrlTemplate('');
    setSearchUrlTemplate('');
    setAuthMode('query');
    setAuthHeaderName('X-API-Key');
    setAuthQueryParam('apikey');
    setFallbackToBuiltin(true);
    setTestResult(null);
  };

  const applySummaryToForm = (sum: CustomStockApiConfigSummary) => {
    setEditingProfileId(sum.id);
    setIsAddingProfile(false);
    setProfileName(sum.name || '');
    setProfileEnabled(sum.enabled !== false);
    setProvider(sum.provider || 'twelvedata');
    setBaseUrl(sum.baseUrl || '');
    setChartUrlTemplate(sum.chartUrlTemplate || '');
    setQuoteUrlTemplate(sum.quoteUrlTemplate || '');
    setSearchUrlTemplate(sum.searchUrlTemplate || '');
    setAuthMode(sum.authMode || 'query');
    setAuthHeaderName(sum.authHeaderName || 'X-API-Key');
    setAuthQueryParam(sum.authQueryParam || 'apikey');
    setFallbackToBuiltin(sum.fallbackToBuiltin !== false);
  };

  const applyCollection = (
    col: CustomStockApiCollection,
    options: { syncForm?: boolean; selectId?: string | null } = {}
  ) => {
    const nextProfiles = Array.isArray(col.profiles) ? col.profiles : [];
    setApiProfiles(nextProfiles);
    setActiveProfileId(col.activeProfileId ?? nextProfiles[0]?.id ?? null);

    if (options.syncForm === false) return;

    if (nextProfiles.length === 0) {
      resetFormForNewProfile('twelvedata');
      return;
    }

    const preferredId = options.selectId !== undefined ? options.selectId : editingProfileId;
    const target =
      (preferredId ? nextProfiles.find((p) => p.id === preferredId) : undefined) ??
      nextProfiles.find((p) => p.id === col.activeProfileId) ??
      nextProfiles[0];
    if (target) {
      applySummaryToForm(target);
      setApiKeyInput('');
    }
  };

  const refreshHealthOnly = () => {
    api
      .getDataSourceHealth?.()
      .then((entries) => {
        if (Array.isArray(entries)) setSourceHealth(entries);
      })
      .catch(() => {});
  };

  const refreshTelemetry = (syncForm = true, selectId?: string | null) => {
    if (api.listCustomApiProfiles) {
      api
        .listCustomApiProfiles()
        .then((col) => {
          if (col) applyCollection(col, { syncForm, selectId });
        })
        .catch(() => {});
    } else {
      api
        .getCustomApiConfig?.()
        .then((sum) => {
          if (sum) {
            setApiProfiles([sum]);
            setActiveProfileId(sum.id);
            if (syncForm) applySummaryToForm(sum);
          }
        })
        .catch(() => {});
    }
    refreshHealthOnly();
  };

  useEffect(() => {
    if (!open) return;
    setTestResult(null);
    setApiKeyInput('');
    setAiTestResult(null);
    setAiKeyInput('');
    refreshTelemetry(true);
    setMentionNote(null);
    setMentionKeyInput('');
    api
      .getMentionSpikeConfig?.()
      .then((cfg) => {
        if (cfg) {
          setMentionSummary(cfg);
          setMentionEnabled(Boolean(cfg.enabled));
        }
      })
      .catch(() => {});
    api
      .getNewsProviderConfig?.()
      .then((cfg) => {
        if (cfg) {
          setNewsSummary(cfg);
          setNewsEnabled(Boolean(cfg.enabled));
          setNewsProvider(cfg.provider || 'finnhub');
          setNewsUrlTemplate(cfg.customUrlTemplate || '');
        }
      })
      .catch(() => {});
    api
      .getAiConfig?.()
      .then((ai) => {
        if (ai) {
          setAiSummary(ai);
          setAiEnabled(Boolean(ai.enabled));
          setAiPreset(ai.preset || 'ollama');
          setAiBaseUrl(ai.baseUrl || 'http://127.0.0.1:11434/v1');
          setAiModel(ai.model || 'qwen2.5:7b');
        }
      })
      .catch(() => {});
    api
      .getDiagnosticLogInfo?.()
      .then((info) => {
        if (info) setDiagnosticLogInfo(info);
      })
      .catch(() => {});
    api
      .getHistoryCacheStats?.()
      .then((stats) => {
        if (stats) setCacheStats(stats);
      })
      .catch(() => {});
  }, [open]);

  const handleSaveNewsProvider = async (clearKey = false) => {
    if (!api.saveNewsProviderConfig) return;
    setSavingNews(true);
    setNewsErrorMsg(null);
    try {
      const saved = await api.saveNewsProviderConfig({
        enabled: newsEnabled,
        provider: newsProvider,
        apiKey: clearKey ? undefined : newsKeyInput.trim() || undefined,
        clearApiKey: clearKey,
        customUrlTemplate: newsProvider === 'custom-http' ? newsUrlTemplate.trim() : undefined,
      });
      setNewsSummary(saved);
      setNewsKeyInput('');
      setNewsUrlTemplate(saved.customUrlTemplate || '');
      onNewsProviderSaved?.(saved);
      onToast?.(t.newsProviderSavedToast);
    } catch (err: any) {
      setNewsErrorMsg(err?.message || t.newsErrInvalidConfig);
    } finally {
      setSavingNews(false);
    }
  };

  const handleSaveAi = async (clearKey = false) => {
    if (!api.saveAiConfig) return;
    setSavingAi(true);
    try {
      const saved = await api.saveAiConfig({
        enabled: aiEnabled,
        preset: aiPreset,
        baseUrl: aiBaseUrl,
        model: aiModel,
        apiKey: clearKey ? undefined : aiKeyInput.trim() || undefined,
        clearApiKey: clearKey,
      });
      setAiSummary(saved);
      setAiKeyInput('');
      setAiTestResult(null);
      onToast?.(t.aiSavedToast);
    } catch (err: any) {
      setAiTestResult({
        ok: false,
        latencyMs: 0,
        model: aiModel,
        message: err?.message || 'Failed to save AI configuration.',
      });
    } finally {
      setSavingAi(false);
    }
  };

  const handleTestAi = async () => {
    if (!api.testAiConfig) return;
    setTestingAi(true);
    setAiTestResult(null);
    try {
      const res = await api.testAiConfig({
        enabled: true,
        preset: aiPreset,
        baseUrl: aiBaseUrl,
        model: aiModel,
        apiKey: aiKeyInput.trim() || undefined,
      });
      setAiTestResult(res);
    } catch (err: any) {
      setAiTestResult({
        ok: false,
        latencyMs: 0,
        model: aiModel,
        message: err?.message || 'AI connection test failed.',
      });
    } finally {
      setTestingAi(false);
    }
  };

  const describeMentionResult = (res: MentionSpikeCheckResult): { ok: boolean; message: string } => {
    switch (res.status) {
      case 'ok':
        return { ok: true, message: `${t.mentionSpikeResultOk} · ${t.mentionSpikeSpikes}: ${res.spikes.length}` };
      case 'already-checked':
        return { ok: true, message: t.mentionSpikeResultOk };
      case 'no-key':
        return { ok: false, message: t.mentionSpikeResultNoKey };
      case 'disabled':
        return { ok: false, message: t.mentionSpikeResultDisabled };
      case 'no-tickers':
        return { ok: false, message: t.mentionSpikeResultNoTickers };
      case 'invalid-key':
        return { ok: false, message: t.mentionSpikeResultInvalidKey };
      case 'quota':
        return { ok: false, message: t.mentionSpikeResultQuota };
      default:
        return { ok: false, message: t.mentionSpikeResultError };
    }
  };

  const handleSaveMention = async (clearKey = false) => {
    if (!api.saveMentionSpikeConfig) return;
    setSavingMention(true);
    try {
      const saved = await api.saveMentionSpikeConfig({
        enabled: mentionEnabled,
        apiKey: clearKey ? undefined : mentionKeyInput.trim() || undefined,
        clearApiKey: clearKey,
      });
      setMentionSummary(saved);
      setMentionKeyInput('');
      setMentionNote(null);
      onToast?.(t.mentionSpikeSavedToast);
    } catch (err: any) {
      setMentionNote({ ok: false, message: err?.message || t.mentionSpikeResultError });
    } finally {
      setSavingMention(false);
    }
  };

  const handleCheckMention = async () => {
    if (!api.checkMentionSpikeNow) return;
    setCheckingMention(true);
    setMentionNote(null);
    try {
      const res = await api.checkMentionSpikeNow();
      setMentionNote(describeMentionResult(res));
      const cfg = await api.getMentionSpikeConfig?.();
      if (cfg) setMentionSummary(cfg);
    } catch {
      setMentionNote({ ok: false, message: t.mentionSpikeResultError });
    } finally {
      setCheckingMention(false);
    }
  };

  const buildApiInput = (clearKey = false) => ({
    id: editingProfileId || undefined,
    name: profileName.trim() || undefined,
    enabled: profileEnabled,
    provider,
    apiKey: clearKey ? undefined : apiKeyInput.trim() || undefined,
    clearApiKey: clearKey,
    baseUrl,
    chartUrlTemplate,
    quoteUrlTemplate,
    searchUrlTemplate,
    authMode,
    authHeaderName,
    authQueryParam,
    fallbackToBuiltin,
  });

  const handleStartAddProfile = () => {
    if (apiProfiles.length >= MAX_CUSTOM_API_PROFILES) {
      onToast?.(t.customApiMaxReached);
      return;
    }
    resetFormForNewProfile('twelvedata');
  };

  const handleSelectProfile = (prof: CustomStockApiConfigSummary) => {
    applySummaryToForm(prof);
    setApiKeyInput('');
    setTestResult(null);
  };

  const handleSaveCustomApi = async () => {
    if (!api.saveCustomApiProfile && !api.saveCustomApiConfig) return;
    setSavingApi(true);
    try {
      const prevIds = new Set(apiProfiles.map((p) => p.id));
      if (api.saveCustomApiProfile) {
        const col = await api.saveCustomApiProfile(buildApiInput(false));
        const savedTarget = editingProfileId
          ? col.profiles.find((p) => p.id === editingProfileId)
          : col.profiles.find((p) => !prevIds.has(p.id));
        applyCollection(col, {
          syncForm: true,
          selectId: savedTarget?.id ?? col.activeProfileId ?? null,
        });
      } else {
        const saved = await api.saveCustomApiConfig(buildApiInput(false));
        setApiProfiles([saved]);
        setActiveProfileId(saved.id);
        applySummaryToForm(saved);
      }
      setApiKeyInput('');
      if (settings.dataSource === 'yahoo' || settings.dataSource === 'eastmoney') {
        onUpdate({ dataSource: 'auto' });
      }
      refreshHealthOnly();
      onCustomApiSaved?.();
      onToast?.(t.customApiSavedToast);
    } catch (err: any) {
      const msg = err?.message || 'Save failed';
      setTestResult({
        ok: false,
        provider,
        symbol: 'AAPL',
        latencyMs: 0,
        message: msg,
      });
      onToast?.(msg);
    } finally {
      setSavingApi(false);
    }
  };

  const handleClearApiKey = async () => {
    if (!editingProfile) {
      setApiKeyInput('');
      return;
    }
    if (!api.saveCustomApiProfile && !api.saveCustomApiConfig) return;
    setSavingApi(true);
    try {
      if (api.saveCustomApiProfile) {
        const col = await api.saveCustomApiProfile({
          ...buildApiInput(true),
          id: editingProfile.id,
        });
        applyCollection(col, { syncForm: true, selectId: editingProfile.id });
      } else {
        const saved = await api.saveCustomApiConfig(buildApiInput(true));
        applySummaryToForm(saved);
      }
      setApiKeyInput('');
      setTestResult(null);
      refreshHealthOnly();
      onCustomApiSaved?.();
    } catch (err: any) {
      onToast?.(err?.message || 'Failed to clear API key');
    } finally {
      setSavingApi(false);
    }
  };

  const handleTestCustomApi = async () => {
    if (!api.testCustomApiConfig) return;
    setTestingApi(true);
    setTestResult(null);
    try {
      const res = await api.testCustomApiConfig(buildApiInput(false), 'AAPL');
      setTestResult(res);
      refreshTelemetry(false);
    } catch (err: any) {
      setTestResult({
        ok: false,
        provider,
        symbol: 'AAPL',
        latencyMs: 0,
        message: err?.message || 'Test failed',
      });
      refreshTelemetry(false);
    } finally {
      setTestingApi(false);
    }
  };

  const handleSetPrimaryProfile = async (id: string) => {
    if (!api.setActiveCustomApiProfile) return;
    setSavingApi(true);
    try {
      const col = await api.setActiveCustomApiProfile(id);
      applyCollection(col, { syncForm: false });
      refreshHealthOnly();
      onCustomApiSaved?.();
    } catch (err: any) {
      onToast?.(err?.message || 'Failed to set primary API');
    } finally {
      setSavingApi(false);
    }
  };

  const handleMoveProfileUp = async (id: string) => {
    if (!api.reorderCustomApiProfiles) return;
    const idx = apiProfiles.findIndex((p) => p.id === id);
    if (idx <= 0) return;
    const orderedIds = apiProfiles.map((p) => p.id);
    [orderedIds[idx - 1], orderedIds[idx]] = [orderedIds[idx], orderedIds[idx - 1]];
    setSavingApi(true);
    try {
      const col = await api.reorderCustomApiProfiles(orderedIds);
      applyCollection(col, { syncForm: false });
      refreshHealthOnly();
      onCustomApiSaved?.();
    } catch (err: any) {
      onToast?.(err?.message || 'Failed to reorder APIs');
    } finally {
      setSavingApi(false);
    }
  };

  const handleToggleProfileEnabled = async (prof: CustomStockApiConfigSummary) => {
    if (!api.saveCustomApiProfile) return;
    setSavingApi(true);
    try {
      const nextEnabled = prof.enabled === false;
      const col = await api.saveCustomApiProfile({
        id: prof.id,
        name: prof.name,
        enabled: nextEnabled,
        provider: prof.provider,
        baseUrl: prof.baseUrl,
        chartUrlTemplate: prof.chartUrlTemplate,
        quoteUrlTemplate: prof.quoteUrlTemplate,
        searchUrlTemplate: prof.searchUrlTemplate,
        authMode: prof.authMode,
        authHeaderName: prof.authHeaderName,
        authQueryParam: prof.authQueryParam,
        fallbackToBuiltin: prof.fallbackToBuiltin,
      });
      applyCollection(col, { syncForm: false });
      if (editingProfileId === prof.id) {
        setProfileEnabled(nextEnabled);
      }
      refreshHealthOnly();
      onCustomApiSaved?.();
    } catch (err: any) {
      onToast?.(err?.message || 'Failed to update API status');
    } finally {
      setSavingApi(false);
    }
  };

  const handleDeleteProfile = async (id: string) => {
    if (!api.deleteCustomApiProfile) return;
    setSavingApi(true);
    try {
      const col = await api.deleteCustomApiProfile(id);
      const deletingEditing = editingProfileId === id;
      applyCollection(col, {
        syncForm: deletingEditing,
        selectId: col.activeProfileId ?? col.profiles[0]?.id ?? null,
      });
      if (deletingEditing) {
        setTestResult(null);
      }
      refreshHealthOnly();
      onCustomApiSaved?.();
      onToast?.(t.customApiDeletedToast);
    } catch (err: any) {
      onToast?.(err?.message || 'Failed to delete API profile');
    } finally {
      setSavingApi(false);
    }
  };

  const handleClearCache = async () => {
    if (!api.clearHistoryCache) return;
    setClearingCache(true);
    try {
      const next = await api.clearHistoryCache();
      setCacheStats(next);
      onToast?.(t.historyCacheClearedToast);
    } catch (err: any) {
      onToast?.(err?.message || 'Failed to clear cache');
    } finally {
      setClearingCache(false);
    }
  };

  const cacheEnabled = settings.historyCacheEnabled !== false;
  const dailyTtlHours = settings.historyCacheTtlHours ?? 24;
  const intradayTtlMin = settings.historyCacheIntradayMin ?? 5;
  const intradayDepth = normalizeIntradayDepth(settings.intradayDepth);
  const currentAdapterMeta = CUSTOM_ADAPTERS.find((a) => a.id === provider) ?? CUSTOM_ADAPTERS[0];

  return (
    <AnimatedModal
      open={open}
      onClose={onClose}
      menuId="modal-settings"
      cardClassName="w-full max-w-[716px] max-h-[88vh] overflow-y-auto rounded-[24px] p-6 flex flex-col gap-5"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.settings}</h2>
        <button
          type="button"
          onClick={onClose}
          className="liquid-pill w-8 h-8 p-0"
          aria-label={t.close}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Unified Visual Studio: Appearance + Backdrops + Accent + Glass Surface + Market Colors */}
      <section className="rounded-[18px] p-4 glass-tile flex flex-col gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
          <Palette className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>
            {t.appearance} · {t.theme}
          </span>
        </div>
        <ThemeStudio
          variant="modal"
          appearance={settings.appearance}
          resolvedMode={resolvedMode}
          theme={settings.theme}
          glassMaterial={settings.glassMaterial || 'balanced'}
          accentPreset={settings.accentPreset || 'auto'}
          colorScheme={settings.colorScheme}
          t={t}
          onChangeAppearance={(appearance) => onUpdate({ appearance })}
          onChangeTheme={(theme) => onUpdate({ theme })}
          onChangeGlassMaterial={(glassMaterial) => onUpdate({ glassMaterial })}
          onChangeAccentPreset={(accentPreset) => onUpdate({ accentPreset })}
          onChangeColorScheme={(colorScheme) => onUpdate({ colorScheme })}
        />
      </section>

      {/* Desktop & Silent Background Companion Controls */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
            <Shield className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span>{t.systemBehavior}</span>
          </div>
          <button
            type="button"
            onClick={() => api.windowQuitApp()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium text-red-500 hover:bg-red-500/10 cursor-pointer transition-colors"
          >
            <Power className="w-3 h-3" />
            <span>{t.quitCompletely}</span>
          </button>
        </div>

        <div className="flex flex-col gap-1.5">
          <ToggleSwitch
            checked={settings.closeToTray}
            onChange={(v) => onUpdate({ closeToTray: v })}
            label={t.closeToTray}
            desc={t.closeToTrayDesc}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            <ToggleSwitch
              checked={settings.launchAtLogin}
              onChange={(v) =>
                onUpdate({ launchAtLogin: v, startMinimized: v ? settings.startMinimized : false })
              }
              label={t.launchAtLogin}
            />
            <ToggleSwitch
              checked={settings.startMinimized}
              disabled={!settings.launchAtLogin}
              onChange={(v) => onUpdate({ startMinimized: v })}
              label={t.startMinimized}
            />
          </div>
          <ToggleSwitch
            checked={settings.globalHotkeyEnabled}
            onChange={(v) => onUpdate({ globalHotkeyEnabled: v })}
            label={t.globalHotkeys}
          />
        </div>
      </section>

      {/* Language (10 global languages) */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
          <Globe className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          <span>{t.language}</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {LANGUAGES.map((lang) => (
            <GlassPill
              key={lang.code}
              active={settings.language === lang.code}
              onClick={() => onUpdate({ language: lang.code as LanguageCode })}
              className="justify-between px-2.5 py-1.5 rounded-xl text-xs"
            >
              <span className="truncate">{lang.nativeName}</span>
              {settings.language === lang.code && (
                <Check className="w-3 h-3 text-[var(--accent)] shrink-0" />
              )}
            </GlassPill>
          ))}
        </div>
      </section>

      {/* Data Feed, Base Currency, Auto Refresh & Backup */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <section className="flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
              <Database className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <span>{t.apiProvider}</span>
            </div>
            <div className="flex flex-col gap-1.5">
              {(
                [
                  { id: 'auto', label: t.providerAuto },
                  { id: 'yahoo', label: t.providerYahoo },
                  { id: 'eastmoney', label: t.providerEastmoney },
                  { id: 'custom', label: t.providerCustom },
                ] as Array<{ id: DataSourceMode; label: string }>
              ).map((p) => (
                <GlassPill
                  key={p.id}
                  active={settings.dataSource === p.id}
                  onClick={() => onUpdate({ dataSource: p.id })}
                  className="justify-between px-3 py-1.5 rounded-xl"
                >
                  <span className="text-xs truncate">{p.label}</span>
                  {settings.dataSource === p.id && (
                    <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                  )}
                </GlassPill>
              ))}
            </div>

            {(settings.dataSource === 'auto' || settings.dataSource === 'custom') &&
              sourceHealth.length > 0 && (
                <div className="rounded-xl px-2.5 py-2 glass-tile flex flex-col gap-1.5 animate-fade-scale">
                  <div className="flex items-center gap-1.5 text-[10px] font-medium text-[var(--text-muted)]">
                    <Activity className="w-3 h-3 text-[var(--accent)]" />
                    <span>{t.autoRouteHealthTitle}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {sourceHealth.map((entry) => {
                      const displayLabel = entry.label || entry.provider;
                      return (
                        <span
                          key={entry.id || entry.provider}
                          title={
                            entry.lastError ||
                            `${displayLabel} (${entry.provider}) · ${
                              entry.healthy ? t.sourceHealthy : t.sourceCooldown
                            }`
                          }
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] glass-tile text-[var(--text-secondary)]"
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              entry.healthy ? 'bg-emerald-500' : 'bg-amber-500'
                            }`}
                          />
                          <span
                            className={`font-medium truncate max-w-[110px] ${
                              entry.label ? '' : 'uppercase'
                            }`}
                          >
                            {displayLabel}
                          </span>
                          {entry.inCooldown ? (
                            <span className="font-num text-amber-500">
                              {entry.cooldownRemainingSec}s
                            </span>
                          ) : entry.emaLatencyMs !== undefined ? (
                            <span className="font-num text-[var(--text-muted)]">
                              {entry.emaLatencyMs}ms
                            </span>
                          ) : null}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
              <span className="font-num font-bold text-xs text-[var(--text-muted)]">$</span>
              <span>{t.baseCurrency}</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {BASE_CURRENCIES.map((curr) => (
                <GlassPill
                  key={curr}
                  active={settings.baseCurrency === curr}
                  onClick={() => onUpdate({ baseCurrency: curr })}
                  className="rounded-xl py-1.5 font-num text-xs"
                >
                  {curr}
                </GlassPill>
              ))}
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
            <RefreshCw className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span>{t.autoRefresh}</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {REFRESH_OPTIONS.map((sec) => (
              <GlassPill
                key={sec}
                active={settings.refreshIntervalSec === sec}
                onClick={() => onUpdate({ refreshIntervalSec: sec })}
                className="rounded-xl py-1.5"
              >
                {sec === 0 ? t.refreshOff : `${t.refreshEvery} ${sec}${t.seconds}`}
              </GlassPill>
            ))}
          </div>

          <div className="pt-2 flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
              <HardDrive className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <span>{t.dataBackup}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <GlassPill size="xs" onClick={onExportBackup} className="rounded-xl py-1.5">
                <Download className="w-3.5 h-3.5" />
                <span>{t.exportBackup}</span>
              </GlassPill>
              <GlassPill size="xs" onClick={onImportBackup} className="rounded-xl py-1.5">
                <Upload className="w-3.5 h-3.5" />
                <span>{t.importBackup}</span>
              </GlassPill>
            </div>
          </div>
        </section>
      </div>

      {/* Custom Stock Market Data API (BYO Key / Custom REST Endpoint) */}
      <section data-section="custom-api" className="rounded-[18px] p-4 glass-tile flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <KeyRound className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>{t.customApiTitle}</span>
            <span className="font-num text-[10px] font-medium px-2 py-0.5 rounded-full glass-tile text-[var(--text-muted)]">
              {apiProfiles.length}/{MAX_CUSTOM_API_PROFILES}
            </span>
            {settings.dataSource === 'custom' && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)] animate-fade-scale">
                {t.customApiUseNow}
              </span>
            )}
            {settings.dataSource === 'auto' && hasUsableCustomProfile && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)] animate-fade-scale">
                {t.customApiAutoJoined}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {settings.dataSource !== 'custom' && hasUsableCustomProfile && (
              <GlassPill
                size="xs"
                onClick={() => onUpdate({ dataSource: 'custom' })}
                className="text-[10.5px]"
              >
                <Check className="w-3 h-3 text-[var(--accent)]" />
                <span>{t.providerCustom}</span>
              </GlassPill>
            )}
            <GlassPill
              size="xs"
              disabled={apiProfiles.length >= MAX_CUSTOM_API_PROFILES}
              title={
                apiProfiles.length >= MAX_CUSTOM_API_PROFILES ? t.customApiMaxReached : undefined
              }
              onClick={handleStartAddProfile}
              className="text-[10.5px]"
            >
              <Plus className="w-3 h-3 text-[var(--accent)]" />
              <span>{t.customApiAddProfile}</span>
            </GlassPill>
          </div>
        </div>

        <p className="text-[11px] text-[var(--text-muted)] m-0">{t.customApiDesc}</p>

        {/* Saved Profiles List (Priority #1 Primary -> #2/#3 Failover Backup) */}
        {apiProfiles.length === 0 ? (
          <div className="rounded-xl px-3 py-2 glass-tile text-[11px] text-[var(--text-muted)]">
            {t.customApiNoProfilesHint}
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {apiProfiles.map((prof, idx) => {
              const isSelected = !isAddingProfile && editingProfileId === prof.id;
              const isPrimary = prof.id === activeProfileId || idx === 0;
              const isEnabled = prof.enabled !== false;
              return (
                <div
                  key={prof.id}
                  className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border transition-all ${
                    isSelected
                      ? 'liquid-pill-active border-[var(--accent-border)]'
                      : 'glass-tile hover:border-[var(--accent-border)]/60'
                  } ${isEnabled ? 'opacity-100' : 'opacity-65'}`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectProfile(prof)}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <span
                      className={`font-num text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${
                        isPrimary
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'glass-tile text-[var(--text-muted)]'
                      }`}
                    >
                      #{idx + 1} · {isPrimary ? t.customApiPrimaryBadge : t.customApiBackupBadge}
                    </span>
                    <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {prof.name}
                    </span>
                    <span className="text-[10px] uppercase font-num px-1.5 py-0.5 rounded-md glass-tile text-[var(--text-muted)] shrink-0">
                      {prof.provider}
                    </span>
                    {prof.maskedApiKey && (
                      <span className="hidden sm:inline font-num text-[10px] text-[var(--text-muted)] shrink-0">
                        {prof.maskedApiKey}
                      </span>
                    )}
                    {prof.historyCapability && prof.historyCapability !== 'unknown' && (
                      <span
                        title={
                          prof.historyCapability === 'quote-only' ? t.hybridHistoryHint : undefined
                        }
                        className={`text-[9.5px] font-medium px-1.5 py-0.5 rounded-full shrink-0 ${
                          prof.historyCapability === 'quote-only'
                            ? 'bg-sky-500/12 text-sky-500'
                            : 'bg-emerald-500/12 text-emerald-500'
                        }`}
                      >
                        {prof.historyCapability === 'quote-only'
                          ? t.customApiCapQuoteOnly
                          : t.customApiCapFull}
                      </span>
                    )}
                    <span
                      className={`text-[9.5px] font-medium px-1.5 py-0.5 rounded-full shrink-0 ${
                        isEnabled
                          ? 'bg-emerald-500/12 text-emerald-500'
                          : 'bg-amber-500/12 text-amber-500'
                      }`}
                    >
                      {isEnabled ? t.customApiEnabledLabel : t.customApiPausedLabel}
                    </span>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    {idx > 1 && (
                      <button
                        type="button"
                        disabled={savingApi}
                        onClick={() => handleMoveProfileUp(prof.id)}
                        title={t.customApiSetPrimary}
                        className="p-1 rounded-lg glass-tile text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                    )}
                    {!isPrimary && (
                      <button
                        type="button"
                        disabled={savingApi}
                        onClick={() => handleSetPrimaryProfile(prof.id)}
                        className="px-2 py-0.5 rounded-lg glass-tile text-[10px] font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] cursor-pointer whitespace-nowrap"
                      >
                        {t.customApiSetPrimary}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={savingApi}
                      onClick={() => handleToggleProfileEnabled(prof)}
                      title={isEnabled ? t.customApiPausedLabel : t.customApiEnabledLabel}
                      className="p-1 rounded-lg glass-tile text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {isEnabled ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    </button>
                    <button
                      type="button"
                      disabled={savingApi}
                      onClick={() => handleDeleteProfile(prof.id)}
                      title={t.customApiDeleteProfile}
                      aria-label={t.customApiDeleteProfile}
                      className="p-1 rounded-lg glass-tile text-[var(--text-muted)] hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Profile Editor Form */}
        {isAddingProfile && apiProfiles.length > 0 && (
          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[11px] text-[var(--accent)] font-medium animate-fade-scale">
            <span>+ {t.customApiAddProfile}</span>
            <button
              type="button"
              onClick={() => handleSelectProfile(apiProfiles[0])}
              className="inline-flex items-center gap-1 text-[10.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-3 h-3" />
              <span>{t.close}</span>
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
          <div className="flex flex-col gap-1">
            <label className="text-[10.5px] font-medium text-[var(--text-secondary)]">
              {t.customApiProfileName}
            </label>
            <input
              type="text"
              maxLength={48}
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder={t.customApiProfileNamePlaceholder}
              className="px-3 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-border)]"
            />
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[10.5px] font-medium text-[var(--text-secondary)]">
              {t.customApiProviderLabel}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {CUSTOM_ADAPTERS.map((ad) => (
                <GlassPill
                  key={ad.id}
                  size="xs"
                  active={provider === ad.id}
                  onClick={() => {
                    setProvider(ad.id);
                    setTestResult(null);
                  }}
                  className="rounded-xl px-2.5 py-1"
                >
                  <span>{ad.label}</span>
                </GlassPill>
              ))}
            </div>
          </div>
        </div>

        {/* API Key Input (Encrypted via safeStorage) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                {t.customApiKeyLabel}
              </label>
              {editingProfile?.hasApiKey && (
                <div className="flex items-center gap-1.5">
                  <span className="font-num text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/12 text-emerald-500">
                    {t.customApiKeySavedHint} {editingProfile.maskedApiKey}
                  </span>
                  <button
                    type="button"
                    onClick={handleClearApiKey}
                    className="text-[10px] text-[var(--text-muted)] hover:text-red-500 cursor-pointer"
                  >
                    {t.customApiClearKey}
                  </button>
                </div>
              )}
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-tile focus-within:border-[var(--accent-border)]">
              <input
                type={showKey ? 'text' : 'password'}
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder={
                  editingProfile?.hasApiKey
                    ? editingProfile.maskedApiKey
                    : t.customApiKeyPlaceholder
                }
                className="w-full bg-transparent border-none outline-none text-xs font-num text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                aria-label="Toggle API key visibility"
              >
                {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {provider !== 'custom-http' ? (
            <div className="flex flex-col gap-1">
              <label className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                {t.customApiBaseUrl}
              </label>
              <input
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder={`${currentAdapterMeta.hint} (${t.customApiBaseUrlPlaceholder})`}
                className="px-3 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs font-num text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-border)]"
              />
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <span className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                {t.customApiAuthMode}
              </span>
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    { id: 'query', label: t.customApiAuthQuery },
                    { id: 'bearer', label: t.customApiAuthBearer },
                    { id: 'header', label: t.customApiAuthHeader },
                    { id: 'none', label: t.customApiAuthNone },
                  ] as Array<{ id: CustomApiAuthMode; label: string }>
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setAuthMode(m.id)}
                    className={`py-1 px-2.5 rounded-xl text-[10.5px] font-medium transition-all cursor-pointer whitespace-nowrap border ${
                      authMode === m.id
                        ? 'liquid-pill-active border-[var(--accent-border)] text-[var(--text-primary)]'
                        : 'glass-tile text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Custom REST Endpoint Templates */}
        {provider === 'custom-http' && (
          <div className="flex flex-col gap-2 pt-0.5 animate-fade-scale">
            <div className="flex flex-col gap-1">
              <label className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                {t.customApiChartUrl}
              </label>
              <input
                type="text"
                value={chartUrlTemplate}
                onChange={(e) => setChartUrlTemplate(e.target.value)}
                placeholder="https://your-host/api/kline?symbol={symbol}&interval={interval}"
                className="px-3 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs font-num text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-border)]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <label className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                  {t.customApiQuoteUrl}
                </label>
                <input
                  type="text"
                  value={quoteUrlTemplate}
                  onChange={(e) => setQuoteUrlTemplate(e.target.value)}
                  placeholder="https://your-host/api/quote?symbol={symbol}"
                  className="px-3 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs font-num text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-border)]"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                  {t.customApiSearchUrl}
                </label>
                <input
                  type="text"
                  value={searchUrlTemplate}
                  onChange={(e) => setSearchUrlTemplate(e.target.value)}
                  placeholder="https://your-host/api/search?q={query}"
                  className="px-3 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs font-num text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-border)]"
                />
              </div>
            </div>

            {(authMode === 'header' || authMode === 'query') && (
              <div className="flex items-center gap-2">
                <label className="text-[10.5px] text-[var(--text-secondary)] shrink-0">
                  {authMode === 'header' ? t.customApiHeaderName : t.customApiQueryParam}
                </label>
                <input
                  type="text"
                  value={authMode === 'header' ? authHeaderName : authQueryParam}
                  onChange={(e) =>
                    authMode === 'header'
                      ? setAuthHeaderName(e.target.value)
                      : setAuthQueryParam(e.target.value)
                  }
                  className="w-44 px-2.5 py-1 rounded-lg glass-tile bg-transparent outline-none text-[11px] font-num text-[var(--text-primary)]"
                />
              </div>
            )}

            <div className="text-[10.5px] font-num text-[var(--text-muted)]">
              {t.customApiPlaceholdersHint}
            </div>
          </div>
        )}

        <ToggleSwitch
          checked={fallbackToBuiltin}
          onChange={setFallbackToBuiltin}
          label={t.customApiFallbackToggle}
          desc={t.customApiFallbackDesc}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-1.5 text-[10.5px] text-[var(--text-muted)]">
            <Shield className="w-3 h-3 shrink-0" />
            <span>{t.customApiEncryptedNote}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <GlassPill
              size="xs"
              disabled={testingApi}
              onClick={handleTestCustomApi}
              className="px-3 py-1"
            >
              <PlugZap className={`w-3.5 h-3.5 ${testingApi ? 'animate-pulse text-[var(--accent)]' : ''}`} />
              <span>{testingApi ? t.customApiTesting : t.customApiTestBtn}</span>
            </GlassPill>

            <button
              type="button"
              disabled={savingApi}
              onClick={handleSaveCustomApi}
              className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-all hover:brightness-110 active:scale-95 disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <Check className="w-3 h-3" />
              <span>{t.customApiSaveBtn}</span>
            </button>
          </div>
        </div>

        {testResult && (
          <div
            className={`flex items-center gap-2 px-3 py-2 rounded-xl text-[11px] animate-fade-scale border ${
              testResult.ok
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-500'
                : 'bg-red-500/10 border-red-500/25 text-red-500'
            }`}
          >
            {testResult.ok ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="font-num break-words leading-snug">{testResult.message}</span>
          </div>
        )}
      </section>

      {/* Local Historical Data Cache (Saves API Quota) */}
      <section data-section="history-cache" className="rounded-[18px] p-4 glass-tile flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <Database className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>{t.historyCacheTitle}</span>
            {cacheStats && (
              <span className="font-num text-[10px] font-medium px-2 py-0.5 rounded-full glass-tile text-[var(--text-muted)]">
                {cacheStats.entryCount} {t.historyCacheStatsSeries} · {formatCacheBytes(cacheStats.totalBytes)} ·{' '}
                {cacheStats.savedRequests} {t.historyCacheStatsSaved}
              </span>
            )}
          </div>

          <GlassPill
            size="xs"
            disabled={clearingCache || !cacheStats || (cacheStats.entryCount === 0 && cacheStats.savedRequests === 0)}
            onClick={handleClearCache}
            className="hover:text-red-500"
          >
            <Trash2 className="w-3 h-3" />
            <span>{t.historyCacheClearBtn}</span>
          </GlassPill>
        </div>

        <p className="text-[11px] text-[var(--text-muted)] m-0">{t.historyCacheDesc}</p>

        <ToggleSwitch
          checked={cacheEnabled}
          onChange={(v) => onUpdate({ historyCacheEnabled: v })}
          label={t.historyCacheEnable}
          desc={t.historyCacheEnableDesc}
        />

        <div
          className={`grid grid-cols-1 sm:grid-cols-2 gap-3 pt-0.5 transition-opacity ${
            cacheEnabled ? 'opacity-100' : 'opacity-45 pointer-events-none'
          }`}
        >
          <div className="flex flex-col gap-1.5">
            <span className="text-[10.5px] font-medium text-[var(--text-secondary)]">
              {t.historyCacheDailyTtl}
            </span>
            <div className="flex flex-wrap gap-1">
              {DAILY_CACHE_HOURS.map((hrs) => (
                <GlassPill
                  key={hrs}
                  size="xs"
                  active={dailyTtlHours === hrs}
                  onClick={() => onUpdate({ historyCacheTtlHours: hrs })}
                  className="font-num px-2.5 py-1 rounded-xl"
                >
                  {hrs < 24 ? `${hrs}h` : `${Math.round(hrs / 24)}d`}
                </GlassPill>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[10.5px] font-medium text-[var(--text-secondary)]">
              {t.historyCacheIntradayTtl}
            </span>
            <div className="flex flex-wrap gap-1">
              {INTRADAY_CACHE_MINS.map((mins) => (
                <GlassPill
                  key={mins}
                  size="xs"
                  active={intradayTtlMin === mins}
                  onClick={() => onUpdate({ historyCacheIntradayMin: mins })}
                  className="font-num px-2.5 py-1 rounded-xl"
                >
                  {mins === 0 ? t.historyCacheIntradayOff : `${mins}m`}
                </GlassPill>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-[var(--glass-border)] flex flex-col gap-2">
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-semibold text-[var(--text-primary)]">
              {t.intradayDepthTitle}
            </span>
            <p className="text-[10.5px] text-[var(--text-muted)] m-0 leading-relaxed">
              {t.intradayDepthDesc}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                {
                  id: 'standard',
                  label: t.intradayDepthStandard,
                  desc: t.intradayDepthStandardDesc,
                },
                {
                  id: 'extended',
                  label: t.intradayDepthExtended,
                  desc: t.intradayDepthExtendedDesc,
                },
                {
                  id: 'max',
                  label: t.intradayDepthMax,
                  desc: t.intradayDepthMaxDesc,
                },
              ] as Array<{ id: IntradayDepth; label: string; desc: string }>
            ).map((opt) => (
              <GlassPill
                key={opt.id}
                active={intradayDepth === opt.id}
                onClick={() => onUpdate({ intradayDepth: opt.id })}
                className="flex-col items-start gap-0.5 px-3 py-2 rounded-xl text-left"
              >
                <div className="w-full flex items-center justify-between gap-1.5">
                  <span className="text-[11.5px] font-medium truncate">{opt.label}</span>
                  {intradayDepth === opt.id && (
                    <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                  )}
                </div>
                <span className="font-num text-[10px] text-[var(--text-muted)]">{opt.desc}</span>
              </GlassPill>
            ))}
          </div>
        </div>
      </section>

      {/* BYOK / Local Ollama AI Copilot Config */}
      <section className="rounded-[18px] p-4 glass-tile flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>{t.aiCopilotSection}</span>
            {aiSummary?.hasApiKey && (
              <span className="font-num text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-500">
                {aiSummary.maskedApiKey}
              </span>
            )}
          </div>
          <GlassPill
            size="xs"
            active={aiEnabled}
            onClick={() => setAiEnabled((v) => !v)}
          >
            <Power className="w-3 h-3" />
            <span>{t.aiEnable}</span>
          </GlassPill>
        </div>

        <p className="text-[11px] text-[var(--text-muted)] m-0">{t.aiCopilotDesc}</p>

        {/* Preset Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10.5px] text-[var(--text-muted)] mr-1">{t.aiPreset}:</span>
          {AI_PRESETS.map((pr) => (
            <GlassPill
              key={pr.id}
              size="xs"
              active={aiPreset === pr.id}
              onClick={() => {
                setAiPreset(pr.id);
                if (pr.baseUrl) setAiBaseUrl(pr.baseUrl);
                if (pr.model) setAiModel(pr.model);
                setAiTestResult(null);
              }}
            >
              <span>
                {pr.id === 'ollama'
                  ? t.aiPresetOllama
                  : pr.id === 'custom'
                  ? t.aiPresetCustom
                  : pr.id === 'openai'
                  ? 'OpenAI'
                  : pr.id === 'deepseek'
                  ? 'DeepSeek'
                  : 'OpenRouter'}
              </span>
            </GlassPill>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="flex flex-col gap-1">
            <label className="text-[10.5px] font-medium text-[var(--text-secondary)]">
              {t.aiBaseUrl}
            </label>
            <input
              type="text"
              value={aiBaseUrl}
              onChange={(e) => {
                setAiBaseUrl(e.target.value);
                setAiTestResult(null);
              }}
              placeholder="http://127.0.0.1:11434/v1"
              className="px-3 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs font-num text-[var(--text-primary)] focus:border-[var(--accent-border)]"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[10.5px] font-medium text-[var(--text-secondary)]">
              {t.aiModel}
            </label>
            <input
              type="text"
              value={aiModel}
              onChange={(e) => {
                setAiModel(e.target.value);
                setAiTestResult(null);
              }}
              placeholder="qwen2.5:7b"
              className="px-3 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs font-num text-[var(--text-primary)] focus:border-[var(--accent-border)]"
            />
          </div>
        </div>

        <div className="text-[10px] font-num text-[var(--text-muted)]">{t.aiBaseUrlHint}</div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <label className="text-[10.5px] font-medium text-[var(--text-secondary)]">
              {t.aiApiKey}
            </label>
            {aiSummary?.hasApiKey && (
              <button
                type="button"
                onClick={() => handleSaveAi(true)}
                className="text-[10.5px] text-red-500 hover:underline cursor-pointer"
              >
                {t.aiClearKey}
              </button>
            )}
          </div>
          <div className="relative flex items-center">
            <input
              type={showAiKey ? 'text' : 'password'}
              value={aiKeyInput}
              onChange={(e) => setAiKeyInput(e.target.value)}
              placeholder={
                aiSummary?.hasApiKey ? aiSummary.maskedApiKey : t.aiApiKeyPlaceholder
              }
              className="w-full pl-3 pr-9 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs font-num text-[var(--text-primary)] focus:border-[var(--accent-border)]"
            />
            <button
              type="button"
              onClick={() => setShowAiKey((v) => !v)}
              className="absolute right-2.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {showAiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[10.5px] text-[var(--text-muted)]">
            <Shield className="w-3 h-3 shrink-0" />
            <span>{t.customApiEncryptedNote}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <GlassPill size="xs" disabled={testingAi} onClick={handleTestAi} className="px-3 py-1">
              <PlugZap className={`w-3.5 h-3.5 ${testingAi ? 'animate-pulse text-[var(--accent)]' : ''}`} />
              <span>{testingAi ? t.aiTesting : t.aiTestConnection}</span>
            </GlassPill>
            <button
              type="button"
              disabled={savingAi}
              onClick={() => handleSaveAi(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-all hover:brightness-110 active:scale-95 disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <Check className="w-3 h-3" />
              <span>{t.aiSaveConfig}</span>
            </button>
          </div>
        </div>

        {aiTestResult && (
          <div
            className={`flex items-center gap-2 px-3 py-2 rounded-xl text-[11px] animate-fade-scale border ${
              aiTestResult.ok
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-500'
                : 'bg-red-500/10 border-red-500/25 text-red-500'
            }`}
          >
            {aiTestResult.ok ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="break-words">{aiTestResult.message}</span>
          </div>
        )}
      </section>

      {/* Optional mention-spike alert (off by default; fields only while enabled) */}
      <section className="rounded-[18px] p-4 glass-tile flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <Activity className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>{t.mentionSpikeSection}</span>
            {mentionSummary?.hasApiKey && (
              <span className="font-num text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-500">
                {mentionSummary.maskedApiKey}
              </span>
            )}
          </div>
          <GlassPill size="xs" active={mentionEnabled} onClick={() => setMentionEnabled((v) => !v)}>
            <Power className="w-3 h-3" />
            <span>{t.mentionSpikeEnable}</span>
          </GlassPill>
        </div>

        <p className="text-[11px] text-[var(--text-muted)] m-0">{t.mentionSpikeDesc}</p>

        {(mentionEnabled || mentionSummary?.enabled) && (
          <>
            {mentionEnabled && (
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <label className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                    {t.mentionSpikeApiKey}
                  </label>
                  {mentionSummary?.hasApiKey && (
                    <button
                      type="button"
                      onClick={() => handleSaveMention(true)}
                      className="text-[10.5px] text-red-500 hover:underline cursor-pointer"
                    >
                      {t.mentionSpikeClearKey}
                    </button>
                  )}
                </div>
                <div className="relative flex items-center">
                  <input
                    type={showMentionKey ? 'text' : 'password'}
                    value={mentionKeyInput}
                    onChange={(e) => setMentionKeyInput(e.target.value)}
                    placeholder={
                      mentionSummary?.hasApiKey
                        ? mentionSummary.maskedApiKey
                        : t.mentionSpikeApiKeyPlaceholder
                    }
                    className="w-full pl-3 pr-9 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs font-num text-[var(--text-primary)] focus:border-[var(--accent-border)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowMentionKey((v) => !v)}
                    className="absolute right-2.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {showMentionKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <div className="flex items-center gap-1.5 text-[10.5px] text-[var(--text-muted)]">
                  <Shield className="w-3 h-3 shrink-0" />
                  <span>{t.mentionSpikeKeyHint}</span>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[10.5px] text-[var(--text-muted)]">
                {mentionSummary?.lastCheckAt
                  ? `${t.mentionSpikeLastCheck}: ${new Date(mentionSummary.lastCheckAt).toLocaleString()} · ${t.mentionSpikeSpikes}: ${mentionSummary.lastSpikeCount ?? 0}`
                  : t.mentionSpikeNeverChecked}
              </div>
              <div className="flex items-center gap-1.5">
                <GlassPill
                  size="xs"
                  disabled={checkingMention || !mentionSummary?.enabled || !mentionSummary?.hasApiKey}
                  onClick={handleCheckMention}
                  className="px-3 py-1"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${checkingMention ? 'animate-spin text-[var(--accent)]' : ''}`} />
                  <span>{checkingMention ? t.mentionSpikeChecking : t.mentionSpikeCheckNow}</span>
                </GlassPill>
                <button
                  type="button"
                  disabled={savingMention}
                  onClick={() => handleSaveMention(false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-all hover:brightness-110 active:scale-95 disabled:opacity-50"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  <Check className="w-3 h-3" />
                  <span>{t.mentionSpikeSave}</span>
                </button>
              </div>
            </div>

            {mentionNote && (
              <div
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-[11px] animate-fade-scale border ${
                  mentionNote.ok
                    ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-500'
                    : 'bg-red-500/10 border-red-500/25 text-red-500'
                }`}
              >
                {mentionNote.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="break-words">{mentionNote.message}</span>
              </div>
            )}
          </>
        )}
      </section>

      {/* Optional third-party news API (off by default; compact single row) */}
      <section className="rounded-[18px] p-4 glass-tile flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <Newspaper className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>{t.newsProviderSection}</span>
            {newsSummary?.hasApiKey && (
              <span className="font-num text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-500">
                {newsSummary.maskedApiKey}
              </span>
            )}
          </div>
          <GlassPill size="xs" active={newsEnabled} onClick={() => setNewsEnabled((v) => !v)}>
            <Power className="w-3 h-3" />
            <span>{t.newsProviderEnable}</span>
          </GlassPill>
        </div>

        <p className="text-[11px] text-[var(--text-muted)] m-0">{t.newsProviderDesc}</p>

        {(newsEnabled || newsSummary?.enabled) && (
          <>
            {newsEnabled && (
              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1">
                    <label className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                      {t.newsProviderSelect}
                    </label>
                    <select
                      value={newsProvider}
                      onChange={(e) => {
                        setNewsProvider(e.target.value as NewsApiProvider);
                        setNewsErrorMsg(null);
                      }}
                      className="w-full px-3 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs text-[var(--text-primary)] focus:border-[var(--accent-border)]"
                    >
                      <option value="finnhub">Finnhub</option>
                      <option value="marketaux">Marketaux</option>
                      <option value="alphavantage">Alpha Vantage</option>
                      <option value="alphai">AlphAI</option>
                      <option value="custom-http">{t.newsProviderCustomHttp}</option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                        {t.newsProviderApiKey}
                      </label>
                      {newsSummary?.hasApiKey && (
                        <button
                          type="button"
                          onClick={() => handleSaveNewsProvider(true)}
                          className="text-[10.5px] text-red-500 hover:underline cursor-pointer"
                        >
                          {t.newsProviderClearKey}
                        </button>
                      )}
                    </div>
                    <div className="relative flex items-center">
                      <input
                        type={showNewsKey ? 'text' : 'password'}
                        value={newsKeyInput}
                        onChange={(e) => setNewsKeyInput(e.target.value)}
                        placeholder={
                          newsSummary?.hasApiKey
                            ? newsSummary.maskedApiKey
                            : t.newsProviderApiKeyPlaceholder
                        }
                        className="w-full pl-3 pr-9 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs font-num text-[var(--text-primary)] focus:border-[var(--accent-border)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewsKey((v) => !v)}
                        className="absolute right-2.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {showNewsKey ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {newsProvider === 'custom-http' && (
                  <div className="flex flex-col gap-1">
                    <label className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                      {t.newsProviderUrlTemplate}
                    </label>
                    <input
                      type="text"
                      value={newsUrlTemplate}
                      onChange={(e) => setNewsUrlTemplate(e.target.value)}
                      placeholder={t.newsProviderUrlPlaceholder}
                      className="w-full px-3 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs font-num text-[var(--text-primary)] focus:border-[var(--accent-border)]"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[10.5px] text-[var(--text-muted)]">
                <Shield className="w-3 h-3 shrink-0" />
                <span>{t.newsProviderKeyHint}</span>
              </div>
              <button
                type="button"
                disabled={savingNews}
                onClick={() => handleSaveNewsProvider(false)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-all hover:brightness-110 active:scale-95 disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                <Check className="w-3 h-3" />
                <span>{t.newsProviderSave}</span>
              </button>
            </div>

            {newsErrorMsg && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-[11px] animate-fade-scale border bg-red-500/10 border-red-500/25 text-red-500">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="break-words">{newsErrorMsg}</span>
              </div>
            )}
          </>
        )}
      </section>

      {/* User Data Storage Location */}
      <section className="rounded-[18px] p-4 glass-tile flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <HardDrive className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>{t.storageLocation}</span>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full glass-tile text-[var(--text-muted)]">
              {storageInfo?.isCustom ? t.customLocation : t.defaultLocation}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <GlassPill size="xs" onClick={() => onOpenStorageFolder?.()}>
              <FolderOpen className="w-3 h-3" />
              <span>{t.openDataFolder}</span>
            </GlassPill>
            <GlassPill size="xs" active onClick={() => onChangeStorageFolder?.()}>
              <FolderInput className="w-3 h-3" />
              <span>{t.changeDataFolder}</span>
            </GlassPill>
            {storageInfo?.isCustom && (
              <GlassPill size="xs" onClick={() => onResetStorageFolder?.()}>
                <RotateCcw className="w-3 h-3" />
                <span>{t.resetDataFolder}</span>
              </GlassPill>
            )}
          </div>
        </div>

        <p className="text-[11px] text-[var(--text-muted)] m-0">{t.storageLocationDesc}</p>

        <div
          className="px-3 py-1.5 rounded-xl glass-tile font-num text-[11px] text-[var(--text-secondary)] truncate select-all"
          title={storageInfo?.currentPath || ''}
        >
          {storageInfo?.currentPath || '—'}
        </div>
      </section>

      {/* Diagnostic Logs Card */}
      <section className="rounded-[18px] p-4 glass-tile flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <FileText className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>{t.diagnosticLogsTitle}</span>
            {diagnosticLogInfo && (
              <span className="font-num text-[10px] px-2 py-0.5 rounded-full glass-tile text-[var(--text-muted)]">
                {diagnosticLogInfo.fileCount} · {(diagnosticLogInfo.totalBytes / 1024).toFixed(1)} KB
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => api.openDiagnosticLogDir?.()}
              className="liquid-pill px-2.5 py-1 text-[11px] gap-1"
            >
              <FolderOpen className="w-3 h-3" />
              <span>{t.openLogFolderBtn}</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                const res = await api.exportDiagnosticLogs?.();
                if (res?.saved) {
                  onToast?.(t.logsExportedToast);
                }
              }}
              className="liquid-pill liquid-pill-active px-2.5 py-1 text-[11px] gap-1"
            >
              <Download className="w-3 h-3" />
              <span>{t.exportLogsBtn}</span>
            </button>
          </div>
        </div>
        <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
          {t.diagnosticLogsDesc}
        </p>
        {diagnosticLogInfo?.logDir && (
          <div
            className="px-3 py-1.5 rounded-xl glass-tile font-num text-[11px] text-[var(--text-secondary)] truncate select-all"
            title={diagnosticLogInfo.logDir}
          >
            {diagnosticLogInfo.logDir}
          </div>
        )}
      </section>

      {/* Clean Native Software Update Card */}
      <section className="rounded-[18px] p-4 glass-tile flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <ArrowUpCircle className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>{t.softwareUpdates}</span>
            <span className="font-num text-[10px] px-2 py-0.5 rounded-full glass-tile text-[var(--text-muted)]">
              v{updateStatus?.currentVersion || '1.4.5'}
            </span>
            {updateStatus?.stage === 'up-to-date' && (
              <span className="text-[10px] font-medium text-emerald-500 animate-fade-scale">
                {t.upToDate}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <GlassPill
              size="xs"
              active={updateStatus?.stage === 'available' || updateStatus?.stage === 'downloaded'}
              onClick={() => {
                if (
                  updateStatus?.stage === 'available' ||
                  updateStatus?.stage === 'downloaded' ||
                  updateStatus?.stage === 'downloading'
                ) {
                  onOpenUpdater?.();
                } else {
                  api.checkForUpdates().then((res) => {
                    if (res.stage === 'available' || res.stage === 'downloaded') {
                      onOpenUpdater?.();
                    }
                  });
                }
              }}
            >
              <RefreshCw
                className={`w-3 h-3 ${
                  updateStatus?.stage === 'checking' ? 'animate-spin text-[var(--accent)]' : ''
                }`}
              />
              <span>
                {updateStatus?.stage === 'available' && updateStatus.latestVersion
                  ? `${t.updateAvailable} v${updateStatus.latestVersion}`
                  : updateStatus?.stage === 'downloaded'
                  ? t.installAndRestart
                  : t.checkForUpdates}
              </span>
            </GlassPill>
          </div>
        </div>

        <ToggleSwitch
          checked={settings.autoCheckUpdates !== false}
          onChange={(v) => onUpdate({ autoCheckUpdates: v })}
          label={t.autoCheckUpdates}
        />

        {updateStatus?.stage === 'unconfigured' && (
          <div className="text-[11px] text-[var(--text-muted)] px-0.5">{t.updateUnconfigured}</div>
        )}
        {updateStatus?.stage === 'error' && updateStatus.error && (
          <div className="text-[11px] text-red-500 px-0.5 animate-fade-scale">
            {updateStatus.error}
          </div>
        )}
      </section>

      {/* Shortcuts & Replay Welcome Guide */}
      <section className="pt-3 border-t border-glass-divider flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 font-medium">
            <Keyboard className="w-3.5 h-3.5" />
            <span>{t.keyboardShortcuts}</span>
          </div>
          {onReplayOnboarding && (
            <GlassPill size="xs" onClick={onReplayOnboarding}>
              <Compass className="w-3 h-3 text-[var(--accent)]" />
              <span>{t.replayGuide}</span>
            </GlassPill>
          )}
        </div>
        <div className="flex items-center gap-3 font-num flex-wrap">
          <span>
            {api?.platform === 'darwin' ? '⌘K' : 'Ctrl+K'} {t.shortcutSearch}
          </span>
          <span>{api?.platform === 'darwin' ? '⌘B' : 'Ctrl+B'}</span>
          <span>
            {api?.platform === 'darwin' ? '⌘D' : 'Ctrl+D'} {t.shortcutFavorite}
          </span>
          <span>{api?.platform === 'darwin' ? '⌥⇧S' : 'Alt+Shift+S'}</span>
          <span>{api?.platform === 'darwin' ? '⌥⇧M' : 'Alt+Shift+M'}</span>
        </div>
      </section>
    </AnimatedModal>
  );
};

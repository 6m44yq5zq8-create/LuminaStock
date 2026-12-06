import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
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
  Palette,
  PlugZap,
  Power,
  RefreshCw,
  RotateCcw,
  Shield,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  CustomApiAuthMode,
  CustomStockApiConfigSummary,
  CustomStockApiProvider,
  CustomStockApiTestResult,
  DataSourceHealthEntry,
  DataSourceMode,
  HistoryCacheStats,
  LanguageCode,
  PortfolioCurrency,
  ResolvedAppearance,
  StorageLocationInfo,
  DiagnosticLogInfo,
  UpdateStatus,
} from '../../shared/types';
import { LANGUAGES } from '../i18n/translations';
import type { FullTranslationDict } from '../i18n/extra';
import { api } from '../services/api';
import { AnimatedModal, GlassPill } from './LiquidGlass';
import { ThemeStudio } from './ThemeStudio';

const REFRESH_OPTIONS = [0, 15, 30, 60];
const BASE_CURRENCIES: PortfolioCurrency[] = ['USD', 'CNY', 'EUR', 'JPY', 'HKD', 'GBP'];
const DAILY_CACHE_HOURS = [6, 24, 72, 168, 720];
const INTRADAY_CACHE_MINS = [0, 2, 5, 15];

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
  const [apiSummary, setApiSummary] = useState<CustomStockApiConfigSummary | null>(null);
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

  const refreshTelemetry = () => {
    api
      .getCustomApiConfig?.()
      .then((sum) => {
        if (sum) applySummaryToForm(sum);
      })
      .catch(() => {});
    api
      .getDataSourceHealth?.()
      .then((entries) => {
        if (Array.isArray(entries)) setSourceHealth(entries);
      })
      .catch(() => {});
  };

  const applySummaryToForm = (sum: CustomStockApiConfigSummary) => {
    setApiSummary(sum);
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

  useEffect(() => {
    if (!open) return;
    setTestResult(null);
    setApiKeyInput('');
    refreshTelemetry();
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

  const buildApiInput = (clearKey = false) => ({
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

  const handleSaveCustomApi = async () => {
    if (!api.saveCustomApiConfig) return;
    setSavingApi(true);
    try {
      const saved = await api.saveCustomApiConfig(buildApiInput(false));
      applySummaryToForm(saved);
      setApiKeyInput('');
      if (settings.dataSource === 'yahoo' || settings.dataSource === 'eastmoney') {
        onUpdate({ dataSource: 'auto' });
      }
      refreshTelemetry();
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
    if (!api.saveCustomApiConfig) return;
    setSavingApi(true);
    try {
      const saved = await api.saveCustomApiConfig(buildApiInput(true));
      applySummaryToForm(saved);
      setApiKeyInput('');
      setTestResult(null);
      refreshTelemetry();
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
      refreshTelemetry();
    } catch (err: any) {
      setTestResult({
        ok: false,
        provider,
        symbol: 'AAPL',
        latencyMs: 0,
        message: err?.message || 'Test failed',
      });
      refreshTelemetry();
    } finally {
      setTestingApi(false);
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

            {settings.dataSource === 'auto' && sourceHealth.length > 0 && (
              <div className="rounded-xl px-2.5 py-2 glass-tile flex flex-col gap-1.5 animate-fade-scale">
                <div className="flex items-center gap-1.5 text-[10px] font-medium text-[var(--text-muted)]">
                  <Activity className="w-3 h-3 text-[var(--accent)]" />
                  <span>{t.autoRouteHealthTitle}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {sourceHealth.map((entry) => (
                    <span
                      key={entry.provider}
                      title={entry.lastError || (entry.healthy ? t.sourceHealthy : t.sourceCooldown)}
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] glass-tile text-[var(--text-secondary)]"
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          entry.healthy ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}
                      />
                      <span className="uppercase font-medium">{entry.provider}</span>
                      {entry.inCooldown ? (
                        <span className="font-num text-amber-500">{entry.cooldownRemainingSec}s</span>
                      ) : entry.emaLatencyMs !== undefined ? (
                        <span className="font-num text-[var(--text-muted)]">{entry.emaLatencyMs}ms</span>
                      ) : null}
                    </span>
                  ))}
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
            {settings.dataSource === 'custom' && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)] animate-fade-scale">
                {t.customApiUseNow}
              </span>
            )}
            {settings.dataSource === 'auto' &&
              (apiSummary?.hasApiKey ||
                (provider === 'custom-http' &&
                  Boolean(chartUrlTemplate.trim() || quoteUrlTemplate.trim()))) && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)] animate-fade-scale">
                  {t.customApiAutoJoined}
                </span>
              )}
            {apiSummary?.provider === provider &&
              apiSummary?.historyCapability &&
              apiSummary.historyCapability !== 'unknown' && (
                <span
                  title={
                    apiSummary.historyCapability === 'quote-only'
                      ? t.hybridHistoryHint
                      : undefined
                  }
                  className={`text-[10px] font-medium px-2 py-0.5 rounded-full animate-fade-scale ${
                    apiSummary.historyCapability === 'quote-only'
                      ? 'bg-sky-500/12 text-sky-500'
                      : 'bg-emerald-500/12 text-emerald-500'
                  }`}
                >
                  {apiSummary.historyCapability === 'quote-only'
                    ? t.customApiCapQuoteOnly
                    : t.customApiCapFull}
                </span>
              )}
          </div>
          {settings.dataSource !== 'custom' &&
            (apiSummary?.hasApiKey ||
              (provider === 'custom-http' &&
                Boolean(chartUrlTemplate.trim() || quoteUrlTemplate.trim()))) && (
              <GlassPill
                size="xs"
                onClick={() => onUpdate({ dataSource: 'custom' })}
                className="text-[10.5px]"
              >
                <Check className="w-3 h-3 text-[var(--accent)]" />
                <span>{t.providerCustom}</span>
              </GlassPill>
            )}
        </div>

        <p className="text-[11px] text-[var(--text-muted)] m-0">{t.customApiDesc}</p>

        {/* Adapter Selector */}
        <div className="flex flex-col gap-1.5">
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

        {/* API Key Input (Encrypted via safeStorage) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                {t.customApiKeyLabel}
              </label>
              {apiSummary?.hasApiKey && (
                <div className="flex items-center gap-1.5">
                  <span className="font-num text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/12 text-emerald-500">
                    {t.customApiKeySavedHint} {apiSummary.maskedApiKey}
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
                  apiSummary?.hasApiKey ? apiSummary.maskedApiKey : t.customApiKeyPlaceholder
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
              v{updateStatus?.currentVersion || '1.2.3'}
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

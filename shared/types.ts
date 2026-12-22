export type MarketCode =
  | 'US'
  | 'UK'
  | 'EU'
  | 'JP'
  | 'KR'
  | 'TW'
  | 'HK'
  | 'SH'
  | 'SZ'
  | 'BJ'
  | 'GLOBAL';

export type DataSourceMode = 'auto' | 'eastmoney' | 'yahoo' | 'custom';

export type CustomStockApiProvider =
  | 'twelvedata'
  | 'finnhub'
  | 'alphavantage'
  | 'polygon'
  | 'custom-http';

export type CustomApiAuthMode = 'query' | 'bearer' | 'header' | 'none';

export type CustomApiHistoryCapability = 'unknown' | 'full' | 'quote-only';

export type MarketDataProviderId =
  | 'eastmoney'
  | 'tencent'
  | 'yahoo'
  | 'binance'
  | 'okx'
  | CustomStockApiProvider;

export type LanguageCode =
  | 'en'
  | 'zh-CN'
  | 'zh-TW'
  | 'ja'
  | 'ko'
  | 'de'
  | 'fr'
  | 'es'
  | 'pt'
  | 'ru';

export type ColorScheme = 'cn' | 'us';

export type AppearanceMode = 'system' | 'light' | 'dark';
export type ResolvedAppearance = 'light' | 'dark';

export type PortfolioCurrency = 'USD' | 'CNY' | 'EUR' | 'JPY' | 'HKD' | 'GBP';

export type GlassTheme =
  | 'minimal-slate'
  | 'system-graphite'
  | 'system-nordic'
  | 'system-paper'
  | 'system-sage'
  | 'system-midnight'
  | 'vivid-prism'
  | 'vivid-aurora'
  | 'vivid-glacier'
  | 'vivid-champagne';

export type GlassMaterial = 'clear' | 'balanced' | 'frosted';

export type AccentPreset = 'auto' | 'blue' | 'emerald' | 'amber' | 'violet' | 'rose' | 'slate';

export type ChartStyle =
  | 'candlestick'
  | 'hollow-candlestick'
  | 'heikin-ashi'
  | 'bar'
  | 'hlc-ribbon'
  | 'line'
  | 'curved-line'
  | 'area'
  | 'baseline'
  | 'step-line'
  | 'histogram';

export type ChartPeriod = '1D' | '5D' | '15m' | '1H' | 'DAY' | 'WEEK' | 'MONTH';

export type ChartViewportPreset = '3M' | '1Y' | 'ALL';

export type IntradayDepth = 'standard' | 'extended' | 'max';

export type Timeframe =
  | ChartPeriod
  | '1M'
  | '3M'
  | '6M'
  | 'YTD'
  | '1Y'
  | '5Y'
  | 'MAX';

export type OverlayIndicator = 'MA' | 'EMA' | 'BOLL' | 'VWAP';

export type SubIndicator = 'VOL' | 'MACD' | 'RSI' | 'KDJ';

export interface StockIdentifier {
  id: string;
  symbol: string;
  yahooSymbol: string;
  eastmoneySecid?: string;
  name: string;
  i18nKey?: string;
  market: MarketCode;
  exchange: string;
  currency?: string;
  assetType?: string;
}

export interface StockQuote extends StockIdentifier {
  price: number;
  prevClose: number;
  open: number;
  high: number;
  low: number;
  change: number;
  changePercent: number;
  volume: number;
  amount?: number;
  marketCap?: number;
  peRatio?: number;
  pbRatio?: number;
  turnoverRate?: number;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
  timestamp: number;
  provider: MarketDataProviderId;
  providerLabel?: string;
  sparkline?: number[];
  fromCache?: boolean;
}

export interface CandlePoint {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  avg?: number;
}

export type PriceAdjustmentType = 'qfq' | 'adjusted' | 'raw';

export interface StockChartResponse {
  stock: StockIdentifier;
  quote: StockQuote;
  timeframe: Timeframe;
  candles: CandlePoint[];
  provider: MarketDataProviderId;
  historyProvider?: MarketDataProviderId;
  customProfileId?: string;
  hybridMerged?: boolean;
  isIntraday: boolean;
  adjustment?: PriceAdjustmentType;
  fromCache?: boolean;
  cachedAt?: number;
  cacheStale?: boolean;
}

export interface StockNewsRelatedItem {
  title: string;
  source: string;
  url: string;
  publishedAt: number;
}

export interface StockNewsItem {
  id: string;
  title: string;
  publisher: string;
  link: string;
  publishedAt: number;
  summary?: string;
  relatedCount?: number;
  relatedSources?: string[];
  relatedItems?: StockNewsRelatedItem[];
}

export interface WatchlistGroup {
  id: string;
  name: string;
  createdAt: number;
}

export interface FavoriteStock extends StockIdentifier {
  addedAt: number;
  pinned?: boolean;
  note?: string;
  groupIds?: string[];
}

export type PriceAlertCondition = 'above' | 'below' | 'changePctUp' | 'changePctDown';
export type PriceAlertRepeatMode = 'once' | 'daily';

export interface PriceAlert {
  id: string;
  stockId: string;
  symbol: string;
  name: string;
  currency?: string;
  stockSnapshot?: StockIdentifier;
  condition: PriceAlertCondition;
  targetPrice: number;
  targetChangePct?: number;
  repeatMode?: PriceAlertRepeatMode;
  lastTriggeredDate?: string;
  enabled: boolean;
  triggered: boolean;
  triggeredAt?: number;
  createdAt: number;
}

export interface StockPosition {
  stockId: string;
  shares: number;
  avgCost: number;
  updatedAt: number;
  accountId?: string;
  accountName?: string;
  source?: 'manual' | 'alpaca' | 'ibkr-flex' | 'local-bridge' | 'csv';
  stockSnapshot?: StockIdentifier;
}

export type BrokerProvider = 'alpaca' | 'ibkr-flex' | 'local-bridge';

export interface BrokerConnectionSummary {
  id: string;
  provider: BrokerProvider;
  accountName: string;
  paper?: boolean;
  maskedCredential: string;
  queryId?: string;
  bridgeUrl?: string;
  lastSyncedAt?: number;
  lastSyncCount?: number;
  lastError?: string;
  createdAt: number;
}

export interface BrokerConnectionInput {
  id?: string;
  provider: BrokerProvider;
  accountName: string;
  apiKey?: string;
  apiSecret?: string;
  paper?: boolean;
  flexToken?: string;
  queryId?: string;
  bridgeUrl?: string;
  bridgeToken?: string;
}

export interface BrokerSyncResult {
  ok: boolean;
  connection: BrokerConnectionSummary;
  importedCount: number;
  positions: StockPosition[];
  stocks: StockIdentifier[];
  error?: string;
}

export interface JournalEntry {
  id: string;
  stockId: string;
  symbol: string;
  action: 'buy' | 'sell' | 'note';
  price?: number;
  shares?: number;
  note: string;
  createdAt: number;
}

export interface CustomPriceLine {
  id: string;
  stockId: string;
  type?: 'horizontal';
  price: number;
  label?: string;
  color: string;
  createdAt: number;
}

export interface TrendlinePoint {
  time: number;
  price: number;
}

export interface TrendlineDrawing {
  id: string;
  stockId: string;
  type: 'trendline';
  start: TrendlinePoint;
  end: TrendlinePoint;
  color: string;
  label?: string;
  createdAt: number;
}

export type ChartDrawing = CustomPriceLine | TrendlineDrawing;

export interface WindowBoundsState {
  x?: number;
  y?: number;
  width: number;
  height: number;
  isMaximized?: boolean;
}

export type WorkspaceViewMode = 'chart' | 'split-2' | 'split-4' | 'grid' | 'heatmap' | 'portfolio';

export interface SplitPaneConfig {
  stock: StockIdentifier;
  timeframe: Timeframe;
  style: ChartStyle;
}

export interface CompareSeriesData {
  stock: StockIdentifier;
  color: string;
  candles: CandlePoint[];
  periodChangePct: number;
}

export interface AppSettings {
  language: LanguageCode;
  appearance: AppearanceMode;
  theme: GlassTheme;
  glassMaterial?: GlassMaterial;
  accentPreset?: AccentPreset;
  colorScheme: ColorScheme;
  dataSource: DataSourceMode;
  refreshIntervalSec: number;
  defaultChartStyle: ChartStyle;
  defaultTimeframe: Timeframe;
  // Companion desktop & portfolio features
  closeToTray: boolean;
  launchAtLogin: boolean;
  startMinimized: boolean;
  globalHotkeyEnabled: boolean;
  baseCurrency: PortfolioCurrency;
  privacyMode: boolean;
  autoCheckUpdates?: boolean;
  githubUpdateRepo?: string;
  onboardingCompleted?: boolean;
  // v1.2 Local historical K-line cache (saves custom & built-in API quota)
  historyCacheEnabled?: boolean;
  historyCacheTtlHours?: number;
  historyCacheIntradayMin?: number;
  historyCacheMaxMb?: number;
  intradayDepth?: IntradayDepth;
  // v1.2.3 Resizable left-sidebar / chart ratio (0..1 of workspace width)
  sidebarRatio?: number;
  splitPanes?: SplitPaneConfig[];
}

export const MAX_CUSTOM_API_PROFILES = 3;

export interface CustomStockApiConfigSummary {
  id: string;
  name: string;
  enabled: boolean;
  provider: CustomStockApiProvider;
  baseUrl?: string;
  quoteUrlTemplate?: string;
  chartUrlTemplate?: string;
  searchUrlTemplate?: string;
  authMode: CustomApiAuthMode;
  authHeaderName?: string;
  authQueryParam?: string;
  fallbackToBuiltin: boolean;
  hasApiKey: boolean;
  maskedApiKey: string;
  historyCapability?: CustomApiHistoryCapability;
  lastTestedAt?: number;
  lastTestOk?: boolean;
  lastTestMessage?: string;
}

export interface CustomStockApiConfigInput {
  id?: string;
  name?: string;
  enabled?: boolean;
  provider: CustomStockApiProvider;
  apiKey?: string;
  clearApiKey?: boolean;
  baseUrl?: string;
  quoteUrlTemplate?: string;
  chartUrlTemplate?: string;
  searchUrlTemplate?: string;
  authMode?: CustomApiAuthMode;
  authHeaderName?: string;
  authQueryParam?: string;
  fallbackToBuiltin?: boolean;
}

export interface CustomStockApiCollection {
  activeProfileId: string | null;
  profiles: CustomStockApiConfigSummary[];
  maxProfiles: number;
}

export interface CustomStockApiTestResult {
  ok: boolean;
  provider: CustomStockApiProvider;
  symbol: string;
  price?: number;
  candleCount?: number;
  latencyMs: number;
  historyCapability?: CustomApiHistoryCapability;
  message: string;
}

export interface DataSourceHealthEntry {
  id?: string;
  label?: string;
  provider: MarketDataProviderId;
  healthy: boolean;
  inCooldown: boolean;
  cooldownRemainingSec: number;
  emaLatencyMs?: number;
  consecutiveFailures: number;
  capability?: CustomApiHistoryCapability;
  lastError?: string;
}

export interface HistoryCacheStats {
  enabled: boolean;
  entryCount: number;
  totalBytes: number;
  savedRequests: number;
  oldestEntryAt?: number;
  newestEntryAt?: number;
  cacheDir: string;
}

export interface StorageLocationInfo {
  currentPath: string;
  defaultPath: string;
  isCustom: boolean;
}

export interface DiagnosticLogInfo {
  logDir: string;
  activeLogPath: string;
  totalBytes: number;
  fileCount: number;
}

export type UpdateStage =
  | 'idle'
  | 'checking'
  | 'available'
  | 'up-to-date'
  | 'downloading'
  | 'downloaded'
  | 'error'
  | 'unconfigured';

export interface UpdateStatus {
  stage: UpdateStage;
  currentVersion: string;
  latestVersion?: string;
  tagName?: string;
  releaseName?: string;
  releaseNotes?: string;
  releaseUrl?: string;
  publishedAt?: string;
  assetName?: string;
  assetSize?: number;
  downloadUrl?: string;
  expectedSha512?: string;
  downloadedSha512?: string;
  sha512Verified?: boolean;
  downloadedFilePath?: string;
  progressPercent?: number;
  transferredBytes?: number;
  totalBytes?: number;
  bytesPerSecond?: number;
  repo?: string;
  checkedAt?: number;
  error?: string;
}

export interface BackupPayload {
  version: number;
  exportedAt: number;
  favorites: FavoriteStock[];
  groups: WatchlistGroup[];
  positions: Record<string, StockPosition>;
  alerts: PriceAlert[];
  journal?: JournalEntry[];
  settings?: Partial<AppSettings>;
}

export type AiProviderPreset = 'ollama' | 'openai' | 'deepseek' | 'openrouter' | 'custom';

export interface AiCopilotConfigSummary {
  enabled: boolean;
  preset: AiProviderPreset;
  baseUrl: string;
  model: string;
  hasApiKey: boolean;
  maskedApiKey: string;
  temperature?: number;
}

export interface AiCopilotConfigInput {
  enabled: boolean;
  preset: AiProviderPreset;
  baseUrl: string;
  model: string;
  apiKey?: string;
  clearApiKey?: boolean;
  temperature?: number;
}

export interface AiTestResult {
  ok: boolean;
  latencyMs: number;
  model: string;
  availableModels?: string[];
  modelFound?: boolean;
  message: string;
}

export interface MentionSpikeConfigSummary {
  enabled: boolean;
  hasApiKey: boolean;
  maskedApiKey: string;
  lastCheckAt?: number;
  lastSpikeCount?: number;
}

export interface MentionSpikeConfigInput {
  enabled: boolean;
  apiKey?: string;
  clearApiKey?: boolean;
}

export interface MentionSpikeHit {
  stockId: string;
  symbol: string;
  day: string;
  mentions: number;
  average: number;
}

export type MentionSpikeCheckStatus =
  | 'ok'
  | 'disabled'
  | 'no-key'
  | 'already-checked'
  | 'no-tickers'
  | 'invalid-key'
  | 'quota'
  | 'error';

export interface MentionSpikeCheckResult {
  status: MentionSpikeCheckStatus;
  trigger: 'auto' | 'manual';
  checkedAt: number;
  tickers: number;
  spikes: MentionSpikeHit[];
}

export type NewsApiProvider =
  | 'finnhub'
  | 'marketaux'
  | 'alphavantage'
  | 'alphai'
  | 'custom-http';

export interface NewsProviderConfigSummary {
  enabled: boolean;
  provider: NewsApiProvider;
  hasApiKey: boolean;
  maskedApiKey: string;
  customUrlTemplate?: string;
}

export interface NewsProviderConfigInput {
  enabled: boolean;
  provider: NewsApiProvider;
  apiKey?: string;
  clearApiKey?: boolean;
  customUrlTemplate?: string;
}

export type NewsFetchErrorCode =
  | 'rate-limited'
  | 'auth'
  | 'timeout'
  | 'network'
  | 'invalid-config';

export interface StockNewsFetchResult {
  items: StockNewsItem[];
  source: 'builtin' | NewsApiProvider;
  errorCode?: NewsFetchErrorCode;
  errorMessage?: string;
  preservePrevious?: boolean;
}

export interface AiFormulaGenResult {
  overlayFormula: string;
  entryFormula: string;
  exitFormula: string;
  explanation: string;
  model: string;
}

export interface AiStockDiagnosisInput {
  symbol: string;
  name: string;
  market: MarketCode;
  currency: string;
  timeframe: Timeframe;
  price: number;
  changePercent: number;
  overallScore: number;
  overallBias: string;
  indicators: Array<{ name: string; value: string; bias: string }>;
  volatilityPct: number | null;
  maxDrawdownPct: number | null;
  sharpeEstimate: number | null;
  betaEstimate: number | null;
  atrPercent: number | null;
  peRatio?: number;
  pbRatio?: number;
  marketCap?: number;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
}

export interface AiPortfolioDiagnosisInput {
  baseCurrency: PortfolioCurrency;
  holdingsCount: number;
  totalPnlPct: number;
  portfolioReturnPct: number | null;
  benchmarkLabel: string;
  benchmarkReturnPct: number | null;
  alphaPct: number | null;
  annualizedVolPct: number | null;
  maxDrawdownPct: number;
  hhiIndex: number;
  concentrationRating: string;
  top3WeightPct: number;
  holdings: Array<{
    symbol: string;
    market: MarketCode;
    currency: string;
    weightPct: number;
    pnlPct: number;
  }>;
  marketWeights: Array<{ market: string; weightPct: number }>;
  currencyWeights: Array<{ currency: string; weightPct: number }>;
  topCorrelations: Array<{ pair: string; corr: number }>;
}

export interface AiDiagnosisResult {
  content: string;
  model: string;
  generatedAt: number;
}

export interface CachedCandlesBatchItem {
  stockId: string;
  timeframe: Timeframe;
  provider: MarketDataProviderId;
  adjustment?: PriceAdjustmentType;
  cachedAt: number;
  candles: CandlePoint[];
}

export interface ElectronStockAPI {
  platform: NodeJS.Platform | string;
  searchStocks: (query: string, source?: DataSourceMode) => Promise<StockIdentifier[]>;
  getQuote: (stock: StockIdentifier, source?: DataSourceMode) => Promise<StockQuote>;
  getBatchQuotes: (stocks: StockIdentifier[], source?: DataSourceMode) => Promise<Record<string, StockQuote>>;
  getChartData: (
    stock: StockIdentifier,
    timeframe: Timeframe,
    source?: DataSourceMode,
    forceRefresh?: boolean
  ) => Promise<StockChartResponse>;
  getStockNews: (stock: StockIdentifier, lang: LanguageCode) => Promise<StockNewsItem[]>;
  getFxRatesToUSD: () => Promise<Record<string, number>>;
  getPopularStocks: () => Promise<StockIdentifier[]>;
  getMarketIndices: (source?: DataSourceMode) => Promise<StockQuote[]>;

  getFavorites: () => Promise<FavoriteStock[]>;
  saveFavorites: (favorites: FavoriteStock[]) => Promise<void>;
  getGroups: () => Promise<WatchlistGroup[]>;
  saveGroups: (groups: WatchlistGroup[]) => Promise<void>;
  getAlerts: () => Promise<PriceAlert[]>;
  saveAlerts: (alerts: PriceAlert[]) => Promise<void>;
  getPositions: () => Promise<Record<string, StockPosition>>;
  savePositions: (positions: Record<string, StockPosition>) => Promise<void>;
  getDrawings: () => Promise<Record<string, ChartDrawing[]>>;
  saveDrawings: (drawings: Record<string, ChartDrawing[]>) => Promise<void>;
  getJournal: () => Promise<JournalEntry[]>;
  saveJournal: (entries: JournalEntry[]) => Promise<void>;
  getRecentStocks: () => Promise<StockIdentifier[]>;
  saveRecentStocks: (stocks: StockIdentifier[]) => Promise<void>;

  // Read-only broker sync & statement import
  listBrokerConnections: () => Promise<BrokerConnectionSummary[]>;
  saveBrokerConnection: (input: BrokerConnectionInput) => Promise<BrokerConnectionSummary>;
  deleteBrokerConnection: (id: string) => Promise<void>;
  syncBrokerConnection: (id: string) => Promise<BrokerSyncResult>;
  importStatementFile: () => Promise<{ loaded: boolean; filename?: string; content?: string }>;

  // Relocatable user data storage directory
  getStorageLocation: () => Promise<StorageLocationInfo>;
  openStorageFolder: () => Promise<boolean>;
  changeStorageLocation: () => Promise<{
    changed: boolean;
    info: StorageLocationInfo;
    error?: string;
  }>;
  resetStorageLocation: () => Promise<StorageLocationInfo>;

  // Custom Stock Market Data API & Local Historical Cache (v1.2 / v1.3 multi-profile)
  getCustomApiConfig: () => Promise<CustomStockApiConfigSummary>;
  saveCustomApiConfig: (input: CustomStockApiConfigInput) => Promise<CustomStockApiConfigSummary>;
  listCustomApiProfiles: () => Promise<CustomStockApiCollection>;
  saveCustomApiProfile: (input: CustomStockApiConfigInput) => Promise<CustomStockApiCollection>;
  deleteCustomApiProfile: (id: string) => Promise<CustomStockApiCollection>;
  setActiveCustomApiProfile: (id: string) => Promise<CustomStockApiCollection>;
  reorderCustomApiProfiles: (orderedIds: string[]) => Promise<CustomStockApiCollection>;
  testCustomApiConfig: (
    input: CustomStockApiConfigInput,
    symbol?: string
  ) => Promise<CustomStockApiTestResult>;
  getHistoryCacheStats: () => Promise<HistoryCacheStats>;
  clearHistoryCache: () => Promise<HistoryCacheStats>;
  readCachedCandlesBatch: (
    stockIds: string[],
    preferredTimeframe: Timeframe
  ) => Promise<Record<string, CachedCandlesBatchItem>>;
  getDataSourceHealth: () => Promise<DataSourceHealthEntry[]>;
  getDiagnosticLogInfo: () => Promise<DiagnosticLogInfo>;
  openDiagnosticLogDir: () => Promise<boolean>;
  exportDiagnosticLogs: () => Promise<{ saved: boolean; filePath?: string }>;

  // BYOK / Local Ollama AI Copilot (v1.4)
  getAiConfig: () => Promise<AiCopilotConfigSummary>;
  saveAiConfig: (input: AiCopilotConfigInput) => Promise<AiCopilotConfigSummary>;
  testAiConfig: (input: AiCopilotConfigInput) => Promise<AiTestResult>;
  aiGenerateFormula: (prompt: string, language: LanguageCode) => Promise<AiFormulaGenResult>;
  aiDiagnoseStock: (
    snapshot: AiStockDiagnosisInput,
    language: LanguageCode
  ) => Promise<AiDiagnosisResult>;
  aiDiagnosePortfolio: (
    snapshot: AiPortfolioDiagnosisInput,
    language: LanguageCode
  ) => Promise<AiDiagnosisResult>;

  // Optional daily mention-spike alert (disabled by default)
  getMentionSpikeConfig: () => Promise<MentionSpikeConfigSummary>;
  saveMentionSpikeConfig: (input: MentionSpikeConfigInput) => Promise<MentionSpikeConfigSummary>;
  checkMentionSpikeNow: () => Promise<MentionSpikeCheckResult>;

  // Built-in deduped news fetch + optional third-party news API (disabled by default)
  fetchStockNews: (
    stock: StockIdentifier,
    lang: LanguageCode,
    manualRefresh?: boolean
  ) => Promise<StockNewsFetchResult>;
  getNewsProviderConfig: () => Promise<NewsProviderConfigSummary>;
  saveNewsProviderConfig: (
    input: NewsProviderConfigInput
  ) => Promise<NewsProviderConfigSummary>;

  getSettings: () => Promise<AppSettings>;
  saveSettings: (settings: AppSettings) => Promise<void>;
  getSystemAppearance: () => Promise<ResolvedAppearance>;
  onSystemAppearanceChange: (callback: (mode: ResolvedAppearance) => void) => () => void;

  // Live background sync events (between main process monitor, main window, and mini-widget)
  onBackgroundQuotes: (callback: (quotes: Record<string, StockQuote>) => void) => () => void;
  onFavoritesUpdated: (callback: (favorites: FavoriteStock[]) => void) => () => void;
  onAlertsUpdated: (callback: (alerts: PriceAlert[]) => void) => () => void;
  onSettingsUpdated: (callback: (settings: AppSettings) => void) => () => void;
  onSelectStockFromSystem: (callback: (stock: StockIdentifier) => void) => () => void;

  // Mini floating desktop widget controls
  toggleMiniWidget: () => Promise<boolean>;
  isMiniWidgetOpen: () => Promise<boolean>;
  resizeMiniWidget: (width: number, height: number) => Promise<void>;
  setMiniWidgetOpacity: (opacity: number) => Promise<void>;
  openStockInMain: (stock: StockIdentifier) => Promise<void>;

  notifyDesktop: (title: string, body: string) => Promise<void>;
  openExternalUrl: (url: string) => Promise<void>;
  exportCsvFile: (csvContent: string, defaultName: string) => Promise<{ saved: boolean; filePath?: string }>;
  exportMarkdownFile: (
    defaultName: string,
    content: string
  ) => Promise<{ ok: boolean; filePath?: string; canceled?: boolean }>;
  exportBackupJson: (jsonContent: string) => Promise<{ saved: boolean; filePath?: string }>;
  importBackupJson: () => Promise<{ loaded: boolean; content?: string }>;

  // GitHub Releases Auto-Updater
  getUpdateStatus: () => Promise<UpdateStatus>;
  checkForUpdates: (repoOverride?: string) => Promise<UpdateStatus>;
  downloadUpdate: () => Promise<UpdateStatus>;
  cancelUpdateDownload: () => Promise<void>;
  installUpdateAndRestart: () => Promise<boolean>;
  onUpdateStatus: (callback: (status: UpdateStatus) => void) => () => void;

  windowMinimize: () => Promise<void>;
  windowMaximizeToggle: () => Promise<boolean>;
  windowClose: () => Promise<void>;
  windowQuitApp: () => Promise<void>;
  windowIsMaximized: () => Promise<boolean>;
  windowSetAlwaysOnTop: (flag: boolean) => Promise<boolean>;
  onWindowStateChange: (callback: (isMaximized: boolean) => void) => () => void;
  saveChartImage: (dataUrl: string, defaultName: string) => Promise<{ saved: boolean; filePath?: string }>;
}

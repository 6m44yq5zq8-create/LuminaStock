import { contextBridge, ipcRenderer } from 'electron';
import type {
  AiCopilotConfigInput,
  AiPortfolioDiagnosisInput,
  AiStockDiagnosisInput,
  AppSettings,
  BrokerConnectionInput,
  ChartDrawing,
  CustomStockApiConfigInput,
  DataSourceMode,
  ElectronStockAPI,
  FavoriteStock,
  JournalEntry,
  LanguageCode,
  MentionSpikeConfigInput,
  NewsProviderConfigInput,
  PriceAlert,
  ResolvedAppearance,
  StockIdentifier,
  StockPosition,
  StockQuote,
  Timeframe,
  UpdateStatus,
  WatchlistGroup,
} from '../shared/types';

const stockAPI: ElectronStockAPI = {
  platform: process.platform,
  searchStocks: (query: string, source?: DataSourceMode) =>
    ipcRenderer.invoke('stock:search', query, source),
  getQuote: (stock: StockIdentifier, source?: DataSourceMode) =>
    ipcRenderer.invoke('stock:quote', stock, source),
  getBatchQuotes: (stocks: StockIdentifier[], source?: DataSourceMode) =>
    ipcRenderer.invoke('stock:batchQuotes', stocks, source),
  getChartData: (
    stock: StockIdentifier,
    timeframe: Timeframe,
    source?: DataSourceMode,
    forceRefresh?: boolean
  ) => ipcRenderer.invoke('stock:chart', stock, timeframe, source, forceRefresh),
  getStockNews: (stock: StockIdentifier, lang: LanguageCode) =>
    ipcRenderer.invoke('stock:news', stock, lang),
  getFxRatesToUSD: () => ipcRenderer.invoke('stock:fxRates'),
  getPopularStocks: () => ipcRenderer.invoke('stock:popular'),
  getMarketIndices: (source?: DataSourceMode) => ipcRenderer.invoke('stock:indices', source),

  getFavorites: () => ipcRenderer.invoke('store:getFavorites'),
  saveFavorites: (favorites: FavoriteStock[]) => ipcRenderer.invoke('store:saveFavorites', favorites),
  getGroups: () => ipcRenderer.invoke('store:getGroups'),
  saveGroups: (groups: WatchlistGroup[]) => ipcRenderer.invoke('store:saveGroups', groups),
  getAlerts: () => ipcRenderer.invoke('store:getAlerts'),
  saveAlerts: (alerts: PriceAlert[]) => ipcRenderer.invoke('store:saveAlerts', alerts),
  getPositions: () => ipcRenderer.invoke('store:getPositions'),
  savePositions: (positions: Record<string, StockPosition>) =>
    ipcRenderer.invoke('store:savePositions', positions),
  getDrawings: () => ipcRenderer.invoke('store:getDrawings'),
  saveDrawings: (drawings: Record<string, ChartDrawing[]>) =>
    ipcRenderer.invoke('store:saveDrawings', drawings),
  getJournal: () => ipcRenderer.invoke('store:getJournal'),
  saveJournal: (entries: JournalEntry[]) => ipcRenderer.invoke('store:saveJournal', entries),
  getRecentStocks: () => ipcRenderer.invoke('store:getRecent'),
  saveRecentStocks: (stocks: StockIdentifier[]) => ipcRenderer.invoke('store:saveRecent', stocks),

  listBrokerConnections: () => ipcRenderer.invoke('broker:listConnections'),
  saveBrokerConnection: (input: BrokerConnectionInput) =>
    ipcRenderer.invoke('broker:saveConnection', input),
  deleteBrokerConnection: (id: string) => ipcRenderer.invoke('broker:deleteConnection', id),
  syncBrokerConnection: (id: string) => ipcRenderer.invoke('broker:syncConnection', id),
  importStatementFile: () => ipcRenderer.invoke('file:importStatement'),

  getStorageLocation: () => ipcRenderer.invoke('storage:getInfo'),
  openStorageFolder: () => ipcRenderer.invoke('storage:openDir'),
  changeStorageLocation: () => ipcRenderer.invoke('storage:changeDir'),
  resetStorageLocation: () => ipcRenderer.invoke('storage:resetDir'),

  getCustomApiConfig: () => ipcRenderer.invoke('customApi:getConfig'),
  saveCustomApiConfig: (input: CustomStockApiConfigInput) =>
    ipcRenderer.invoke('customApi:saveConfig', input),
  listCustomApiProfiles: () => ipcRenderer.invoke('customApi:listProfiles'),
  saveCustomApiProfile: (input: CustomStockApiConfigInput) =>
    ipcRenderer.invoke('customApi:saveProfile', input),
  deleteCustomApiProfile: (id: string) => ipcRenderer.invoke('customApi:deleteProfile', id),
  setActiveCustomApiProfile: (id: string) =>
    ipcRenderer.invoke('customApi:setActiveProfile', id),
  reorderCustomApiProfiles: (orderedIds: string[]) =>
    ipcRenderer.invoke('customApi:reorderProfiles', orderedIds),
  testCustomApiConfig: (input: CustomStockApiConfigInput, symbol?: string) =>
    ipcRenderer.invoke('customApi:testConfig', input, symbol),
  getHistoryCacheStats: () => ipcRenderer.invoke('cache:getStats'),
  clearHistoryCache: () => ipcRenderer.invoke('cache:clear'),
  readCachedCandlesBatch: (stockIds: string[], preferredTimeframe: Timeframe) =>
    ipcRenderer.invoke('cache:readBatch', stockIds, preferredTimeframe),
  getDataSourceHealth: () => ipcRenderer.invoke('dataSource:getHealth'),
  getDiagnosticLogInfo: () => ipcRenderer.invoke('diagnostics:getInfo'),
  openDiagnosticLogDir: () => ipcRenderer.invoke('diagnostics:openDir'),
  exportDiagnosticLogs: () => ipcRenderer.invoke('diagnostics:exportLogs'),

  getAiConfig: () => ipcRenderer.invoke('ai:getConfig'),
  saveAiConfig: (input: AiCopilotConfigInput) => ipcRenderer.invoke('ai:saveConfig', input),
  testAiConfig: (input: AiCopilotConfigInput) => ipcRenderer.invoke('ai:testConfig', input),
  aiGenerateFormula: (prompt: string, language: LanguageCode) =>
    ipcRenderer.invoke('ai:generateFormula', prompt, language),
  aiDiagnoseStock: (snapshot: AiStockDiagnosisInput, language: LanguageCode) =>
    ipcRenderer.invoke('ai:diagnoseStock', snapshot, language),
  aiDiagnosePortfolio: (snapshot: AiPortfolioDiagnosisInput, language: LanguageCode) =>
    ipcRenderer.invoke('ai:diagnosePortfolio', snapshot, language),

  getMentionSpikeConfig: () => ipcRenderer.invoke('mention:getConfig'),
  saveMentionSpikeConfig: (input: MentionSpikeConfigInput) =>
    ipcRenderer.invoke('mention:saveConfig', input),
  checkMentionSpikeNow: () => ipcRenderer.invoke('mention:checkNow'),

  fetchStockNews: (stock: StockIdentifier, lang: LanguageCode, manualRefresh?: boolean) =>
    ipcRenderer.invoke('news:fetch', stock, lang, Boolean(manualRefresh)),
  getNewsProviderConfig: () => ipcRenderer.invoke('news:getProviderConfig'),
  saveNewsProviderConfig: (input: NewsProviderConfigInput) =>
    ipcRenderer.invoke('news:saveProviderConfig', input),

  getSettings: () => ipcRenderer.invoke('store:getSettings'),
  saveSettings: (settings: AppSettings) => ipcRenderer.invoke('store:saveSettings', settings),

  getSystemAppearance: () => ipcRenderer.invoke('theme:getSystemAppearance'),
  onSystemAppearanceChange: (callback: (mode: ResolvedAppearance) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, mode: ResolvedAppearance) => {
      callback(mode);
    };
    ipcRenderer.on('theme:systemChanged', listener);
    return () => ipcRenderer.removeListener('theme:systemChanged', listener);
  },

  onBackgroundQuotes: (callback: (quotes: Record<string, StockQuote>) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, quotes: Record<string, StockQuote>) =>
      callback(quotes);
    ipcRenderer.on('quotes:updated', listener);
    return () => ipcRenderer.removeListener('quotes:updated', listener);
  },

  onFavoritesUpdated: (callback: (favorites: FavoriteStock[]) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, favorites: FavoriteStock[]) =>
      callback(favorites);
    ipcRenderer.on('favorites:updated', listener);
    return () => ipcRenderer.removeListener('favorites:updated', listener);
  },

  onAlertsUpdated: (callback: (alerts: PriceAlert[]) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, alerts: PriceAlert[]) => callback(alerts);
    ipcRenderer.on('alerts:updated', listener);
    return () => ipcRenderer.removeListener('alerts:updated', listener);
  },

  onSettingsUpdated: (callback: (settings: AppSettings) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, settings: AppSettings) => callback(settings);
    ipcRenderer.on('settings:updated', listener);
    return () => ipcRenderer.removeListener('settings:updated', listener);
  },

  onSelectStockFromSystem: (callback: (stock: StockIdentifier) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, stock: StockIdentifier) => callback(stock);
    ipcRenderer.on('stock:selectFromSystem', listener);
    return () => ipcRenderer.removeListener('stock:selectFromSystem', listener);
  },

  toggleMiniWidget: () => ipcRenderer.invoke('widget:toggle'),
  isMiniWidgetOpen: () => ipcRenderer.invoke('widget:isOpen'),
  resizeMiniWidget: (width: number, height: number) =>
    ipcRenderer.invoke('widget:resize', width, height),
  setMiniWidgetOpacity: (opacity: number) => ipcRenderer.invoke('widget:setOpacity', opacity),
  openStockInMain: (stock: StockIdentifier) => ipcRenderer.invoke('widget:openStockInMain', stock),

  notifyDesktop: (title: string, body: string) =>
    ipcRenderer.invoke('system:notify', title, body),
  openExternalUrl: (url: string) => ipcRenderer.invoke('system:openExternal', url),
  exportCsvFile: (csvContent: string, defaultName: string) =>
    ipcRenderer.invoke('file:exportCsv', csvContent, defaultName),
  exportMarkdownFile: (defaultName: string, content: string) =>
    ipcRenderer.invoke('file:exportMarkdown', defaultName, content),
  exportBackupJson: (jsonContent: string) =>
    ipcRenderer.invoke('file:exportBackup', jsonContent),
  importBackupJson: () => ipcRenderer.invoke('file:importBackup'),

  getUpdateStatus: () => ipcRenderer.invoke('updater:getStatus'),
  checkForUpdates: (repoOverride?: string) => ipcRenderer.invoke('updater:check', repoOverride),
  downloadUpdate: () => ipcRenderer.invoke('updater:download'),
  cancelUpdateDownload: () => ipcRenderer.invoke('updater:cancel'),
  installUpdateAndRestart: () => ipcRenderer.invoke('updater:install'),
  onUpdateStatus: (callback: (status: UpdateStatus) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, status: UpdateStatus) => callback(status);
    ipcRenderer.on('updater:status', listener);
    return () => ipcRenderer.removeListener('updater:status', listener);
  },

  windowMinimize: () => ipcRenderer.invoke('window:minimize'),
  windowMaximizeToggle: () => ipcRenderer.invoke('window:maximizeToggle'),
  windowClose: () => ipcRenderer.invoke('window:close'),
  windowQuitApp: () => ipcRenderer.invoke('window:quitApp'),
  windowIsMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  windowSetAlwaysOnTop: (flag: boolean) => ipcRenderer.invoke('window:setAlwaysOnTop', flag),
  onWindowStateChange: (callback: (isMaximized: boolean) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, isMaximized: boolean) => {
      callback(isMaximized);
    };
    ipcRenderer.on('window:stateChanged', listener);
    return () => ipcRenderer.removeListener('window:stateChanged', listener);
  },

  saveChartImage: (dataUrl: string, defaultName: string) =>
    ipcRenderer.invoke('chart:saveImage', dataUrl, defaultName),
};

contextBridge.exposeInMainWorld('stockAPI', stockAPI);

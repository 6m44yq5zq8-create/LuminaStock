import {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  nativeTheme,
  Notification,
  screen,
  shell,
  Tray,
} from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AiCopilotConfigInput,
  AiPortfolioDiagnosisInput,
  AiStockDiagnosisInput,
  AppSettings,
  BrokerConnectionInput,
  ChartDrawing,
  CustomStockApiConfigInput,
  DataSourceMode,
  FavoriteStock,
  JournalEntry,
  LanguageCode,
  MentionSpikeConfigInput,
  MentionSpikeHit,
  NewsProviderConfigInput,
  PriceAlert,
  ResolvedAppearance,
  StockIdentifier,
  StockPosition,
  StockQuote,
  Timeframe,
  WatchlistGroup,
} from '../shared/types';
import {
  evaluatePriceAlert,
  formatAlertConditionSummary,
  isAlertArmed,
} from '../shared/alertUtils';
import {
  buildCryptoIdentifier,
  getAdaptivePriceDecimals,
  parseCryptoPair,
} from '../shared/cryptoUtils';
import { normalizeBrokerSymbol } from '../shared/symbolNormalizer';
import {
  diagnosePortfolioRisk,
  diagnoseStockTechnicals,
  generateFormulaFromPrompt,
  getAiConfig,
  saveAiConfig,
  testAiConfig,
} from './aiService';
import {
  getMentionSpikeConfig,
  runMentionSpikeCheck,
  saveMentionSpikeConfig,
} from './mentionSpikeService';
import {
  fetchThirdPartyNews,
  getCachedThirdPartyNews,
  getNewsProviderConfig,
  saveNewsProviderConfig,
} from './newsProviderService';
import {
  deleteBrokerConnection,
  listBrokerConnections,
  saveBrokerConnection,
  syncBrokerById,
} from './brokerService';
import {
  cancelUpdateDownload,
  checkForUpdates,
  downloadUpdate,
  getUpdateStatus,
  installUpdateAndRestart,
  resolveConfiguredGithubRepo,
  subscribeUpdateStatus,
} from './updaterService';
import {
  getBatchQuotes,
  getChartData,
  getFxRatesToUSD,
  getMarketIndices,
  getQuote,
  getStockNews,
  POPULAR_STOCKS,
  searchStocks,
} from './stockService';
import {
  changeStorageDirectory,
  getStorageLocationInfo,
  readAlerts,
  readCustomApiCollection,
  readCustomApiSummary,
  readDrawings,
  readFavorites,
  readGroups,
  readJournal,
  readPositions,
  readRecentStocks,
  readSettings,
  readWindowState,
  resetStorageDirectory,
  writeAlerts,
  writeDrawings,
  writeFavorites,
  writeGroups,
  writeJournal,
  writePositions,
  writeRecentStocks,
  writeSettings,
  writeWindowState,
} from './storage';
import {
  deleteCustomApiProfile,
  listCustomApiProfiles,
  reorderCustomApiProfiles,
  saveCustomApiProfile,
  saveCustomApiSettings,
  setActiveCustomApiProfile,
  testCustomApiConnection,
} from './customApiService';
import {
  clearHistoryCache,
  getHistoryCacheStats,
  readCachedCandlesBatch,
} from './historyCache';
import { getDiagnosticLogInfo, logError, logInfo, readCombinedDiagnosticLogs } from './logger';
import { resolvePlatformIconCandidates, syncLinuxAutostartFile } from './platformUtils';
import { getDataSourceHealthSnapshot } from './sourceRouter';

let mainWindow: BrowserWindow | null = null;
let widgetWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let hasShownTrayHint = false;
let bgMonitorTimer: NodeJS.Timeout | null = null;
let bgMonitorRunning = false;
let mentionSpikeTimer: NodeJS.Timeout | null = null;
let latestQuotesCache: Record<string, StockQuote> = {};
let notifiedUpdateVersion: string | null = null;

// Single-instance lock so re-opening exe restores existing silent background process
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showMainWindow();
  });
}

function resolveIconPath(forTray = false): string | undefined {
  const candidates = resolvePlatformIconCandidates({
    platform: process.platform,
    resourcesPath: process.resourcesPath,
    baseDir: __dirname,
    forTray,
  });
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

function getTrayLabels(lang: LanguageCode) {
  const fmt1 = (n: number) => (Math.round(n * 10) / 10).toString();
  const isMac = process.platform === 'darwin';
  const bossKey = isMac ? '⌥⇧S' : 'Alt+Shift+S';
  const widgetKey = isMac ? '⌥⇧M' : 'Alt+Shift+M';

  if (lang === 'zh-CN') {
    return {
      openMain: `打开主界面 (${bossKey})`,
      toggleWidget: `桌面悬浮看盘小窗 (${widgetKey})`,
      privacyMode: '隐私隐藏金额',
      quit: '彻底退出 LuminaStock',
      silentTitle: 'LuminaStock 已最小化到系统托盘',
      silentBody: '后台将继续静默监控您的价格预警与悬浮小窗行情。',
      alertTitle: '价格预警触发',
      mentionTitle: '提及量激增',
      mentionBody: (symbol: string, mentions: number, average: number, day: string) =>
        `${symbol}：${day}（UTC）${mentions} 次提及，前 7 日均值 ${fmt1(average)}`,
    };
  }
  if (lang === 'zh-TW') {
    return {
      openMain: `開啟主視窗 (${bossKey})`,
      toggleWidget: `桌面懸浮看盤小窗 (${widgetKey})`,
      privacyMode: '隱私隱藏金額',
      quit: '完全結束 LuminaStock',
      silentTitle: 'LuminaStock 已縮小至系統匣',
      silentBody: '背景將持續靜默監控您的價格警示與懸浮小窗行情。',
      alertTitle: '價格警示觸發',
      mentionTitle: '提及量激增',
      mentionBody: (symbol: string, mentions: number, average: number, day: string) =>
        `${symbol}：${day}（UTC）${mentions} 次提及，前 7 日均值 ${fmt1(average)}`,
    };
  }
  if (lang === 'ja') {
    return {
      openMain: `メイン画面を開く (${bossKey})`,
      toggleWidget: `ミニウィジェット (${widgetKey})`,
      privacyMode: '金額を隠す',
      quit: 'LuminaStock を終了',
      silentTitle: 'バックグラウンドで実行中',
      silentBody: 'トレイに常駐し、価格アラートの監視を継続します。',
      alertTitle: '価格アラート到達',
      mentionTitle: 'メンション急増',
      mentionBody: (symbol: string, mentions: number, average: number, day: string) =>
        `${symbol}: ${day}（UTC）に ${mentions} 件、直近7日平均 ${fmt1(average)}`,
    };
  }
  return {
    openMain: `Show LuminaStock (${bossKey})`,
    toggleWidget: `Floating Mini Widget (${widgetKey})`,
    privacyMode: 'Privacy Blur Mode',
    quit: 'Quit LuminaStock',
    silentTitle: 'LuminaStock is running in background',
    silentBody: 'Price alerts and mini-widget continue updating silently in the system tray.',
    alertTitle: 'Price Alert Triggered',
    mentionTitle: 'Mentions spike',
    mentionBody: (symbol: string, mentions: number, average: number, day: string) =>
      `${symbol}: ${mentions} mentions on ${day} UTC (previous 7-day average ${fmt1(average)})`,
  };
}

function getResolvedSystemAppearance(): ResolvedAppearance {
  return nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
}

function broadcastToAllWindows(channel: string, payload: unknown): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
  if (widgetWindow && !widgetWindow.isDestroyed()) {
    widgetWindow.webContents.send(channel, payload);
  }
}

function mergeQuotesPreservingSparkline(
  prev: Record<string, StockQuote>,
  incoming: Record<string, StockQuote>
): Record<string, StockQuote> {
  const next = { ...prev };
  for (const [id, q] of Object.entries(incoming)) {
    const existing = prev[id];
    const sparkline = q.sparkline && q.sparkline.length > 0 ? q.sparkline : existing?.sparkline;
    next[id] = sparkline ? { ...q, sparkline } : q;
  }
  return next;
}

function resolveAlertStock(
  alert: PriceAlert,
  lookupMap: Map<string, StockIdentifier>
): StockIdentifier {
  const known = lookupMap.get(alert.stockId);
  if (known) return known;
  if (alert.stockSnapshot) return alert.stockSnapshot;
  const colonIdx = alert.stockId.indexOf(':');
  const hintMarket = colonIdx > 0 ? alert.stockId.slice(0, colonIdx) : undefined;
  const rawSym = colonIdx > 0 ? alert.stockId.slice(colonIdx + 1) : alert.symbol;
  if (hintMarket === 'GLOBAL') {
    const parsedCrypto = parseCryptoPair(rawSym || alert.symbol, { allowBareCatalog: true });
    if (parsedCrypto) {
      return buildCryptoIdentifier(parsedCrypto.base, parsedCrypto.currency, alert.name);
    }
    return {
      id: alert.stockId,
      symbol: alert.symbol,
      yahooSymbol: alert.symbol,
      name: alert.name,
      market: 'GLOBAL',
      exchange: 'INDEX',
      currency: alert.currency || 'USD',
    };
  }
  const normalized = normalizeBrokerSymbol(
    rawSym || alert.symbol,
    hintMarket,
    undefined,
    alert.currency,
    alert.name
  );
  return { ...normalized, id: alert.stockId };
}

function showMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow(false);
    return;
  }
  if (process.platform === 'darwin') {
    app.dock?.show?.();
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function toggleMainWindowVisibility(): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow(false);
    return;
  }
  if (mainWindow.isVisible() && mainWindow.isFocused()) {
    mainWindow.hide();
  } else {
    showMainWindow();
  }
}

function createMiniWidgetWindow(): void {
  if (widgetWindow && !widgetWindow.isDestroyed()) {
    if (widgetWindow.isVisible()) {
      widgetWindow.hide();
    } else {
      widgetWindow.show();
    }
    updateTrayMenu();
    return;
  }

  const primaryDisplay = screen.getPrimaryDisplay();
  const workArea = primaryDisplay.workArea;
  const iconPath = resolveIconPath();

  widgetWindow = new BrowserWindow({
    width: 316,
    height: 300,
    minWidth: 260,
    minHeight: 62,
    x: Math.max(workArea.x + 20, workArea.x + workArea.width - 344),
    y: Math.max(workArea.y + 20, workArea.y + 44),
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
    hasShadow: true,
    icon: iconPath ? nativeImage.createFromPath(iconPath) : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (process.platform === 'darwin') {
    widgetWindow.setAlwaysOnTop(true, 'floating');
    widgetWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  } else if (process.platform === 'win32') {
    widgetWindow.setAlwaysOnTop(true, 'floating');
  } else {
    widgetWindow.setAlwaysOnTop(true);
  }

  widgetWindow.on('closed', () => {
    widgetWindow = null;
    updateTrayMenu();
  });

  widgetWindow.webContents.on('render-process-gone', (_e, details) => {
    logError('widgetWindow', `Widget renderer process gone: ${details.reason}`, details.exitCode);
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    widgetWindow.loadURL(`${devUrl}?window=widget`);
  } else {
    widgetWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), {
      query: { window: 'widget' },
    });
  }

  updateTrayMenu();
}

function updateTrayMenu(): void {
  if (!tray) return;
  const settings = readSettings();
  const favorites = readFavorites();
  const labels = getTrayLabels(settings.language);

  const topFavs = [...favorites]
    .sort((a, b) => (Boolean(a.pinned) === Boolean(b.pinned) ? 0 : a.pinned ? -1 : 1))
    .slice(0, 5);

  const tooltipLines = ['LuminaStock'];
  const stockMenuItems: Electron.MenuItemConstructorOptions[] = topFavs.map((f) => {
    const q = latestQuotesCache[f.id];
    const sign = q && q.changePercent > 0 ? '+' : '';
    const quoteStr = q ? `${q.price.toFixed(2)} (${sign}${q.changePercent.toFixed(2)}%)` : '—';
    if (q) tooltipLines.push(`${f.symbol}: ${quoteStr}`);
    return {
      label: `${f.symbol.padEnd(8)} ${quoteStr}`,
      click: () => {
        showMainWindow();
        setTimeout(() => {
          mainWindow?.webContents.send('stock:selectFromSystem', f);
        }, 180);
      },
    };
  });

  tray.setToolTip(tooltipLines.join('\n'));

  const contextMenu = Menu.buildFromTemplate([
    {
      label: labels.openMain,
      click: () => showMainWindow(),
    },
    {
      label: labels.toggleWidget,
      type: 'checkbox',
      checked: Boolean(widgetWindow && !widgetWindow.isDestroyed() && widgetWindow.isVisible()),
      click: () => createMiniWidgetWindow(),
    },
    {
      label: labels.privacyMode,
      type: 'checkbox',
      checked: Boolean(settings.privacyMode),
      click: () => {
        const cur = readSettings();
        const next = { ...cur, privacyMode: !cur.privacyMode };
        writeSettings(next);
        broadcastToAllWindows('settings:updated', next);
        updateTrayMenu();
      },
    },
    ...(stockMenuItems.length > 0
      ? ([{ type: 'separator' }, ...stockMenuItems] as Electron.MenuItemConstructorOptions[])
      : []),
    { type: 'separator' },
    {
      label: labels.quit,
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
}

function setupApplicationMenu(): void {
  if (process.platform !== 'darwin') {
    Menu.setApplicationMenu(null);
    return;
  }
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: 'LuminaStock',
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        {
          label: 'Quit LuminaStock',
          accelerator: 'CmdOrCtrl+Q',
          click: () => {
            isQuitting = true;
            app.quit();
          },
        },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload', accelerator: 'CmdOrCtrl+Alt+R' },
        { role: 'forceReload', accelerator: 'CmdOrCtrl+Shift+Alt+R' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        { type: 'separator' },
        { role: 'front' },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function setupTray(): void {
  if (tray) return;
  try {
    const iconPath = resolveIconPath(true);
    let image = iconPath ? nativeImage.createFromPath(iconPath) : nativeImage.createEmpty();
    if (process.platform === 'darwin') {
      if (!image.isEmpty()) image.setTemplateImage(true);
    } else if (process.platform === 'linux') {
      if (!image.isEmpty()) image = image.resize({ width: 22, height: 22 });
    } else {
      if (!image.isEmpty()) image = image.resize({ width: 16, height: 16 });
    }

    tray = new Tray(image);
    if (process.platform !== 'darwin') {
      tray.on('click', () => {
        showMainWindow();
      });
      tray.on('double-click', () => {
        showMainWindow();
      });
    }
    updateTrayMenu();
  } catch {
    // Graceful degradation on minimal Linux window managers lacking system tray support
    tray = null;
  }
}

function applySystemIntegrationSettings(settings: AppSettings): void {
  nativeTheme.themeSource = settings.appearance || 'system';

  // Configure OS Launch at Login across Windows, macOS, and Linux XDG Autostart
  try {
    if (app.isPackaged) {
      if (process.platform === 'linux') {
        syncLinuxAutostartFile({
          enabled: Boolean(settings.launchAtLogin),
          startMinimized: Boolean(settings.startMinimized),
        });
      } else if (process.platform === 'darwin') {
        app.setLoginItemSettings({
          openAtLogin: Boolean(settings.launchAtLogin),
          openAsHidden: Boolean(settings.startMinimized),
          args: settings.startMinimized ? ['--hidden'] : [],
        });
      } else {
        app.setLoginItemSettings({
          openAtLogin: Boolean(settings.launchAtLogin),
          args: settings.startMinimized ? ['--hidden'] : [],
        });
      }
    }
  } catch {
    // ignore in restricted sandbox dev environments
  }

  // Configure Global Shortcuts
  try {
    globalShortcut.unregisterAll();
    if (settings.globalHotkeyEnabled) {
      globalShortcut.register('Alt+Shift+S', () => {
        toggleMainWindowVisibility();
      });
      globalShortcut.register('Alt+Shift+M', () => {
        createMiniWidgetWindow();
      });
    }
  } catch {
    // ignore shortcut conflicts
  }

  restartBackgroundMonitor(settings);
  updateTrayMenu();
}

async function runBackgroundMonitorTick(): Promise<void> {
  if (bgMonitorRunning) return;
  bgMonitorRunning = true;
  try {
    const mainActive = Boolean(
      mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && !mainWindow.isMinimized()
    );
    const widgetActive = Boolean(
      widgetWindow && !widgetWindow.isDestroyed() && widgetWindow.isVisible()
    );
    const settings = readSettings();
    const favorites = readFavorites();
    const alerts = readAlerts();
    const activeAlerts = alerts.filter((a) => isAlertArmed(a));

    if (mainActive && settings.refreshIntervalSec > 0) {
      return;
    }
    if (settings.refreshIntervalSec <= 0 && activeAlerts.length === 0 && !widgetActive) {
      return;
    }

    const lookupMap = new Map<string, StockIdentifier>();
    for (const p of POPULAR_STOCKS) lookupMap.set(p.id, p);
    for (const r of readRecentStocks()) lookupMap.set(r.id, r);
    for (const pos of Object.values(readPositions())) {
      if (pos?.stockSnapshot) lookupMap.set(pos.stockId, pos.stockSnapshot);
    }
    for (const f of favorites) lookupMap.set(f.id, f);

    const targetsMap = new Map<string, StockIdentifier>();
    for (const al of activeAlerts) {
      targetsMap.set(al.stockId, resolveAlertStock(al, lookupMap));
    }
    if (settings.refreshIntervalSec > 0 || widgetActive) {
      const sortedFavs = [...favorites].sort((a, b) =>
        Boolean(a.pinned) === Boolean(b.pinned) ? 0 : a.pinned ? -1 : 1
      );
      for (const f of sortedFavs.slice(0, 24)) {
        if (!targetsMap.has(f.id)) targetsMap.set(f.id, f);
      }
    }

    const targets = [...targetsMap.values()];
    if (targets.length === 0) return;

    const quotes = await getBatchQuotes(targets, settings.dataSource, true);
    latestQuotesCache = mergeQuotesPreservingSparkline(latestQuotesCache, quotes);
    broadcastToAllWindows('quotes:updated', quotes);

    // Evaluate price alerts directly in main process so alerts fire even when window is closed to tray!
    if (activeAlerts.length > 0) {
      let alertsChanged = false;
      const labels = getTrayLabels(settings.language);
      const nowMs = Date.now();
      const fmtNum = (val: number) => val.toFixed(getAdaptivePriceDecimals(val));
      const updatedAlerts = alerts.map((al) => {
        const q = quotes[al.stockId];
        const res = evaluatePriceAlert(al, q, nowMs);
        if (res.hit && q) {
          alertsChanged = true;
          const condText = formatAlertConditionSummary(al, fmtNum);
          const pctStr = Number.isFinite(q.changePercent)
            ? ` ${q.changePercent >= 0 ? '+' : ''}${q.changePercent.toFixed(2)}%`
            : '';
          const body = `${al.symbol}: ${fmtNum(q.price)}${pctStr} (${condText})`;
          showDesktopNotification(labels.alertTitle, body, q);
          return res.updatedAlert;
        }
        return al;
      });

      if (alertsChanged) {
        writeAlerts(updatedAlerts);
        broadcastToAllWindows('alerts:updated', updatedAlerts);
      }
    }

    updateTrayMenu();
  } catch {
    // silent retry on next tick
  } finally {
    bgMonitorRunning = false;
  }
}

function restartBackgroundMonitor(settings: AppSettings): void {
  if (bgMonitorTimer) {
    clearInterval(bgMonitorTimer);
    bgMonitorTimer = null;
  }
  const intervalSec = settings.refreshIntervalSec > 0 ? Math.max(15, settings.refreshIntervalSec) : 30;
  bgMonitorTimer = setInterval(() => {
    runBackgroundMonitorTick();
  }, intervalSec * 1000);
}

function notifyMentionSpikes(hits: MentionSpikeHit[]): void {
  const labels = getTrayLabels(readSettings().language);
  const favorites = readFavorites();
  for (const hit of hits) {
    const stock = favorites.find((f) => f.id === hit.stockId);
    showDesktopNotification(
      labels.mentionTitle,
      labels.mentionBody(hit.symbol, hit.mentions, hit.average, hit.day),
      stock
    );
  }
}

// Cheap hourly tick; runMentionSpikeCheck itself enforces "disabled by default" and one automatic check per UTC day.
function runAutoMentionSpikeCheck(): void {
  runMentionSpikeCheck({ trigger: 'auto', favorites: readFavorites(), onSpikes: notifyMentionSpikes }).catch(
    () => {}
  );
}

function showDesktopNotification(title: string, body: string, stockToOpen?: StockIdentifier): void {
  if (!Notification.isSupported()) return;
  const n = new Notification({
    title,
    body,
    icon: resolveIconPath(),
  });
  n.on('click', () => {
    showMainWindow();
    if (stockToOpen) {
      setTimeout(() => {
        mainWindow?.webContents.send('stock:selectFromSystem', stockToOpen);
      }, 200);
    }
  });
  n.show();
}

function resolveSafeWindowBounds(): { x?: number; y?: number; width: number; height: number; isMaximized: boolean } {
  const workArea = screen.getPrimaryDisplay().workArea;
  const minW = Math.min(680, workArea.width);
  const minH = Math.min(500, workArea.height);
  const defaultW = Math.max(minW, Math.min(1480, Math.round(workArea.width * 0.88)));
  const defaultH = Math.max(minH, Math.min(920, Math.round(workArea.height * 0.88)));
  const saved = readWindowState();
  if (!saved) {
    return { width: defaultW, height: defaultH, isMaximized: false };
  }

  const width = Math.max(minW, Math.min(saved.width, workArea.width));
  const height = Math.max(minH, Math.min(saved.height, workArea.height));

  if (typeof saved.x === 'number' && typeof saved.y === 'number') {
    const displays = screen.getAllDisplays();
    const visible = displays.some((d) => {
      const b = d.workArea;
      return (
        saved.x! < b.x + b.width - 80 &&
        saved.x! + width > b.x + 80 &&
        saved.y! < b.y + b.height - 60 &&
        saved.y! + height > b.y + 40
      );
    });
    if (visible) {
      return { x: saved.x, y: saved.y, width, height, isMaximized: Boolean(saved.isMaximized) };
    }
  }

  return { width, height, isMaximized: Boolean(saved.isMaximized) };
}

function createMainWindow(startHidden = false): void {
  const iconPath = resolveIconPath(false);
  const initialSettings = readSettings();
  nativeTheme.themeSource = initialSettings.appearance || 'system';
  const isDark = nativeTheme.shouldUseDarkColors;
  const bounds = resolveSafeWindowBounds();
  const isMac = process.platform === 'darwin';

  mainWindow = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    minWidth: 680,
    minHeight: 500,
    skipTaskbar: false,
    frame: isMac,
    ...(isMac
      ? {
          titleBarStyle: 'hiddenInset' as const,
          trafficLightPosition: { x: 14, y: 15 },
        }
      : {}),
    backgroundColor: isDark ? '#0d1117' : '#edf1f6',
    title: 'LuminaStock',
    icon: iconPath ? nativeImage.createFromPath(iconPath) : undefined,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (bounds.isMaximized) {
      mainWindow?.maximize();
    }
    if (!startHidden) {
      mainWindow?.show();
    }
  });

  let saveBoundsTimer: NodeJS.Timeout | null = null;
  const scheduleSaveBounds = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (saveBoundsTimer) clearTimeout(saveBoundsTimer);
    saveBoundsTimer = setTimeout(() => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      const isMax = mainWindow.isMaximized();
      const b = isMax ? mainWindow.getNormalBounds() : mainWindow.getBounds();
      writeWindowState({
        x: b.x,
        y: b.y,
        width: b.width,
        height: b.height,
        isMaximized: isMax,
      });
    }, 300);
  };

  mainWindow.on('resize', scheduleSaveBounds);
  mainWindow.on('move', scheduleSaveBounds);

  // Intercept close button when Close-to-Tray silent mode is enabled
  mainWindow.on('close', (e) => {
    scheduleSaveBounds();
    if (isQuitting) return;
    const curSettings = readSettings();
    const canHideToBackground = curSettings.closeToTray && (tray !== null || process.platform === 'darwin');
    if (canHideToBackground) {
      e.preventDefault();
      mainWindow?.hide();
      if (process.platform !== 'darwin' && !hasShownTrayHint) {
        hasShownTrayHint = true;
        const labels = getTrayLabels(curSettings.language);
        showDesktopNotification(labels.silentTitle, labels.silentBody);
      }
    }
  });

  mainWindow.on('maximize', () => {
    scheduleSaveBounds();
    mainWindow?.webContents.send('window:stateChanged', true);
  });

  mainWindow.on('unmaximize', () => {
    scheduleSaveBounds();
    mainWindow?.webContents.send('window:stateChanged', false);
  });

  mainWindow.webContents.on('render-process-gone', (_e, details) => {
    logError('mainWindow', `Renderer process gone: ${details.reason}`, details.exitCode);
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle('stock:search', async (_e, query: string, source?: DataSourceMode) => {
    return searchStocks(query, source);
  });

  ipcMain.handle('stock:quote', async (_e, stock: StockIdentifier, source?: DataSourceMode) => {
    return getQuote(stock, source);
  });

  ipcMain.handle(
    'stock:batchQuotes',
    async (event, stocks: StockIdentifier[], source?: DataSourceMode) => {
      const q = await getBatchQuotes(stocks, source);
      latestQuotesCache = mergeQuotesPreservingSparkline(latestQuotesCache, q);
      updateTrayMenu();
      if (mainWindow && !mainWindow.isDestroyed() && event.sender !== mainWindow.webContents) {
        mainWindow.webContents.send('quotes:updated', q);
      }
      if (
        widgetWindow &&
        !widgetWindow.isDestroyed() &&
        event.sender !== widgetWindow.webContents
      ) {
        widgetWindow.webContents.send('quotes:updated', q);
      }
      return q;
    }
  );

  ipcMain.handle(
    'stock:chart',
    async (
      _e,
      stock: StockIdentifier,
      timeframe: Timeframe,
      source?: DataSourceMode,
      forceRefresh?: boolean
    ) => {
      const s = readSettings();
      const res = await getChartData(stock, timeframe, source, Boolean(forceRefresh), s);
      if (!res.fromCache || !latestQuotesCache[stock.id]) {
        latestQuotesCache = mergeQuotesPreservingSparkline(latestQuotesCache, {
          [stock.id]: res.quote,
        });
        updateTrayMenu();
      } else {
        res.quote = { ...latestQuotesCache[stock.id], fromCache: true };
      }
      return res;
    }
  );

  ipcMain.handle('stock:news', async (_e, stock: StockIdentifier, lang: LanguageCode) => {
    return getStockNews(stock, lang);
  });

  ipcMain.handle('stock:fxRates', async () => getFxRatesToUSD());

  ipcMain.handle('stock:popular', async () => POPULAR_STOCKS);

  ipcMain.handle('stock:indices', async (_e, source?: DataSourceMode) => {
    return getMarketIndices(source);
  });

  ipcMain.handle('store:getFavorites', async () => readFavorites());
  ipcMain.handle('store:saveFavorites', async (_e, favorites: FavoriteStock[]) => {
    writeFavorites(favorites);
    updateTrayMenu();
    broadcastToAllWindows('favorites:updated', favorites);
  });

  ipcMain.handle('store:getGroups', async () => readGroups());
  ipcMain.handle('store:saveGroups', async (_e, groups: WatchlistGroup[]) => {
    writeGroups(groups);
  });

  ipcMain.handle('store:getAlerts', async () => readAlerts());
  ipcMain.handle('store:saveAlerts', async (_e, alerts: PriceAlert[]) => {
    writeAlerts(alerts);
    broadcastToAllWindows('alerts:updated', alerts);
  });

  ipcMain.handle('store:getPositions', async () => readPositions());
  ipcMain.handle('store:savePositions', async (_e, positions: Record<string, StockPosition>) => {
    writePositions(positions);
  });

  ipcMain.handle('store:getDrawings', async () => readDrawings());
  ipcMain.handle('store:saveDrawings', async (_e, drawings: Record<string, ChartDrawing[]>) => {
    writeDrawings(drawings);
  });

  ipcMain.handle('store:getJournal', async () => readJournal());
  ipcMain.handle('store:saveJournal', async (_e, entries: JournalEntry[]) => {
    writeJournal(entries);
  });

  // Read-only broker sync & statement import handlers
  ipcMain.handle('broker:listConnections', async () => listBrokerConnections());
  ipcMain.handle('broker:saveConnection', async (_e, input: BrokerConnectionInput) =>
    saveBrokerConnection(input)
  );
  ipcMain.handle('broker:deleteConnection', async (_e, id: string) => {
    deleteBrokerConnection(id);
  });
  ipcMain.handle('broker:syncConnection', async (_e, id: string) => syncBrokerById(id));

  ipcMain.handle('file:importStatement', async () => {
    if (!mainWindow) return { loaded: false };
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Import Brokerage Statement (CSV / TSV / TXT / XLS)',
      properties: ['openFile'],
      filters: [{ name: 'Statement / CSV / XLS / TXT', extensions: ['csv', 'tsv', 'txt', 'xls', 'html', 'htm'] }],
    });
    if (canceled || !filePaths?.[0]) return { loaded: false };
    const buf = fs.readFileSync(filePaths[0]);
    let content: string;
    try {
      content = new TextDecoder('utf-8', { fatal: true }).decode(buf);
    } catch {
      try {
        content = new TextDecoder('gb18030').decode(buf);
      } catch {
        content = buf.toString('utf-8');
      }
    }
    return {
      loaded: true,
      filename: path.basename(filePaths[0]),
      content,
    };
  });

  ipcMain.handle('store:getRecent', async () => readRecentStocks());
  ipcMain.handle('store:saveRecent', async (_e, stocks: StockIdentifier[]) => {
    writeRecentStocks(stocks);
  });

  // GitHub Releases Auto-Updater IPC
  ipcMain.handle('updater:getStatus', async () => getUpdateStatus());
  ipcMain.handle('updater:check', async (_e, repoOverride?: string) => checkForUpdates(repoOverride));
  ipcMain.handle('updater:download', async () => downloadUpdate());
  ipcMain.handle('updater:cancel', async () => {
    cancelUpdateDownload();
  });
  ipcMain.handle('updater:install', async () =>
    installUpdateAndRestart(() => {
      isQuitting = true;
    })
  );

  ipcMain.handle('store:getSettings', async () => {
    const s = readSettings();
    nativeTheme.themeSource = s.appearance || 'system';
    return s;
  });

  ipcMain.handle('store:saveSettings', async (_e, settings: AppSettings) => {
    writeSettings(settings);
    applySystemIntegrationSettings(settings);
    broadcastToAllWindows('settings:updated', settings);
  });

  ipcMain.handle('theme:getSystemAppearance', async () => getResolvedSystemAppearance());

  nativeTheme.on('updated', () => {
    broadcastToAllWindows('theme:systemChanged', getResolvedSystemAppearance());
  });

  // Mini Floating Widget IPC
  ipcMain.handle('widget:toggle', () => {
    createMiniWidgetWindow();
    return Boolean(widgetWindow && !widgetWindow.isDestroyed() && widgetWindow.isVisible());
  });

  ipcMain.handle('widget:isOpen', () => {
    return Boolean(widgetWindow && !widgetWindow.isDestroyed() && widgetWindow.isVisible());
  });

  ipcMain.handle('widget:resize', (_e, width: number, height: number) => {
    if (widgetWindow && !widgetWindow.isDestroyed()) {
      widgetWindow.setSize(Math.round(width), Math.round(height), true);
    }
  });

  ipcMain.handle('widget:setOpacity', (_e, opacity: number) => {
    if (widgetWindow && !widgetWindow.isDestroyed()) {
      widgetWindow.setOpacity(Math.max(0.35, Math.min(1, opacity)));
    }
  });

  ipcMain.handle('widget:openStockInMain', (_e, stock: StockIdentifier) => {
    showMainWindow();
    setTimeout(() => {
      mainWindow?.webContents.send('stock:selectFromSystem', stock);
    }, 150);
  });

  ipcMain.handle('system:notify', async (_e, title: string, body: string) => {
    showDesktopNotification(title, body);
  });

  ipcMain.handle('system:openExternal', async (_e, url: string) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        await shell.openExternal(parsed.toString());
      }
    } catch {
      // ignore invalid URLs
    }
  });

  ipcMain.handle('file:exportCsv', async (_e, csvContent: string, defaultName: string) => {
    if (!mainWindow) return { saved: false };
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export CSV Data',
      defaultPath: defaultName.endsWith('.csv') ? defaultName : `${defaultName}.csv`,
      filters: [{ name: 'CSV Spreadsheet', extensions: ['csv'] }],
    });
    if (canceled || !filePath) return { saved: false };
    fs.writeFileSync(filePath, '\uFEFF' + csvContent, 'utf-8');
    return { saved: true, filePath };
  });

  ipcMain.handle('file:exportMarkdown', async (_e, defaultName: string, content: string) => {
    if (!mainWindow) return { ok: false, canceled: true };
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Portfolio Report (Markdown)',
      defaultPath: defaultName.endsWith('.md') ? defaultName : `${defaultName}.md`,
      filters: [{ name: 'Markdown Document', extensions: ['md'] }],
    });
    if (canceled || !filePath) return { ok: false, canceled: true };
    fs.writeFileSync(filePath, content, 'utf-8');
    return { ok: true, filePath };
  });

  ipcMain.handle('file:exportBackup', async (_e, jsonContent: string) => {
    if (!mainWindow) return { saved: false };
    const dateTag = new Date().toISOString().slice(0, 10);
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Backup',
      defaultPath: `LuminaStock-Backup-${dateTag}.json`,
      filters: [{ name: 'JSON Backup', extensions: ['json'] }],
    });
    if (canceled || !filePath) return { saved: false };
    fs.writeFileSync(filePath, jsonContent, 'utf-8');
    return { saved: true, filePath };
  });

  ipcMain.handle('file:importBackup', async () => {
    if (!mainWindow) return { loaded: false };
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Import Backup',
      properties: ['openFile'],
      filters: [{ name: 'JSON Backup', extensions: ['json'] }],
    });
    if (canceled || !filePaths?.[0]) return { loaded: false };
    const content = fs.readFileSync(filePaths[0], 'utf-8');
    return { loaded: true, content };
  });

  // Relocatable user data folder handlers
  ipcMain.handle('storage:getInfo', async () => getStorageLocationInfo());
  ipcMain.handle('storage:openDir', async () => {
    const info = getStorageLocationInfo();
    const err = await shell.openPath(info.currentPath);
    return !err;
  });
  ipcMain.handle('storage:changeDir', async () => {
    const cur = getStorageLocationInfo();
    if (!mainWindow) return { changed: false, info: cur };
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Select User Data Folder',
      defaultPath: cur.currentPath,
      properties: ['openDirectory', 'createDirectory'],
    });
    if (canceled || !filePaths?.[0]) return { changed: false, info: cur };
    try {
      const next = changeStorageDirectory(filePaths[0]);
      applySystemIntegrationSettings(readSettings());
      return { changed: true, info: next };
    } catch (err: any) {
      return {
        changed: false,
        info: getStorageLocationInfo(),
        error: err?.message || 'Unable to write to the selected folder.',
      };
    }
  });
  ipcMain.handle('storage:resetDir', async () => {
    const next = resetStorageDirectory();
    applySystemIntegrationSettings(readSettings());
    return next;
  });

  // Custom Stock Market Data API & Local Historical Cache IPC (v1.2 / v1.3 multi-profile)
  ipcMain.handle('customApi:getConfig', async () => readCustomApiSummary());
  ipcMain.handle('customApi:saveConfig', async (_e, input: CustomStockApiConfigInput) =>
    saveCustomApiSettings(input)
  );
  ipcMain.handle('customApi:listProfiles', async () => listCustomApiProfiles());
  ipcMain.handle('customApi:saveProfile', async (_e, input: CustomStockApiConfigInput) =>
    saveCustomApiProfile(input)
  );
  ipcMain.handle('customApi:deleteProfile', async (_e, id: string) =>
    deleteCustomApiProfile(id)
  );
  ipcMain.handle('customApi:setActiveProfile', async (_e, id: string) =>
    setActiveCustomApiProfile(id)
  );
  ipcMain.handle('customApi:reorderProfiles', async (_e, orderedIds: string[]) =>
    reorderCustomApiProfiles(orderedIds)
  );
  ipcMain.handle(
    'customApi:testConfig',
    async (_e, input: CustomStockApiConfigInput, symbol?: string) =>
      testCustomApiConnection(input, symbol)
  );
  ipcMain.handle('cache:getStats', async () =>
    getHistoryCacheStats(readSettings().historyCacheEnabled !== false)
  );
  ipcMain.handle('cache:clear', async () =>
    clearHistoryCache(readSettings().historyCacheEnabled !== false)
  );
  ipcMain.handle(
    'cache:readBatch',
    async (_e, stockIds: string[], preferredTimeframe: Timeframe) =>
      readCachedCandlesBatch(stockIds, preferredTimeframe)
  );
  ipcMain.handle('dataSource:getHealth', async () =>
    getDataSourceHealthSnapshot(readCustomApiCollection().profiles)
  );

  // BYOK / Local Ollama AI Copilot IPC (v1.4)
  ipcMain.handle('ai:getConfig', async () => getAiConfig());
  ipcMain.handle('ai:saveConfig', async (_e, input: AiCopilotConfigInput) => saveAiConfig(input));
  ipcMain.handle('ai:testConfig', async (_e, input: AiCopilotConfigInput) => testAiConfig(input));
  ipcMain.handle('ai:generateFormula', async (_e, prompt: string, language: LanguageCode) =>
    generateFormulaFromPrompt(prompt, language)
  );
  ipcMain.handle(
    'ai:diagnoseStock',
    async (_e, snapshot: AiStockDiagnosisInput, language: LanguageCode) =>
      diagnoseStockTechnicals(snapshot, language)
  );
  ipcMain.handle(
    'ai:diagnosePortfolio',
    async (_e, snapshot: AiPortfolioDiagnosisInput, language: LanguageCode) =>
      diagnosePortfolioRisk(snapshot, language)
  );
  // Optional mention-spike alert IPC (disabled by default)
  ipcMain.handle('mention:getConfig', async () => getMentionSpikeConfig());
  ipcMain.handle('mention:saveConfig', async (_e, input: MentionSpikeConfigInput) =>
    saveMentionSpikeConfig(input)
  );
  ipcMain.handle('mention:checkNow', async () =>
    runMentionSpikeCheck({ trigger: 'manual', favorites: readFavorites(), onSpikes: notifyMentionSpikes })
  );

  // Built-in deduped news + optional third-party news API (manual refresh only, off by default)
  ipcMain.handle(
    'news:fetch',
    async (_e, stock: StockIdentifier, lang: LanguageCode, manualRefresh = false) => {
      const cfg = getNewsProviderConfig();
      if (cfg.enabled) {
        if (manualRefresh) {
          return fetchThirdPartyNews(stock, lang);
        }
        const cached = getCachedThirdPartyNews(stock.id);
        if (cached) {
          return { items: cached.items, source: cached.source };
        }
      }
      const items = await getStockNews(stock, lang);
      return { items, source: 'builtin' as const };
    }
  );
  ipcMain.handle('news:getProviderConfig', async () => getNewsProviderConfig());
  ipcMain.handle('news:saveProviderConfig', async (_e, input: NewsProviderConfigInput) =>
    saveNewsProviderConfig(input)
  );
  ipcMain.handle('diagnostics:getInfo', async () => getDiagnosticLogInfo());
  ipcMain.handle('diagnostics:openDir', async () => {
    const info = getDiagnosticLogInfo();
    fs.mkdirSync(info.logDir, { recursive: true });
    const err = await shell.openPath(info.logDir);
    return !err;
  });
  ipcMain.handle('diagnostics:exportLogs', async () => {
    if (!mainWindow) return { saved: false };
    const dateTag = new Date().toISOString().slice(0, 10);
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Diagnostic Logs',
      defaultPath: `LuminaStock-Diagnostics-${dateTag}.log`,
      filters: [{ name: 'Log Files', extensions: ['log', 'txt'] }],
    });
    if (canceled || !filePath) return { saved: false };
    fs.writeFileSync(filePath, readCombinedDiagnosticLogs(), 'utf-8');
    return { saved: true, filePath };
  });

  ipcMain.handle('window:minimize', () => {
    mainWindow?.minimize();
  });

  ipcMain.handle('window:maximizeToggle', () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
      return false;
    } else {
      mainWindow.maximize();
      return true;
    }
  });

  ipcMain.handle('window:close', () => {
    mainWindow?.close();
  });

  ipcMain.handle('window:quitApp', () => {
    isQuitting = true;
    app.quit();
  });

  ipcMain.handle('window:isMaximized', () => {
    return mainWindow?.isMaximized() ?? false;
  });

  ipcMain.handle('window:setAlwaysOnTop', (_e, flag: boolean) => {
    if (!mainWindow) return false;
    mainWindow.setAlwaysOnTop(Boolean(flag));
    return mainWindow.isAlwaysOnTop();
  });

  ipcMain.handle('chart:saveImage', async (_e, dataUrl: string, defaultName: string) => {
    if (!mainWindow) return { saved: false };
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Chart Snapshot',
      defaultPath: defaultName.endsWith('.png') ? defaultName : `${defaultName}.png`,
      filters: [{ name: 'PNG Image', extensions: ['png'] }],
    });
    if (canceled || !filePath) return { saved: false };
    const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
    fs.writeFileSync(filePath, Buffer.from(base64, 'base64'));
    return { saved: true, filePath };
  });
}

app.on('before-quit', () => {
  isQuitting = true;
  globalShortcut.unregisterAll();
  if (bgMonitorTimer) clearInterval(bgMonitorTimer);
  if (mentionSpikeTimer) clearInterval(mentionSpikeTimer);
});

process.on('uncaughtException', (err) => {
  logError('process', 'Uncaught exception in main process', err);
});

process.on('unhandledRejection', (reason) => {
  logError('process', 'Unhandled promise rejection in main process', reason);
});

app.whenReady().then(() => {
  logInfo('app', `LuminaStock starting (${process.platform}/${process.arch})`);
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.luminastock.app');
  }
  const initialSettings = readSettings();
  const startHidden = process.argv.includes('--hidden');

  registerIpcHandlers();
  setupApplicationMenu();
  subscribeUpdateStatus((status) => {
    broadcastToAllWindows('updater:status', status);
  });
  setupTray();
  createMainWindow(startHidden);
  applySystemIntegrationSettings(initialSettings);
  if (startHidden) runBackgroundMonitorTick();

  // Delayed non-blocking silent GitHub Release check on launch when configured
  setTimeout(() => {
    const latestSettings = readSettings();
    if (latestSettings.autoCheckUpdates !== false && resolveConfiguredGithubRepo()) {
      checkForUpdates()
        .then((st) => {
          if (st.stage === 'available' && st.latestVersion && notifiedUpdateVersion !== st.latestVersion) {
            notifiedUpdateVersion = st.latestVersion;
            showDesktopNotification(
              `LuminaStock v${st.latestVersion}`,
              'A new update is ready to download.'
            );
          }
        })
        .catch(() => {});
    }
  }, 8000);

  // Mention-spike check: first look shortly after launch, then hourly; at most one automatic check per UTC day.
  setTimeout(runAutoMentionSpikeCheck, 60000);
  mentionSpikeTimer = setInterval(runAutoMentionSpikeCheck, 60 * 60 * 1000);

  app.on('activate', () => {
    showMainWindow();
  });
});

app.on('window-all-closed', () => {
  const s = readSettings();
  if ((!s.closeToTray || !tray) && process.platform !== 'darwin') {
    app.quit();
  }
});

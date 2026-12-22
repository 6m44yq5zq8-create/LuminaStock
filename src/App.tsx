import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AccentPreset,
  AppearanceMode,
  AppSettings,
  BackupPayload,
  CandlePoint,
  ChartDrawing,
  ChartStyle,
  ColorScheme,
  CompareSeriesData,
  FavoriteStock,
  GlassMaterial,
  GlassTheme,
  JournalEntry,
  LanguageCode,
  MarketDataProviderId,
  NewsApiProvider,
  NewsProviderConfigSummary,
  PortfolioCurrency,
  PriceAdjustmentType,
  PriceAlert,
  ResolvedAppearance,
  SplitPaneConfig,
  StockIdentifier,
  StockNewsItem,
  StockPosition,
  StockQuote,
  StorageLocationInfo,
  Timeframe,
  TrendlinePoint,
  UpdateStatus,
  WatchlistGroup,
  WorkspaceViewMode,
} from '../shared/types';
import {
  buildCryptoIdentifier,
  isCryptoAsset,
  parseCryptoPair,
} from '../shared/cryptoUtils';
import { normalizeDrawingsMap } from '../shared/drawingUtils';
import { normalizeChartPeriod } from '../shared/timeframeUtils';
import {
  evaluatePriceAlert,
  formatAlertConditionSummary,
  isAlertArmed,
} from '../shared/alertUtils';
import { normalizeBrokerSymbol } from '../shared/symbolNormalizer';
import { getTranslations } from './i18n/extra';
import { formatPrice, mergeQuotesPreservingSparkline } from './utils/format';
import { computeQuantReport } from './utils/quant';
import {
  aggregateStockPosition,
  applyImportedPositions,
  makePositionKey,
  normalizeAccountName,
} from './utils/portfolioAnalytics';
import {
  evaluateFormulaSeries,
  type BacktestTrade,
  type CustomFormulaOverlay,
} from './utils/customScript';
import {
  INLINE_SIDEBAR_BREAKPOINT,
  clampSidebarRatio,
  computeWorkspaceLayout,
} from './utils/layoutMetrics';
import { api } from './services/api';
import { LiquidBackdrop } from './components/LiquidGlass';
import { TopBar, type CommandItem } from './components/TopBar';
import { MarketTickerBar } from './components/MarketTickerBar';
import { WatchlistSidebar } from './components/WatchlistSidebar';
import { WatchlistGrid } from './components/WatchlistGrid';
import { MarketHeatmap } from './components/MarketHeatmap';
import { MultiChartWorkspace } from './components/MultiChartWorkspace';
import { StockHeroHeader } from './components/StockHeroHeader';
import { StockChart } from './components/StockChart';
import { NewsPanel } from './components/NewsPanel';
import { QuantPanel } from './components/QuantPanel';
import { AlertsModal } from './components/AlertsModal';
import { PositionModal } from './components/PositionModal';
import { SettingsModal } from './components/SettingsModal';
import { BrokerSyncModal } from './components/BrokerSyncModal';
import { PortfolioAnalytics } from './components/PortfolioAnalytics';
import { UpdateModal } from './components/UpdateModal';
import { OnboardingModal } from './components/OnboardingModal';

const COMPARE_COLORS = ['#f59e0b', '#8b5cf6', '#06b6d4'];

const FALLBACK_SETTINGS: AppSettings = {
  language: 'en',
  appearance: 'system',
  theme: 'minimal-slate',
  glassMaterial: 'balanced',
  accentPreset: 'auto',
  colorScheme: 'us',
  dataSource: 'auto',
  refreshIntervalSec: 30,
  defaultChartStyle: 'candlestick',
  defaultTimeframe: 'DAY',
  closeToTray: true,
  launchAtLogin: false,
  startMinimized: false,
  globalHotkeyEnabled: true,
  baseCurrency: 'USD',
  privacyMode: false,
  autoCheckUpdates: true,
  onboardingCompleted: true,
  intradayDepth: 'standard',
};

const FALLBACK_STOCK: StockIdentifier = {
  id: 'US:AAPL',
  symbol: 'AAPL',
  yahooSymbol: 'AAPL',
  eastmoneySecid: '105.AAPL',
  name: 'Apple Inc.',
  market: 'US',
  exchange: 'NASDAQ',
  currency: 'USD',
  assetType: 'EQUITY',
};

export const App: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>(FALLBACK_SETTINGS);
  const [systemMode, setSystemMode] = useState<ResolvedAppearance>(() =>
    window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  );
  const [settingsReady, setSettingsReady] = useState(false);

  // Responsive viewport tracking (adapts cleanly across Windows/macOS/Linux half-screen & HiDPI screens)
  const [viewportSize, setViewportSize] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));
  const [sidebarOpen, setSidebarOpen] = useState(
    () => window.innerWidth >= INLINE_SIDEBAR_BREAKPOINT
  );
  const [dragSidebarPx, setDragSidebarPx] = useState<number | null>(null);
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);

  useEffect(() => {
    const onResize = () => {
      setViewportSize({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const [favorites, setFavorites] = useState<FavoriteStock[]>([]);
  const [groups, setGroups] = useState<WatchlistGroup[]>([]);
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [positions, setPositions] = useState<Record<string, StockPosition>>({});
  const [drawings, setDrawings] = useState<Record<string, ChartDrawing[]>>({});
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [recentStocks, setRecentStocks] = useState<StockIdentifier[]>([]);
  const [fxRates, setFxRates] = useState<Record<string, number>>({ USD: 1 });

  const [popularStocks, setPopularStocks] = useState<StockIdentifier[]>([]);
  const [indices, setIndices] = useState<StockQuote[]>([]);
  const [watchlistQuotes, setWatchlistQuotes] = useState<Record<string, StockQuote>>({});

  const [selectedStock, setSelectedStock] = useState<StockIdentifier>(FALLBACK_STOCK);
  const [activeQuote, setActiveQuote] = useState<StockQuote | null>(null);
  const [candles, setCandles] = useState<CandlePoint[]>([]);
  const [isIntraday, setIsIntraday] = useState(false);
  const [chartLoading, setChartLoading] = useState(true);
  const [chartError, setChartError] = useState<string | null>(null);

  // Multi-Chart Split Workspace state (2-Split & 4-Grid)
  const [splitPanes, setSplitPanes] = useState<SplitPaneConfig[]>([
    { stock: FALLBACK_STOCK, timeframe: 'DAY', style: 'candlestick' },
    { stock: FALLBACK_STOCK, timeframe: 'WEEK', style: 'area' },
    { stock: FALLBACK_STOCK, timeframe: 'DAY', style: 'candlestick' },
    { stock: FALLBACK_STOCK, timeframe: 'MONTH', style: 'heikin-ashi' },
  ]);
  const [activeSplitIdx, setActiveSplitIdx] = useState(0);

  const [compareStocks, setCompareStocks] = useState<StockIdentifier[]>([]);
  const [compareSeries, setCompareSeries] = useState<CompareSeriesData[]>([]);

  // Right context drawer: 'none' | 'news' | 'quant'
  const [rightPanel, setRightPanel] = useState<'none' | 'news' | 'quant'>('none');
  const [showPivots, setShowPivots] = useState(false);
  const [newsItems, setNewsItems] = useState<StockNewsItem[]>([]);
  const [newsLoading, setNewsLoading] = useState(false);
  const [newsError, setNewsError] = useState<string | null>(null);
  const [newsSource, setNewsSource] = useState<'builtin' | NewsApiProvider>('builtin');
  const [newsProviderSummary, setNewsProviderSummary] = useState<NewsProviderConfigSummary | null>(
    null
  );

  const [chartStyle, setChartStyle] = useState<ChartStyle>('candlestick');
  const [timeframe, setTimeframe] = useState<Timeframe>('DAY');
  const [viewMode, setViewMode] = useState<WorkspaceViewMode>('chart');
  const [isChartExpanded, setIsChartExpanded] = useState(false);

  const [miniWidgetOpen, setMiniWidgetOpen] = useState(false);
  const [alwaysOnTop, setAlwaysOnTop] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [positionOpen, setPositionOpen] = useState(false);
  const [brokerSyncOpen, setBrokerSyncOpen] = useState(false);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [storageInfo, setStorageInfo] = useState<StorageLocationInfo | null>(null);
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus>({
    stage: 'idle',
    currentVersion: '1.4.5',
  });
  const [activeCustomFormula, setActiveCustomFormula] = useState<string | null>(null);
  const [backtestTrades, setBacktestTrades] = useState<BacktestTrade[]>([]);
  const [showSignalsOnChart, setShowSignalsOnChart] = useState(true);
  const [chartCacheMeta, setChartCacheMeta] = useState<{
    fromCache: boolean;
    cacheStale: boolean;
    historyProvider?: MarketDataProviderId;
    hybridMerged?: boolean;
    adjustment?: PriceAdjustmentType;
  }>({
    fromCache: false,
    cacheStale: false,
  });
  const [toast, setToast] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const chartReqIdRef = useRef(0);
  const newsReqIdRef = useRef(0);
  const newsStockIdRef = useRef('');

  const resolvedMode: ResolvedAppearance =
    settings.appearance === 'system' ? systemMode : settings.appearance;

  const t = useMemo(() => getTranslations(settings.language), [settings.language]);

  const layout = useMemo(() => {
    const outerPad = viewportSize.width >= 640 ? 32 : 24;
    const approxContent = Math.max(320, viewportSize.width - outerPad);
    const activeRatio =
      dragSidebarPx !== null ? dragSidebarPx / approxContent : settings.sidebarRatio;
    return computeWorkspaceLayout({
      viewportWidth: viewportSize.width,
      viewportHeight: viewportSize.height,
      sidebarOpen,
      sidebarRatio: activeRatio,
      rightPanelOpen: rightPanel !== 'none',
      isChartExpanded,
    });
  }, [
    viewportSize.width,
    viewportSize.height,
    sidebarOpen,
    dragSidebarPx,
    settings.sidebarRatio,
    rightPanel,
    isChartExpanded,
  ]);

  const prevCompactRef = useRef(layout.isCompactScreen);
  useEffect(() => {
    if (prevCompactRef.current !== layout.isCompactScreen) {
      prevCompactRef.current = layout.isCompactScreen;
      setSidebarOpen(!layout.isCompactScreen);
    }
  }, [layout.isCompactScreen]);

  const quantReport = useMemo(
    () => computeQuantReport(candles, isIntraday, isCryptoAsset(selectedStock)),
    [candles, isIntraday, selectedStock]
  );

  const customOverlay = useMemo<CustomFormulaOverlay | null>(() => {
    if (!activeCustomFormula || candles.length === 0) return null;
    const res = evaluateFormulaSeries(activeCustomFormula, candles);
    if (!res.ok || res.points.length === 0) return null;
    return {
      label: activeCustomFormula.length > 24
        ? `${activeCustomFormula.slice(0, 22)}…`
        : activeCustomFormula,
      formula: activeCustomFormula,
      points: res.points,
    };
  }, [activeCustomFormula, candles]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 2800);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-mode', resolvedMode);
    document.documentElement.setAttribute('data-theme', settings.theme);
    document.documentElement.setAttribute('data-glass', settings.glassMaterial || 'balanced');
    document.documentElement.setAttribute('data-accent', settings.accentPreset || 'auto');
    document.documentElement.lang = settings.language;
  }, [
    resolvedMode,
    settings.theme,
    settings.glassMaterial,
    settings.accentPreset,
    settings.language,
  ]);

  const alertsRef = useRef<PriceAlert[]>(alerts);
  alertsRef.current = alerts;
  const viewModeRef = useRef<WorkspaceViewMode>(viewMode);
  viewModeRef.current = viewMode;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onMqChange = (e: MediaQueryListEvent) => setSystemMode(e.matches ? 'dark' : 'light');
    mq.addEventListener('change', onMqChange);

    const unsubNative = api.onSystemAppearanceChange((mode) => setSystemMode(mode));
    const unsubQuotes = api.onBackgroundQuotes((q) => {
      setWatchlistQuotes((prev) => mergeQuotesPreservingSparkline(prev, q));
    });
    const unsubAlerts = api.onAlertsUpdated((updated) => setAlerts(updated));
    const unsubSettings = api.onSettingsUpdated((updated) => setSettings(updated));
    const unsubSelect = api.onSelectStockFromSystem((st) => {
      setSelectedStock(st);
      setViewMode('chart');
    });
    const unsubUpdate = api.onUpdateStatus((st) => setUpdateStatus(st));
    api
      .getUpdateStatus()
      .then((st) => setUpdateStatus(st))
      .catch(() => {});

    return () => {
      mq.removeEventListener('change', onMqChange);
      unsubNative();
      unsubQuotes();
      unsubAlerts();
      unsubSettings();
      unsubSelect();
      unsubUpdate();
    };
  }, []);

  // Bootstrap persisted state
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [
          loadedSettings,
          loadedFavs,
          loadedGroups,
          loadedAlerts,
          loadedPositions,
          loadedDrawings,
          loadedJournal,
          loadedRecent,
          loadedPopular,
          maximized,
          sysMode,
          widgetVisible,
          fx,
          loadedStorageInfo,
          loadedNewsCfg,
        ] = await Promise.all([
          api.getSettings(),
          api.getFavorites(),
          api.getGroups(),
          api.getAlerts(),
          api.getPositions(),
          api.getDrawings(),
          api.getJournal(),
          api.getRecentStocks(),
          api.getPopularStocks(),
          api.windowIsMaximized(),
          api.getSystemAppearance(),
          api.isMiniWidgetOpen(),
          api.getFxRatesToUSD(),
          api.getStorageLocation().catch(() => null),
          api.getNewsProviderConfig?.().catch(() => null) ?? Promise.resolve(null),
        ]);
        if (!mounted) return;
        setSystemMode(sysMode);
        setSettings(loadedSettings);
        setStorageInfo(loadedStorageInfo);
        if (loadedNewsCfg) setNewsProviderSummary(loadedNewsCfg);
        if (loadedSettings.onboardingCompleted === false) {
          setViewMode('chart');
          setIsChartExpanded(false);
          if (window.innerWidth >= INLINE_SIDEBAR_BREAKPOINT) setSidebarOpen(true);
          setOnboardingOpen(true);
        }
        setChartStyle(loadedSettings.defaultChartStyle || 'candlestick');
        setTimeframe(normalizeChartPeriod(loadedSettings.defaultTimeframe).period);
        setFavorites(loadedFavs);
        setGroups(loadedGroups);
        setAlerts(loadedAlerts);
        setPositions(loadedPositions);
        setDrawings(normalizeDrawingsMap(loadedDrawings));
        setJournal(loadedJournal);
        setRecentStocks(loadedRecent);
        setPopularStocks(loadedPopular);
        setIsMaximized(maximized);
        setMiniWidgetOpen(widgetVisible);
        setFxRates(fx);

        const seedPool = loadedFavs.length >= 4 ? loadedFavs : [...loadedFavs, ...loadedPopular];
        if (seedPool.length > 0) {
          setSelectedStock(seedPool[0]);
        }
        const fallbackPanes: SplitPaneConfig[] =
          seedPool.length > 0
            ? [
                { stock: seedPool[0], timeframe: 'DAY', style: 'candlestick' },
                { stock: seedPool[1] || seedPool[0], timeframe: 'DAY', style: 'candlestick' },
                { stock: seedPool[2] || seedPool[0], timeframe: 'DAY', style: 'area' },
                { stock: seedPool[3] || seedPool[0], timeframe: 'DAY', style: 'heikin-ashi' },
              ]
            : [
                { stock: FALLBACK_STOCK, timeframe: 'DAY', style: 'candlestick' },
                { stock: FALLBACK_STOCK, timeframe: 'WEEK', style: 'area' },
                { stock: FALLBACK_STOCK, timeframe: 'DAY', style: 'candlestick' },
                { stock: FALLBACK_STOCK, timeframe: 'MONTH', style: 'heikin-ashi' },
              ];
        const savedPanes = loadedSettings.splitPanes;
        if (
          Array.isArray(savedPanes) &&
          savedPanes.length >= 2 &&
          savedPanes.every((p) => p && p.stock && p.stock.id && p.timeframe && p.style)
        ) {
          const hydrated: SplitPaneConfig[] = [0, 1, 2, 3].map((idx) => {
            const rawPane = savedPanes[idx] ?? fallbackPanes[idx];
            return {
              ...rawPane,
              timeframe: normalizeChartPeriod(rawPane.timeframe).period,
            };
          });
          setSplitPanes(hydrated);
        } else {
          setSplitPanes(fallbackPanes);
        }
        setSettingsReady(true);
      } catch {
        if (mounted) setSettingsReady(true);
      }
    })();

    const unsub = api.onWindowStateChange((max) => setIsMaximized(max));
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      api.saveSettings(next).catch(() => {});
      return next;
    });
  }, []);

  const updateSplitPanes = useCallback(
    (updater: (prev: SplitPaneConfig[]) => SplitPaneConfig[]) => {
      setSplitPanes((prev) => {
        const next = updater(prev);
        updateSettings({ splitPanes: next });
        return next;
      });
    },
    [updateSettings]
  );

  const reloadUserDataFromStore = useCallback(async () => {
    try {
      const [s, f, g, a, p, d, j] = await Promise.all([
        api.getSettings(),
        api.getFavorites(),
        api.getGroups(),
        api.getAlerts(),
        api.getPositions(),
        api.getDrawings(),
        api.getJournal(),
      ]);
      setSettings(s);
      setFavorites(f);
      setGroups(g);
      setAlerts(a);
      setPositions(p);
      setDrawings(d);
      setJournal(j);
    } catch {
      // ignore reload errors
    }
  }, []);

  const handleOpenStorageFolder = useCallback(async () => {
    await api.openStorageFolder();
  }, []);

  const handleChangeStorageFolder = useCallback(async () => {
    const res = await api.changeStorageLocation();
    if (res.info) setStorageInfo(res.info);
    if (res.changed) {
      await reloadUserDataFromStore();
      showToast(t.storageMovedToast);
    } else if (res.error) {
      showToast(res.error);
    }
  }, [reloadUserDataFromStore, showToast, t.storageMovedToast]);

  const handleResetStorageFolder = useCallback(async () => {
    const info = await api.resetStorageLocation();
    setStorageInfo(info);
    await reloadUserDataFromStore();
    showToast(t.storageResetToast);
  }, [reloadUserDataFromStore, showToast, t.storageResetToast]);

  const openOnboardingGuide = useCallback(() => {
    setViewMode('chart');
    setIsChartExpanded(false);
    if (window.innerWidth >= INLINE_SIDEBAR_BREAKPOINT) {
      setSidebarOpen(true);
    }
    setOnboardingOpen(true);
  }, []);

  const handleStartSidebarResize = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 || layout.isCompactScreen || isChartExpanded) return;
      e.preventDefault();
      const startX = e.clientX;
      const startWidth = layout.sidebarWidthPx;
      const { contentWidth, minSidebarPx, maxSidebarPx } = layout;
      let latestPx = startWidth;

      setIsResizingSidebar(true);
      setDragSidebarPx(startWidth);

      const prevCursor = document.body.style.cursor;
      const prevSelect = document.body.style.userSelect;
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';

      const onMove = (ev: PointerEvent) => {
        const nextPx = Math.max(
          minSidebarPx,
          Math.min(maxSidebarPx, Math.round(startWidth + (ev.clientX - startX)))
        );
        latestPx = nextPx;
        setDragSidebarPx(nextPx);
      };

      const finish = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
        document.body.style.cursor = prevCursor;
        document.body.style.userSelect = prevSelect;
        setIsResizingSidebar(false);
        setDragSidebarPx(null);
        updateSettings({
          sidebarRatio: clampSidebarRatio(latestPx, contentWidth, minSidebarPx, maxSidebarPx),
        });
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
    },
    [layout, isChartExpanded, updateSettings]
  );

  const handleResetSidebarRatio = useCallback(() => {
    updateSettings({ sidebarRatio: undefined });
    showToast(t.resizeSidebarResetToast);
  }, [updateSettings, showToast, t.resizeSidebarResetToast]);

  const handleResizerKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const step = e.shiftKey ? 40 : 16;
        const delta = e.key === 'ArrowLeft' ? -step : step;
        const nextPx = Math.max(
          layout.minSidebarPx,
          Math.min(layout.maxSidebarPx, layout.sidebarWidthPx + delta)
        );
        updateSettings({
          sidebarRatio: clampSidebarRatio(
            nextPx,
            layout.contentWidth,
            layout.minSidebarPx,
            layout.maxSidebarPx
          ),
        });
      } else if (e.key === 'Enter' || e.key === '0') {
        e.preventDefault();
        handleResetSidebarRatio();
      }
    },
    [layout, updateSettings, handleResetSidebarRatio]
  );

  const handleFinishOnboarding = useCallback(() => {
    setOnboardingOpen(false);
    updateSettings({ onboardingCompleted: true });
  }, [updateSettings]);

  const evaluateAlerts = useCallback(
    (quoteMap: Record<string, StockQuote>) => {
      setAlerts((prev) => {
        let changed = false;
        const nowMs = Date.now();
        const next = prev.map((al) => {
          const q = quoteMap[al.stockId];
          const res = evaluatePriceAlert(al, q, nowMs);
          if (res.hit && q) {
            changed = true;
            const condSummary = formatAlertConditionSummary(al, (v) => formatPrice(v, al.currency));
            const pctStr = Number.isFinite(q.changePercent)
              ? ` ${q.changePercent >= 0 ? '+' : ''}${q.changePercent.toFixed(2)}%`
              : '';
            const body = `${al.symbol} ${formatPrice(q.price, q.currency)}${pctStr} (${condSummary})`;
            api.notifyDesktop(t.alertHitTitle, body).catch(() => {});
            showToast(`${t.alertHitTitle}: ${body}`);
            return res.updatedAlert;
          }
          return al;
        });
        if (changed) {
          api.saveAlerts(next).catch(() => {});
          return next;
        }
        return prev;
      });
    },
    [t.alertHitTitle, showToast]
  );

  const activeIntradayDepth =
    timeframe === '15m' || timeframe === '1H' ? settings.intradayDepth ?? 'standard' : 'standard';

  const fetchSelectedChart = useCallback(
    async (silent = false, forceRefresh = false) => {
      const reqId = ++chartReqIdRef.current;
      if (!silent) {
        setChartLoading(true);
        setChartError(null);
      }
      try {
        const res = await api.getChartData(
          selectedStock,
          timeframe,
          settings.dataSource,
          forceRefresh
        );
        if (reqId !== chartReqIdRef.current) return;
        setCandles(res.candles);
        setActiveQuote(res.quote);
        setIsIntraday(res.isIntraday);
        setChartCacheMeta({
          fromCache: Boolean(res.fromCache),
          cacheStale: Boolean(res.cacheStale),
          historyProvider: res.historyProvider,
          hybridMerged: Boolean(res.hybridMerged),
          adjustment: res.adjustment,
        });
        setChartError(null);
        setWatchlistQuotes((prev) =>
          mergeQuotesPreservingSparkline(prev, { [selectedStock.id]: res.quote })
        );
        evaluateAlerts({ [selectedStock.id]: res.quote });
      } catch (err: any) {
        if (reqId !== chartReqIdRef.current) return;
        setChartError(err?.message || 'Network error');
      } finally {
        if (reqId === chartReqIdRef.current) {
          setChartLoading(false);
        }
      }
    },
    [selectedStock, timeframe, settings.dataSource, activeIntradayDepth, evaluateAlerts]
  );

  useEffect(() => {
    if (!settingsReady) return;
    fetchSelectedChart(false);
  }, [settingsReady, fetchSelectedChart]);

  // Comparison series loader
  useEffect(() => {
    if (!settingsReady || compareStocks.length === 0) {
      setCompareSeries([]);
      return;
    }
    let cancelled = false;
    (async () => {
      const results = await Promise.allSettled(
        compareStocks.map((st, idx) =>
          api.getChartData(st, timeframe, settings.dataSource).then((res) => {
            const first = res.candles[0]?.open || res.candles[0]?.close || 0;
            const last = res.candles[res.candles.length - 1]?.close || 0;
            const pct = first > 0 ? ((last - first) / first) * 100 : 0;
            return {
              stock: st,
              color: COMPARE_COLORS[idx % COMPARE_COLORS.length],
              candles: res.candles,
              periodChangePct: pct,
            } as CompareSeriesData;
          })
        )
      );
      if (cancelled) return;
      const valid = results
        .filter((r): r is PromiseFulfilledResult<CompareSeriesData> => r.status === 'fulfilled')
        .map((r) => r.value);
      setCompareSeries(valid);
    })();
    return () => {
      cancelled = true;
    };
  }, [settingsReady, compareStocks, timeframe, settings.dataSource, activeIntradayDepth]);

  const fetchNews = useCallback(
    async (manualRefresh = false) => {
      const reqId = ++newsReqIdRef.current;
      const sameStock = newsStockIdRef.current === selectedStock.id;
      if (!sameStock) {
        newsStockIdRef.current = selectedStock.id;
        setNewsItems([]);
        setNewsError(null);
      }
      setNewsLoading(true);
      try {
        if (api.fetchStockNews) {
          const res = await api.fetchStockNews(selectedStock, settings.language, manualRefresh);
          if (reqId !== newsReqIdRef.current) return;
          setNewsSource(res.source);
          if (res.errorCode) {
            const errText =
              res.errorCode === 'rate-limited'
                ? t.newsErrRateLimited
                : res.errorCode === 'auth'
                ? t.newsErrAuth
                : res.errorCode === 'timeout'
                ? t.newsErrTimeout
                : res.errorCode === 'invalid-config'
                ? t.newsErrInvalidConfig
                : t.newsErrNetwork;
            setNewsError(errText);
            if (res.items.length > 0) {
              setNewsItems(res.items);
            } else if (!res.preservePrevious || !sameStock) {
              setNewsItems([]);
            }
          } else {
            setNewsError(null);
            setNewsItems(res.items);
          }
        } else {
          const items = await api.getStockNews(selectedStock, settings.language);
          if (reqId !== newsReqIdRef.current) return;
          setNewsSource('builtin');
          setNewsError(null);
          setNewsItems(items);
        }
      } catch {
        if (reqId !== newsReqIdRef.current) return;
        setNewsError(t.newsErrNetwork);
        if (!sameStock) {
          setNewsItems([]);
        }
      } finally {
        if (reqId === newsReqIdRef.current) {
          setNewsLoading(false);
        }
      }
    },
    [
      selectedStock,
      settings.language,
      t.newsErrRateLimited,
      t.newsErrAuth,
      t.newsErrTimeout,
      t.newsErrInvalidConfig,
      t.newsErrNetwork,
    ]
  );

  useEffect(() => {
    if (rightPanel !== 'news' || !settingsReady) return;
    fetchNews(false);
  }, [rightPanel, settingsReady, fetchNews]);

  const refreshWatchlistAndIndices = useCallback(
    async (extraStocks?: StockIdentifier[]) => {
      setIsRefreshing(true);
      try {
        const lookupMap = new Map<string, StockIdentifier>();
        for (const p of popularStocks) lookupMap.set(p.id, p);
        for (const r of recentStocks) lookupMap.set(r.id, r);
        for (const f of favorites) lookupMap.set(f.id, f);
        for (const pos of Object.values(positions)) {
          if (pos?.stockSnapshot) lookupMap.set(pos.stockId, pos.stockSnapshot);
        }

        const stockMap = new Map<string, StockIdentifier>();
        for (const f of favorites) stockMap.set(f.id, f);
        for (const pos of Object.values(positions)) {
          if (pos?.shares > 0 && pos.stockSnapshot) {
            stockMap.set(pos.stockId, pos.stockSnapshot);
          }
        }
        if (extraStocks) {
          for (const st of extraStocks) stockMap.set(st.id, st);
        }
        if (viewMode === 'heatmap') {
          for (const p of popularStocks) {
            stockMap.set(p.id, p);
          }
        }
        for (const al of alertsRef.current) {
          if (!al.enabled || al.triggered) continue;
          if (stockMap.has(al.stockId)) continue;
          const known = lookupMap.get(al.stockId);
          if (known) {
            stockMap.set(al.stockId, known);
            continue;
          }
          if (al.stockSnapshot) {
            stockMap.set(al.stockId, al.stockSnapshot);
            continue;
          }
          const colonIdx = al.stockId.indexOf(':');
          const hintMarket = colonIdx > 0 ? al.stockId.slice(0, colonIdx) : undefined;
          const rawSym = colonIdx > 0 ? al.stockId.slice(colonIdx + 1) : al.symbol;
          if (hintMarket === 'GLOBAL') {
            const cryptoParsed = parseCryptoPair(rawSym || al.symbol, {
              allowBareCatalog: true,
            });
            if (cryptoParsed) {
              const built = buildCryptoIdentifier(
                cryptoParsed.base,
                cryptoParsed.currency,
                al.name
              );
              stockMap.set(al.stockId, {
                ...built,
                id: al.stockId,
                currency: al.currency || built.currency,
              });
            } else {
              stockMap.set(al.stockId, {
                id: al.stockId,
                symbol: al.symbol,
                yahooSymbol: al.symbol,
                name: al.name,
                market: 'GLOBAL',
                exchange: 'INDEX',
                currency: al.currency || 'USD',
              });
            }
          } else {
            const normalized = normalizeBrokerSymbol(
              rawSym || al.symbol,
              hintMarket,
              undefined,
              al.currency,
              al.name
            );
            stockMap.set(al.stockId, { ...normalized, id: al.stockId });
          }
        }
        const batchTargets = [...stockMap.values()];

        const [batch, idxList] = await Promise.all([
          batchTargets.length > 0
            ? api.getBatchQuotes(batchTargets, settings.dataSource)
            : Promise.resolve({} as Record<string, StockQuote>),
          api.getMarketIndices(settings.dataSource),
        ]);
        setWatchlistQuotes((prev) => mergeQuotesPreservingSparkline(prev, batch));
        setIndices(idxList);
        evaluateAlerts(batch);
      } catch {
        // ignore transient network failure
      } finally {
        setIsRefreshing(false);
      }
    },
    [favorites, positions, popularStocks, recentStocks, viewMode, settings.dataSource, evaluateAlerts]
  );

  useEffect(() => {
    if (!settingsReady) return;
    refreshWatchlistAndIndices();
  }, [settingsReady, refreshWatchlistAndIndices]);

  useEffect(() => {
    if (!settingsReady || settings.refreshIntervalSec <= 0) return;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      refreshWatchlistAndIndices();
      if (viewModeRef.current === 'chart') {
        fetchSelectedChart(true);
      }
    }, settings.refreshIntervalSec * 1000);
    return () => clearInterval(timer);
  }, [settingsReady, settings.refreshIntervalSec, refreshWatchlistAndIndices, fetchSelectedChart]);

  const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.id)), [favorites]);

  const toggleFavorite = useCallback((stock: StockIdentifier) => {
    setFavorites((prev) => {
      const exists = prev.some((f) => f.id === stock.id);
      const next: FavoriteStock[] = exists
        ? prev.filter((f) => f.id !== stock.id)
        : [{ ...stock, addedAt: Date.now(), pinned: false, groupIds: [] }, ...prev];
      api.saveFavorites(next).catch(() => {});
      return next;
    });
  }, []);

  const removeFavorite = useCallback((id: string) => {
    setFavorites((prev) => {
      const next = prev.filter((f) => f.id !== id);
      api.saveFavorites(next).catch(() => {});
      return next;
    });
  }, []);

  const togglePinFavorite = useCallback((id: string) => {
    setFavorites((prev) => {
      const next = prev.map((f) => (f.id === id ? { ...f, pinned: !f.pinned } : f));
      api.saveFavorites(next).catch(() => {});
      return next;
    });
  }, []);

  const handleCreateGroup = useCallback((name: string) => {
    setGroups((prev) => {
      const next: WatchlistGroup[] = [
        ...prev,
        { id: `grp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, name, createdAt: Date.now() },
      ];
      api.saveGroups(next).catch(() => {});
      return next;
    });
  }, []);

  const handleDeleteGroup = useCallback((groupId: string) => {
    setGroups((prev) => {
      const next = prev.filter((g) => g.id !== groupId);
      api.saveGroups(next).catch(() => {});
      return next;
    });
    setFavorites((prev) => {
      const next = prev.map((f) =>
        f.groupIds?.includes(groupId)
          ? { ...f, groupIds: f.groupIds.filter((id) => id !== groupId) }
          : f
      );
      api.saveFavorites(next).catch(() => {});
      return next;
    });
  }, []);

  const handleToggleFavoriteGroup = useCallback((stockId: string, groupId: string) => {
    setFavorites((prev) => {
      const next = prev.map((f) => {
        if (f.id !== stockId) return f;
        const cur = f.groupIds || [];
        const updated = cur.includes(groupId)
          ? cur.filter((id) => id !== groupId)
          : [...cur, groupId];
        return { ...f, groupIds: updated };
      });
      api.saveFavorites(next).catch(() => {});
      return next;
    });
  }, []);

  // Selecting a stock updates focused split pane when in Split mode, or main chart otherwise!
  const handleSelectStock = useCallback(
    (stock: StockIdentifier) => {
      if (layout.isCompactScreen) setSidebarOpen(false);

      setRecentStocks((prev) => {
        const next = [stock, ...prev.filter((x) => x.id !== stock.id)].slice(0, 10);
        api.saveRecentStocks(next).catch(() => {});
        return next;
      });

      if (viewMode === 'split-2' || viewMode === 'split-4') {
        updateSplitPanes((prev) =>
          prev.map((p, idx) => (idx === activeSplitIdx ? { ...p, stock } : p))
        );
        return;
      }

      setSelectedStock(stock);
      setCompareStocks((prev) => prev.filter((c) => c.id !== stock.id));
      setViewMode('chart');
    },
    [viewMode, activeSplitIdx, layout.isCompactScreen, updateSplitPanes]
  );

  // Custom chart drawings CRUD (horizontal levels + trendlines)
  const handleAddCustomLine = useCallback(
    (price: number) => {
      setDrawings((prev) => {
        const list = prev[selectedStock.id] || [];
        const nextList: ChartDrawing[] = [
          ...list,
          {
            id: `ln_${Date.now()}`,
            stockId: selectedStock.id,
            type: 'horizontal',
            price,
            color: '#8b5cf6',
            createdAt: Date.now(),
          },
        ];
        const next = { ...prev, [selectedStock.id]: nextList };
        api.saveDrawings(next).catch(() => {});
        return next;
      });
    },
    [selectedStock.id]
  );

  const handleAddTrendline = useCallback(
    (start: TrendlinePoint, end: TrendlinePoint) => {
      setDrawings((prev) => {
        const list = prev[selectedStock.id] || [];
        const nextList: ChartDrawing[] = [
          ...list,
          {
            id: `tl_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            stockId: selectedStock.id,
            type: 'trendline',
            start,
            end,
            color: '#0ea5e9',
            createdAt: Date.now(),
          },
        ];
        const next = { ...prev, [selectedStock.id]: nextList };
        api.saveDrawings(next).catch(() => {});
        return next;
      });
    },
    [selectedStock.id]
  );

  const handleDeleteDrawing = useCallback(
    (drawingId: string) => {
      setDrawings((prev) => {
        const list = prev[selectedStock.id] || [];
        const nextList = list.filter((d) => d.id !== drawingId);
        const next = { ...prev };
        if (nextList.length > 0) {
          next[selectedStock.id] = nextList;
        } else {
          delete next[selectedStock.id];
        }
        api.saveDrawings(next).catch(() => {});
        return next;
      });
    },
    [selectedStock.id]
  );

  const handleClearCustomLines = useCallback(() => {
    setDrawings((prev) => {
      const next = { ...prev };
      delete next[selectedStock.id];
      api.saveDrawings(next).catch(() => {});
      return next;
    });
  }, [selectedStock.id]);

  // Alerts CRUD
  const handleCreateAlert = useCallback(
    (payload: Omit<PriceAlert, 'id' | 'createdAt' | 'triggered'>) => {
      setAlerts((prev) => {
        const next: PriceAlert[] = [
          {
            ...payload,
            id: `al_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            triggered: false,
            createdAt: Date.now(),
          },
          ...prev,
        ];
        api.saveAlerts(next).catch(() => {});
        return next;
      });
      showToast(t.alertCreated);
    },
    [showToast, t.alertCreated]
  );

  const handleDeleteAlert = useCallback((id: string) => {
    setAlerts((prev) => {
      const next = prev.filter((a) => a.id !== id);
      api.saveAlerts(next).catch(() => {});
      return next;
    });
  }, []);

  const handleRearmAlert = useCallback((id: string) => {
    setAlerts((prev) => {
      const next = prev.map((a) =>
        a.id === id
          ? {
              ...a,
              triggered: false,
              enabled: true,
              triggeredAt: undefined,
              lastTriggeredDate: undefined,
            }
          : a
      );
      api.saveAlerts(next).catch(() => {});
      return next;
    });
  }, []);

  const handleToggleAlert = useCallback((id: string) => {
    setAlerts((prev) => {
      const next = prev.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a));
      api.saveAlerts(next).catch(() => {});
      return next;
    });
  }, []);

  const handleSavePosition = useCallback(
    (shares: number, avgCost: number, accountName?: string, editingKey?: string) => {
      const acct = normalizeAccountName(accountName);
      const nextKey = makePositionKey(selectedStock.id, acct);
      setPositions((prev) => {
        const next: Record<string, StockPosition> = { ...prev };
        if (editingKey && editingKey !== nextKey) {
          delete next[editingKey];
        }
        next[nextKey] = {
          stockId: selectedStock.id,
          shares,
          avgCost,
          updatedAt: Date.now(),
          accountName: acct,
          source: 'manual',
          stockSnapshot: selectedStock,
        };
        api.savePositions(next).catch(() => {});
        return next;
      });
    },
    [selectedStock]
  );

  const handleApplyImportedPositions = useCallback(
    (
      importedPositions: StockPosition[],
      importedStocks: StockIdentifier[],
      mode: 'merge' | 'replace',
      replaceAccountName?: string
    ) => {
      if (mode === 'replace' && importedPositions.length === 0) {
        showToast(t.syncEmptyPreserved);
        return;
      }

      setPositions((prev) => {
        const next = applyImportedPositions(
          prev,
          importedPositions,
          mode,
          replaceAccountName
        );
        api.savePositions(next).catch(() => {});
        return next;
      });

      refreshWatchlistAndIndices(importedStocks);
      showToast(`${t.syncSuccess}: ${importedPositions.length}`);
    },
    [refreshWatchlistAndIndices, showToast, t.syncSuccess, t.syncEmptyPreserved]
  );

  const handleAddJournalEntry = useCallback(
    (entry: Omit<JournalEntry, 'id' | 'createdAt'>) => {
      const full: JournalEntry = {
        ...entry,
        id: `jrn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: Date.now(),
      };
      setJournal((prev) => {
        const next = [full, ...prev];
        api.saveJournal(next).catch(() => {});
        return next;
      });
    },
    []
  );

  const handleDeleteJournalEntry = useCallback((id: string) => {
    setJournal((prev) => {
      const next = prev.filter((e) => e.id !== id);
      api.saveJournal(next).catch(() => {});
      return next;
    });
  }, []);

  const handleClearPosition = useCallback(
    (positionKey?: string) => {
      setPositions((prev) => {
        const next = { ...prev };
        if (positionKey) {
          delete next[positionKey];
        } else {
          for (const [k, p] of Object.entries(next)) {
            if (k === selectedStock.id || p?.stockId === selectedStock.id) {
              delete next[k];
            }
          }
        }
        api.savePositions(next).catch(() => {});
        return next;
      });
    },
    [selectedStock.id]
  );

  const handleAddCompare = useCallback(
    (st: StockIdentifier) => {
      if (st.id === selectedStock.id) return;
      setCompareStocks((prev) => {
        if (prev.length >= 3 || prev.some((c) => c.id === st.id)) return prev;
        return [...prev, st];
      });
    },
    [selectedStock.id]
  );

  const handleRemoveCompare = useCallback((stockId: string) => {
    setCompareStocks((prev) => prev.filter((c) => c.id !== stockId));
  }, []);

  const handleChartStyleChange = useCallback(
    (style: ChartStyle) => {
      setChartStyle(style);
      updateSettings({ defaultChartStyle: style });
    },
    [updateSettings]
  );

  const handleTimeframeChange = useCallback(
    (tf: Timeframe) => {
      setTimeframe(tf);
      updateSettings({ defaultTimeframe: tf });
    },
    [updateSettings]
  );

  const handleToggleMiniWidget = useCallback(async () => {
    const isOpen = await api.toggleMiniWidget();
    setMiniWidgetOpen(isOpen);
  }, []);

  const handleToggleAlwaysOnTop = useCallback(async () => {
    const next = await api.windowSetAlwaysOnTop(!alwaysOnTop);
    setAlwaysOnTop(next);
  }, [alwaysOnTop]);

  const handleRefreshAll = useCallback(() => {
    refreshWatchlistAndIndices();
    fetchSelectedChart(false, true);
    if (rightPanel === 'news') fetchNews();
  }, [refreshWatchlistAndIndices, fetchSelectedChart, rightPanel, fetchNews]);

  const handleExportPng = useCallback(
    async (dataUrl: string) => {
      try {
        const defaultName = `${selectedStock.symbol}-${timeframe}-${chartStyle}.png`;
        const res = await api.saveChartImage(dataUrl, defaultName);
        if (res.saved) showToast(t.exportedPng);
      } catch {
        // ignore cancel
      }
    },
    [selectedStock.symbol, timeframe, chartStyle, showToast, t.exportedPng]
  );

  const handleExportCsv = useCallback(async () => {
    if (candles.length === 0) return;
    const header = 'DateTime,Open,High,Low,Close,Volume';
    const rows = candles.map((c) => {
      const iso = new Date(c.time * 1000).toISOString().replace('T', ' ').slice(0, isIntraday ? 16 : 10);
      return `${iso},${c.open},${c.high},${c.low},${c.close},${c.volume}`;
    });
    const csv = [header, ...rows].join('\r\n');
    const res = await api.exportCsvFile(csv, `${selectedStock.symbol}-${timeframe}.csv`);
    if (res.saved) showToast(t.exportedCsv);
  }, [candles, isIntraday, selectedStock.symbol, timeframe, showToast, t.exportedCsv]);

  const handleExportBackup = useCallback(async () => {
    const payload: BackupPayload = {
      version: 2,
      exportedAt: Date.now(),
      favorites,
      groups,
      positions,
      alerts,
      journal,
      settings,
    };
    const res = await api.exportBackupJson(JSON.stringify(payload, null, 2));
    if (res.saved) showToast(t.backupExported);
  }, [favorites, groups, positions, alerts, journal, settings, showToast, t.backupExported]);

  const handleImportBackup = useCallback(async () => {
    try {
      const res = await api.importBackupJson();
      if (!res.loaded || !res.content) return;
      const parsed = JSON.parse(res.content) as Partial<BackupPayload>;
      if (!Array.isArray(parsed.favorites)) {
        showToast(t.backupInvalid);
        return;
      }
      setFavorites(parsed.favorites);
      api.saveFavorites(parsed.favorites).catch(() => {});
      if (Array.isArray(parsed.groups)) {
        setGroups(parsed.groups);
        api.saveGroups(parsed.groups).catch(() => {});
      }
      if (parsed.positions && typeof parsed.positions === 'object') {
        setPositions(parsed.positions);
        api.savePositions(parsed.positions).catch(() => {});
      }
      if (Array.isArray(parsed.alerts)) {
        setAlerts(parsed.alerts);
        api.saveAlerts(parsed.alerts).catch(() => {});
      }
      if (Array.isArray(parsed.journal)) {
        setJournal(parsed.journal);
        api.saveJournal(parsed.journal).catch(() => {});
      }
      if (parsed.settings) {
        updateSettings(parsed.settings);
      }
      showToast(t.backupImported);
    } catch {
      showToast(t.backupInvalid);
    }
  }, [updateSettings, showToast, t.backupImported, t.backupInvalid]);

  const stocksMap = useMemo(() => {
    const m = new Map<string, StockIdentifier>();
    for (const p of popularStocks) m.set(p.id, p);
    for (const r of recentStocks) m.set(r.id, r);
    for (const f of favorites) m.set(f.id, f);
    for (const pos of Object.values(positions)) {
      if (pos?.stockSnapshot) m.set(pos.stockId, pos.stockSnapshot);
    }
    m.set(selectedStock.id, selectedStock);
    return m;
  }, [popularStocks, recentStocks, favorites, positions, selectedStock]);

  const commands = useMemo<CommandItem[]>(
    () => [
      { id: 'portfolio', label: t.portfolioXray, run: () => setViewMode('portfolio') },
      { id: 'broker-sync', label: t.brokerSync, run: () => setBrokerSyncOpen(true) },
      { id: 'split2', label: t.layoutSplit2, run: () => setViewMode('split-2') },
      { id: 'split4', label: t.layoutSplit4, run: () => setViewMode('split-4') },
      { id: 'heatmap', label: t.heatmap, run: () => setViewMode('heatmap') },
      { id: 'overview', label: t.watchlistOverview, run: () => setViewMode('grid') },
      {
        id: 'quant',
        label: t.quantAnalysis,
        run: () => {
          setViewMode('chart');
          setRightPanel((p) => (p === 'quant' ? 'none' : 'quant'));
        },
      },
      {
        id: 'news',
        label: t.news,
        run: () => {
          setViewMode('chart');
          setRightPanel((p) => (p === 'news' ? 'none' : 'news'));
        },
      },
      {
        id: 'sidebar',
        label: t.toggleSidebar,
        shortcut: api?.platform === 'darwin' ? '⌘B' : 'Ctrl+B',
        run: () => setSidebarOpen((o) => !o),
      },
      {
        id: 'widget',
        label: t.miniWidget,
        shortcut: api?.platform === 'darwin' ? '⌥⇧M' : 'Alt+Shift+M',
        run: handleToggleMiniWidget,
      },
      {
        id: 'privacy',
        label: t.privacyMode,
        run: () => updateSettings({ privacyMode: !settings.privacyMode }),
      },
      { id: 'alerts', label: t.alerts, run: () => setAlertsOpen(true) },
      { id: 'position', label: t.position, run: () => setPositionOpen(true) },
      { id: 'csv', label: t.exportCsv, run: handleExportCsv },
      {
        id: 'mode',
        label: `${t.appearance}: ${
          resolvedMode === 'light' ? t.appearances.dark : t.appearances.light
        }`,
        run: () => updateSettings({ appearance: resolvedMode === 'light' ? 'dark' : 'light' }),
      },
      { id: 'settings', label: t.settings, run: () => setSettingsOpen(true) },
      { id: 'updates', label: t.checkForUpdates, run: () => setUpdateModalOpen(true) },
      { id: 'guide', label: t.replayGuide, run: openOnboardingGuide },
    ],
    [
      t,
      resolvedMode,
      settings.privacyMode,
      handleToggleMiniWidget,
      handleExportCsv,
      updateSettings,
      openOnboardingGuide,
    ]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidebarOpen((o) => !o);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        toggleFavorite(selectedStock);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        handleRefreshAll();
      } else if (e.key === 'Escape') {
        if (isChartExpanded) {
          setIsChartExpanded(false);
        } else if (rightPanel !== 'none') {
          setRightPanel('none');
        } else if (layout.isCompactScreen && sidebarOpen) {
          setSidebarOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedStock,
    toggleFavorite,
    handleRefreshAll,
    isChartExpanded,
    rightPanel,
    layout.isCompactScreen,
    sidebarOpen,
  ]);

  const displayedQuote =
    activeQuote?.id === selectedStock.id
      ? activeQuote
      : watchlistQuotes[selectedStock.id] ?? activeQuote;

  const selectedStockPosition = useMemo(
    () => aggregateStockPosition(positions, selectedStock.id),
    [positions, selectedStock.id]
  );

  const selectedStockPositionsList = useMemo(
    () =>
      Object.entries(positions)
        .filter(([, p]) => p && p.stockId === selectedStock.id && p.shares > 0 && p.avgCost > 0)
        .map(([key, position]) => ({ key, position })),
    [positions, selectedStock.id]
  );

  const activeAlertsForStock = useMemo(
    () => alerts.filter((a) => a.stockId === selectedStock.id && isAlertArmed(a)),
    [alerts, selectedStock.id]
  );

  const activeAlertsCount = useMemo(
    () => alerts.filter((a) => isAlertArmed(a)).length,
    [alerts]
  );

  const triggeredAlertsCount = useMemo(
    () => alerts.filter((a) => a.triggered).length,
    [alerts]
  );

  const sidebarNode = (
    <WatchlistSidebar
      favorites={favorites}
      groups={groups}
      quotes={watchlistQuotes}
      positions={positions}
      alerts={alerts}
      selectedId={
        viewMode === 'split-2' || viewMode === 'split-4'
          ? splitPanes[activeSplitIdx]?.stock.id || selectedStock.id
          : selectedStock.id
      }
      popularStocks={popularStocks}
      colorScheme={settings.colorScheme}
      resolvedMode={resolvedMode}
      viewMode={viewMode}
      panelWidth={layout.isCompactScreen ? 292 : layout.sidebarWidthPx}
      compactVertical={layout.isShortViewport}
      t={t}
      onSelectStock={handleSelectStock}
      onRemoveFavorite={removeFavorite}
      onTogglePin={togglePinFavorite}
      onCreateGroup={handleCreateGroup}
      onDeleteGroup={handleDeleteGroup}
      onToggleFavoriteGroup={handleToggleFavoriteGroup}
      onChangeViewMode={(m) => {
        setViewMode(m);
        if (layout.isCompactScreen) setSidebarOpen(false);
      }}
    />
  );

  return (
    <div className="relative h-screen w-screen flex flex-col overflow-hidden">
      <LiquidBackdrop theme={settings.theme} />

      <TopBar
        t={t}
        language={settings.language}
        appearance={settings.appearance}
        resolvedMode={resolvedMode}
        theme={settings.theme}
        glassMaterial={settings.glassMaterial || 'balanced'}
        accentPreset={settings.accentPreset || 'auto'}
        colorScheme={settings.colorScheme}
        dataSource={settings.dataSource}
        privacyMode={settings.privacyMode}
        miniWidgetOpen={miniWidgetOpen}
        sidebarOpen={sidebarOpen}
        viewportWidth={viewportSize.width}
        compactVertical={layout.isShortViewport}
        popularStocks={popularStocks}
        recentStocks={recentStocks}
        favoriteIds={favoriteIds}
        activeAlertsCount={activeAlertsCount}
        triggeredAlertsCount={triggeredAlertsCount}
        alwaysOnTop={alwaysOnTop}
        isMaximized={isMaximized}
        isRefreshing={isRefreshing}
        updateStatus={updateStatus}
        commands={commands}
        searchInputRef={searchInputRef}
        onSelectStock={handleSelectStock}
        onToggleFavorite={toggleFavorite}
        onLanguageChange={(lang: LanguageCode) => updateSettings({ language: lang })}
        onAppearanceChange={(appearance: AppearanceMode) => updateSettings({ appearance })}
        onThemeChange={(theme: GlassTheme) => updateSettings({ theme })}
        onGlassMaterialChange={(glassMaterial: GlassMaterial) => updateSettings({ glassMaterial })}
        onAccentPresetChange={(accentPreset: AccentPreset) => updateSettings({ accentPreset })}
        onColorSchemeChange={(colorScheme: ColorScheme) => updateSettings({ colorScheme })}
        onTogglePrivacy={() => updateSettings({ privacyMode: !settings.privacyMode })}
        onToggleMiniWidget={handleToggleMiniWidget}
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
        onToggleAlwaysOnTop={handleToggleAlwaysOnTop}
        onOpenAlerts={() => setAlertsOpen(true)}
        onRefreshAll={handleRefreshAll}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenUpdateModal={() => setUpdateModalOpen(true)}
      />

      {!isChartExpanded && (
        <MarketTickerBar
          indices={indices}
          colorScheme={settings.colorScheme}
          resolvedMode={resolvedMode}
          compactVertical={layout.isShortViewport}
          t={t}
          onSelectIndex={handleSelectStock}
        />
      )}

      <main className="relative z-10 flex-1 min-h-0 flex gap-0 px-3 sm:px-4 pb-3 sm:pb-4 pt-1 overflow-hidden">
        {/* Desktop Inline Watchlist Sidebar (adjustable ratio + smooth animated collapse) */}
        {!isChartExpanded && !layout.isCompactScreen && (
          <aside
            className={`${isResizingSidebar ? '' : 'transition-sidebar'} shrink-0 min-h-0 overflow-hidden ${
              sidebarOpen
                ? 'opacity-100 translate-x-0'
                : 'opacity-0 -translate-x-3 pointer-events-none'
            }`}
            style={{ width: sidebarOpen ? `${layout.sidebarWidthPx}px` : '0px' }}
            aria-hidden={!sidebarOpen}
          >
            <div className="w-full h-full min-h-0">{sidebarNode}</div>
          </aside>
        )}

        {/* Draggable Liquid Glass Resizer between Sidebar & Workspace */}
        {!isChartExpanded && !layout.isCompactScreen && sidebarOpen && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-valuemin={layout.minSidebarPx}
            aria-valuemax={layout.maxSidebarPx}
            aria-valuenow={layout.sidebarWidthPx}
            aria-label={t.resizeSidebarHint}
            title={t.resizeSidebarHint}
            data-testid="sidebar-resizer"
            data-dragging={isResizingSidebar ? 'true' : 'false'}
            tabIndex={0}
            onPointerDown={handleStartSidebarResize}
            onDoubleClick={handleResetSidebarRatio}
            onKeyDown={handleResizerKeyDown}
            className="app-no-drag sidebar-resizer-handle"
          >
            <div className="sidebar-resizer-pill" />
            {isResizingSidebar && (
              <div className="pointer-events-none absolute top-3 left-3.5 z-50 px-2.5 py-1 rounded-full liquid-popover text-[10.5px] font-num font-semibold text-[var(--text-primary)] whitespace-nowrap animate-fade-scale">
                {layout.sidebarRatioPct}% · {layout.mainRatioPct}% · {layout.sidebarWidthPx}px
              </div>
            )}
          </div>
        )}

        {/* Compact / Half-Screen Slide-Over Liquid Glass Watchlist Drawer */}
        {!isChartExpanded && layout.isCompactScreen && sidebarOpen && (
          <div
            className="fixed inset-0 top-[46px] z-40 flex bg-black/22 backdrop-blur-[2px] p-3 animate-modal-backdrop-in"
            onClick={() => setSidebarOpen(false)}
          >
            <div
              className="w-[292px] max-w-[85vw] h-full liquid-drawer animate-drawer-left"
              onClick={(e) => e.stopPropagation()}
            >
              {sidebarNode}
            </div>
          </div>
        )}

        {/* Main Workspace Content */}
        <div
          key={isChartExpanded ? 'expanded' : viewMode}
          className="flex-1 min-w-0 min-h-0 flex animate-view-in"
        >
          {viewMode === 'split-2' || viewMode === 'split-4' ? (
          <MultiChartWorkspace
            paneCount={viewMode === 'split-4' ? 4 : 2}
            panes={splitPanes}
            activePaneIdx={activeSplitIdx}
            dataSource={settings.dataSource}
            intradayDepth={settings.intradayDepth}
            refreshIntervalSec={settings.refreshIntervalSec}
            liveQuotes={watchlistQuotes}
            colorScheme={settings.colorScheme}
            theme={settings.theme}
            accentPreset={settings.accentPreset || 'auto'}
            resolvedMode={resolvedMode}
            containerWidth={layout.mainWidthPx}
            compactVertical={layout.isShortViewport}
            t={t}
            onFocusPane={setActiveSplitIdx}
            onUpdatePane={(idx, patch) =>
              updateSplitPanes((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)))
            }
            onExpandPaneToSingle={(st, tf) => {
              setSelectedStock(st);
              setTimeframe(tf);
              setViewMode('chart');
            }}
            onSwitchLayout={(m) => setViewMode(m)}
          />
        ) : viewMode === 'grid' && !isChartExpanded ? (
          <WatchlistGrid
            favorites={favorites}
            quotes={watchlistQuotes}
            positions={positions}
            fxRates={fxRates}
            baseCurrency={settings.baseCurrency}
            privacyMode={settings.privacyMode}
            colorScheme={settings.colorScheme}
            resolvedMode={resolvedMode}
            language={settings.language}
            containerWidth={layout.mainWidthPx}
            t={t}
            onBaseCurrencyChange={(baseCurrency: PortfolioCurrency) =>
              updateSettings({ baseCurrency })
            }
            onSelectStock={handleSelectStock}
            onRemoveFavorite={removeFavorite}
            onTogglePin={togglePinFavorite}
            onOpenPortfolioXray={() => setViewMode('portfolio')}
            onBackToChart={() => setViewMode('chart')}
          />
        ) : viewMode === 'portfolio' && !isChartExpanded ? (
          <PortfolioAnalytics
            positions={positions}
            stocksMap={stocksMap}
            quotes={watchlistQuotes}
            fxRates={fxRates}
            baseCurrency={settings.baseCurrency}
            dataSource={settings.dataSource}
            privacyMode={settings.privacyMode}
            colorScheme={settings.colorScheme}
            theme={settings.theme}
            accentPreset={settings.accentPreset || 'auto'}
            resolvedMode={resolvedMode}
            language={settings.language}
            selectedStock={selectedStock}
            journal={journal}
            containerWidth={layout.mainWidthPx}
            t={t}
            onBaseCurrencyChange={(baseCurrency: PortfolioCurrency) =>
              updateSettings({ baseCurrency })
            }
            onAddJournalEntry={handleAddJournalEntry}
            onDeleteJournalEntry={handleDeleteJournalEntry}
            onOpenBrokerSync={() => setBrokerSyncOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
            onToast={showToast}
            onSelectStock={handleSelectStock}
            onBackToChart={() => setViewMode('chart')}
          />
        ) : viewMode === 'heatmap' && !isChartExpanded ? (
          <MarketHeatmap
            favorites={favorites}
            popularStocks={popularStocks}
            quotes={watchlistQuotes}
            fxRates={fxRates}
            colorScheme={settings.colorScheme}
            resolvedMode={resolvedMode}
            t={t}
            onSelectStock={handleSelectStock}
            onBackToChart={() => setViewMode('chart')}
          />
        ) : (
          <section
            className={`flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden animate-view-in ${
              layout.isShortViewport ? 'gap-1.5' : 'gap-2.5'
            }`}
          >
            {!isChartExpanded && (
              <StockHeroHeader
                stock={selectedStock}
                quote={displayedQuote}
                fromCache={chartCacheMeta.fromCache}
                cacheStale={chartCacheMeta.cacheStale}
                historyProvider={chartCacheMeta.historyProvider}
                hybridMerged={chartCacheMeta.hybridMerged}
                adjustment={chartCacheMeta.adjustment}
                isIntraday={isIntraday}
                position={selectedStockPosition}
                stockAlertsCount={activeAlertsForStock.length}
                isFavorite={favoriteIds.has(selectedStock.id)}
                privacyMode={settings.privacyMode}
                colorScheme={settings.colorScheme}
                resolvedMode={resolvedMode}
                language={settings.language}
                containerWidth={layout.effectiveChartWidthPx}
                compactVertical={layout.isShortViewport}
                t={t}
                onToggleFavorite={() => toggleFavorite(selectedStock)}
                onOpenPosition={() => setPositionOpen(true)}
                onOpenAlerts={() => setAlertsOpen(true)}
              />
            )}

            <div className="relative flex-1 min-h-0 flex gap-3 overflow-hidden">
              <StockChart
                stock={selectedStock}
                candles={candles}
                quote={displayedQuote}
                isIntraday={isIntraday}
                loading={chartLoading}
                error={chartError}
                chartStyle={chartStyle}
                onChartStyleChange={handleChartStyleChange}
                timeframe={timeframe}
                onTimeframeChange={handleTimeframeChange}
                colorScheme={settings.colorScheme}
                theme={settings.theme}
                accentPreset={settings.accentPreset || 'auto'}
                resolvedMode={resolvedMode}
                language={settings.language}
                dataSource={settings.dataSource}
                intradayDepth={settings.intradayDepth}
                privacyMode={settings.privacyMode}
                t={t}
                isExpanded={isChartExpanded}
                onToggleExpand={() => setIsChartExpanded((e) => !e)}
                newsOpen={rightPanel === 'news'}
                onToggleNews={() => setRightPanel((p) => (p === 'news' ? 'none' : 'news'))}
                quantOpen={rightPanel === 'quant'}
                onToggleQuant={() => setRightPanel((p) => (p === 'quant' ? 'none' : 'quant'))}
                showPivots={showPivots}
                pivots={quantReport?.pivots}
                drawings={drawings[selectedStock.id] || []}
                onAddCustomLine={handleAddCustomLine}
                onAddTrendline={handleAddTrendline}
                onDeleteDrawing={handleDeleteDrawing}
                onClearDrawings={handleClearCustomLines}
                onSwitchViewMode={(m) => setViewMode(m)}
                onRetry={() => fetchSelectedChart(false, true)}
                onExportPng={handleExportPng}
                onExportCsv={handleExportCsv}
                compareSeries={compareSeries}
                favorites={favorites}
                onAddCompare={handleAddCompare}
                onRemoveCompare={handleRemoveCompare}
                onClearCompare={() => setCompareStocks([])}
                position={selectedStockPosition}
                activeAlerts={activeAlertsForStock}
                customOverlay={customOverlay}
                backtestTrades={showSignalsOnChart ? backtestTrades : []}
                containerWidth={layout.effectiveChartWidthPx}
                compactVertical={layout.isShortViewport}
              />

              {/* Right Context Drawer (Quant Analytics or Live News): Inline when chart area is roomy, frosted floating overlay when narrow */}
              {rightPanel !== 'none' && !isChartExpanded && (
                <>
                  {layout.isRightDrawerOverlay && (
                    <div
                      className="absolute inset-0 z-20 rounded-[22px] bg-black/14 backdrop-blur-[2px] animate-modal-backdrop-in"
                      onClick={() => setRightPanel('none')}
                    />
                  )}
                  <aside
                    key={rightPanel}
                    style={{ width: `${layout.rightDrawerWidthPx}px` }}
                    className={
                      layout.isRightDrawerOverlay
                        ? 'absolute right-0 top-0 bottom-0 z-30 max-w-[90%] liquid-drawer animate-drawer-right'
                        : 'shrink-0 h-full min-h-0 animate-drawer-right'
                    }
                  >
                    {rightPanel === 'news' ? (
                      <NewsPanel
                        stock={selectedStock}
                        items={newsItems}
                        loading={newsLoading}
                        errorMessage={newsError}
                        activeSource={newsSource}
                        configuredProvider={
                          newsProviderSummary?.enabled ? newsProviderSummary.provider : null
                        }
                        t={t}
                        onRefresh={() => fetchNews(true)}
                        onClose={() => setRightPanel('none')}
                      />
                    ) : (
                      <QuantPanel
                        stock={selectedStock}
                        timeframe={timeframe}
                        report={quantReport}
                        quote={displayedQuote}
                        candles={candles}
                        language={settings.language}
                        showPivotsOnChart={showPivots}
                        activeCustomFormula={activeCustomFormula}
                        favorites={favorites}
                        showSignalsOnChart={showSignalsOnChart}
                        colorScheme={settings.colorScheme}
                        resolvedMode={resolvedMode}
                        t={t}
                        onTogglePivots={() => setShowPivots((v) => !v)}
                        onApplyCustomOverlay={setActiveCustomFormula}
                        onBacktestTradesChange={setBacktestTrades}
                        onToggleSignalsOnChart={setShowSignalsOnChart}
                        onSelectStock={handleSelectStock}
                        onOpenNews={() => setRightPanel('news')}
                        onOpenSettings={() => setSettingsOpen(true)}
                        onToast={showToast}
                        onClose={() => setRightPanel('none')}
                      />
                    )}
                  </aside>
                </>
              )}
            </div>
          </section>
        )}
        </div>
      </main>

      <AlertsModal
        open={alertsOpen}
        currentStock={selectedStock}
        currentQuote={displayedQuote}
        alerts={alerts}
        quotes={watchlistQuotes}
        t={t}
        onCreateAlert={handleCreateAlert}
        onDeleteAlert={handleDeleteAlert}
        onRearmAlert={handleRearmAlert}
        onToggleAlert={handleToggleAlert}
        onClose={() => setAlertsOpen(false)}
      />

      <PositionModal
        open={positionOpen}
        stock={selectedStock}
        quote={displayedQuote}
        position={selectedStockPosition}
        positionsForStock={selectedStockPositionsList}
        colorScheme={settings.colorScheme}
        resolvedMode={resolvedMode}
        t={t}
        onSave={handleSavePosition}
        onClear={handleClearPosition}
        onClose={() => setPositionOpen(false)}
      />

      <BrokerSyncModal
        open={brokerSyncOpen}
        t={t}
        onApplyPositions={handleApplyImportedPositions}
        onClose={() => setBrokerSyncOpen(false)}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        resolvedMode={resolvedMode}
        updateStatus={updateStatus}
        storageInfo={storageInfo}
        t={t}
        onUpdate={updateSettings}
        onCustomApiSaved={() => {
          refreshWatchlistAndIndices();
          fetchSelectedChart(true, true);
        }}
        onNewsProviderSaved={(cfg) => {
          setNewsProviderSummary(cfg);
          if (!cfg.enabled) {
            setNewsSource('builtin');
            setNewsError(null);
          }
        }}
        onToast={showToast}
        onOpenUpdater={() => {
          setSettingsOpen(false);
          setUpdateModalOpen(true);
        }}
        onOpenStorageFolder={handleOpenStorageFolder}
        onChangeStorageFolder={handleChangeStorageFolder}
        onResetStorageFolder={handleResetStorageFolder}
        onReplayOnboarding={() => {
          setSettingsOpen(false);
          openOnboardingGuide();
        }}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onClose={() => setSettingsOpen(false)}
      />

      <UpdateModal
        open={updateModalOpen}
        status={updateStatus}
        t={t}
        onClose={() => setUpdateModalOpen(false)}
      />

      <OnboardingModal
        open={onboardingOpen}
        settings={settings}
        resolvedMode={resolvedMode}
        storageInfo={storageInfo}
        t={t}
        onUpdateSettings={updateSettings}
        onOpenStorageFolder={handleOpenStorageFolder}
        onChangeStorageFolder={handleChangeStorageFolder}
        onFinish={handleFinishOnboarding}
      />

      {toast && (
        <div
          key={toast}
          className="fixed bottom-6 left-1/2 z-50 px-4 py-2 rounded-full liquid-popover text-xs font-medium text-[var(--text-primary)] animate-toast-in"
        >
          {toast}
        </div>
      )}
    </div>
  );
};

export default App;

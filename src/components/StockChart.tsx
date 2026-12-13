import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ColorType,
  createChart,
  createSeriesMarkers,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  PriceScaleMode,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type Logical,
  type LogicalRange,
  type SeriesMarker,
  type SeriesType,
  type TickMarkType,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import {
  Activity,
  Camera,
  ChevronDown,
  Columns2,
  Download,
  FastForward,
  GitCompare,
  History,
  Layers,
  Maximize2,
  Minimize2,
  Newspaper,
  Pause,
  PenLine,
  Play,
  RotateCcw,
  Ruler,
  Search,
  SkipBack,
  StepForward,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import type {
  AccentPreset,
  CandlePoint,
  ChartDrawing,
  ChartStyle,
  ChartViewportPreset,
  ColorScheme,
  CompareSeriesData,
  CustomPriceLine,
  DataSourceMode,
  FavoriteStock,
  GlassTheme,
  IntradayDepth,
  LanguageCode,
  OverlayIndicator,
  PriceAlert,
  ResolvedAppearance,
  StockIdentifier,
  StockPosition,
  StockQuote,
  SubIndicator,
  Timeframe,
  TrendlineDrawing,
  TrendlinePoint,
  WorkspaceViewMode,
} from '../../shared/types';
import { getAdaptivePriceDecimals, getChartPriceFormat } from '../../shared/cryptoUtils';
import {
  computeRangeMeasureStats,
  findLogicalIndexForTime,
  isHorizontalDrawing,
  isTrendlineDrawing,
} from '../../shared/drawingUtils';
import {
  CHART_PERIODS,
  VIEWPORT_PRESETS,
  computeInitialLogicalRange,
  computeViewportLogicalRangeForPreset,
  formatMultiDayIntradayTickMark,
  isHistoricalKlinePeriod,
  isMultiDayIntradayTimeframe,
} from '../../shared/timeframeUtils';
import {
  formatAlertConditionSummary,
  getAlertThresholdValue,
  isAlertArmed,
  isPercentAlertCondition,
} from '../../shared/alertUtils';
import type { FullTranslationDict } from '../i18n/extra';
import type { PivotLevels } from '../utils/quant';
import { getThemeAccent } from '../theme/themes';
import {
  computeBollingerBands,
  computeEMA,
  computeKDJ,
  computeMACD,
  computeRSI,
  computeSMA,
  computeVWAP,
} from '../utils/indicators';
import {
  createMainPriceSeriesHandle,
  type MainPriceSeriesHandle,
  type SeriesTrendColors,
} from '../utils/chartSeries';
import type { BacktestTrade, CustomFormulaOverlay } from '../utils/customScript';
import {
  formatCompactNumber,
  formatPlainPrice,
  formatSigned,
  formatSignedPrice,
  getTrendPalette,
} from '../utils/format';
import { api } from '../services/api';
import { AnchoredPopover } from './AnchoredPopover';
import { ChartStyleIcon } from './ChartStyleIcon';
import { ChartStyleMenuBody } from './ChartStylePicker';
import { GlassCard, GlassPill } from './LiquidGlass';
import { useSlidingIndicator } from '../hooks/useSlidingIndicator';

const OVERLAYS: OverlayIndicator[] = ['MA', 'EMA', 'BOLL', 'VWAP'];
const SUB_INDICATORS: SubIndicator[] = ['VOL', 'MACD', 'RSI', 'KDJ'];
const REPLAY_SPEEDS = [1, 2, 4];
const INITIAL_SIM_CAPITAL = 100000;

interface StockChartProps {
  stock: StockIdentifier;
  candles: CandlePoint[];
  quote: StockQuote | null;
  isIntraday: boolean;
  loading: boolean;
  error: string | null;
  chartStyle: ChartStyle;
  onChartStyleChange: (style: ChartStyle) => void;
  timeframe: Timeframe;
  onTimeframeChange: (tf: Timeframe) => void;
  colorScheme: ColorScheme;
  theme: GlassTheme;
  accentPreset?: AccentPreset;
  resolvedMode: ResolvedAppearance;
  language: LanguageCode;
  dataSource: DataSourceMode;
  intradayDepth?: IntradayDepth;
  privacyMode: boolean;
  t: FullTranslationDict;
  isExpanded: boolean;
  onToggleExpand: () => void;
  newsOpen: boolean;
  onToggleNews: () => void;
  quantOpen: boolean;
  onToggleQuant: () => void;
  showPivots: boolean;
  pivots?: PivotLevels;
  drawings: ChartDrawing[];
  onAddCustomLine: (price: number) => void;
  onAddTrendline: (start: TrendlinePoint, end: TrendlinePoint) => void;
  onDeleteDrawing: (id: string) => void;
  onClearDrawings: () => void;
  onSwitchViewMode: (mode: WorkspaceViewMode) => void;
  onRetry: () => void;
  onExportPng: (dataUrl: string) => void;
  onExportCsv: () => void;
  compareSeries: CompareSeriesData[];
  favorites: FavoriteStock[];
  onAddCompare: (stock: StockIdentifier) => void;
  onRemoveCompare: (stockId: string) => void;
  onClearCompare: () => void;
  position?: StockPosition;
  activeAlerts: PriceAlert[];
  customOverlay?: CustomFormulaOverlay | null;
  backtestTrades?: BacktestTrade[];
  containerWidth?: number;
  compactVertical?: boolean;
}

function formatCandleTime(ts: number, isIntraday: boolean): string {
  const d = new Date(ts * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  if (!isIntraday) return `${y}-${m}-${day}`;
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${hh}:${mm}`;
}

export const StockChart: React.FC<StockChartProps> = ({
  stock,
  candles,
  quote,
  isIntraday,
  loading,
  error,
  chartStyle,
  onChartStyleChange,
  timeframe,
  onTimeframeChange,
  colorScheme,
  theme,
  accentPreset = 'auto',
  resolvedMode,
  language,
  dataSource,
  intradayDepth: _intradayDepth = 'standard',
  privacyMode,
  t,
  isExpanded,
  onToggleExpand,
  newsOpen,
  onToggleNews,
  quantOpen,
  onToggleQuant,
  showPivots,
  pivots,
  drawings,
  onAddCustomLine,
  onAddTrendline,
  onDeleteDrawing,
  onClearDrawings,
  onSwitchViewMode,
  onRetry,
  onExportPng,
  onExportCsv,
  compareSeries,
  favorites,
  onAddCompare,
  onRemoveCompare,
  onClearCompare,
  position,
  activeAlerts,
  customOverlay,
  backtestTrades,
  containerWidth,
  compactVertical = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const styleMenuRef = useRef<HTMLDivElement>(null);
  const compareMenuRef = useRef<HTMLDivElement>(null);
  const compareInputRef = useRef<HTMLInputElement>(null);
  const tfScrollRef = useRef<HTMLDivElement>(null);
  const prevChartViewRef = useRef<string | null>(null);

  const [styleMenuOpen, setStyleMenuOpen] = useState(false);
  const [compareMenuOpen, setCompareMenuOpen] = useState(false);
  const [compareQuery, setCompareQuery] = useState('');
  const [compareResults, setCompareResults] = useState<StockIdentifier[]>([]);

  const [resetSpinning, setResetSpinning] = useState(false);
  const [snapshotFlash, setSnapshotFlash] = useState(false);
  const [csvPulse, setCsvPulse] = useState(false);
  const [chartSettling, setChartSettling] = useState(false);

  const tfIndicator = useSlidingIndicator(timeframe, [language]);

  useEffect(() => {
    const viewSig = `${stock.id}:${timeframe}:${chartStyle}`;
    if (prevChartViewRef.current === null) {
      prevChartViewRef.current = viewSig;
      return;
    }
    if (prevChartViewRef.current === viewSig) return;
    prevChartViewRef.current = viewSig;
    setChartSettling(true);
    const timer = setTimeout(() => setChartSettling(false), 230);
    return () => clearTimeout(timer);
  }, [stock.id, timeframe, chartStyle]);

  const [activeOverlays, setActiveOverlays] = useState<OverlayIndicator[]>(['MA']);
  const [activeSubs, setActiveSubs] = useState<SubIndicator[]>(['VOL']);
  const [scaleMode, setScaleMode] = useState<'normal' | 'log' | 'percent'>('normal');
  const [hoveredCandle, setHoveredCandle] = useState<CandlePoint | null>(null);

  type DrawingToolMode = 'none' | 'horizontal' | 'trendline' | 'measure';
  const [drawingTool, setDrawingTool] = useState<DrawingToolMode>('none');
  const [pendingTrendStart, setPendingTrendStart] = useState<TrendlinePoint | null>(null);
  const [hoverTrendPoint, setHoverTrendPoint] = useState<TrendlinePoint | null>(null);
  const [measureDraft, setMeasureDraft] = useState<{
    startTime: number;
    endTime: number;
  } | null>(null);
  const [pendingMeasureStart, setPendingMeasureStart] = useState<number | null>(null);
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);
  const [drawingsMenuOpen, setDrawingsMenuOpen] = useState(false);
  const drawingsMenuRef = useRef<HTMLDivElement>(null);
  const [, setOverlayVersion] = useState(0);

  const scheduleOverlaySyncRef = useRef<() => void>(() => {});
  const overlayRafRef = useRef<number | null>(null);
  scheduleOverlaySyncRef.current = () => {
    if (overlayRafRef.current !== null) return;
    overlayRafRef.current = requestAnimationFrame(() => {
      overlayRafRef.current = null;
      setOverlayVersion((v) => v + 1);
    });
  };
  useEffect(
    () => () => {
      if (overlayRafRef.current !== null) {
        cancelAnimationFrame(overlayRafRef.current);
      }
    },
    []
  );

  const drawingToolRef = useRef<DrawingToolMode>('none');
  drawingToolRef.current = drawingTool;
  const pendingTrendStartRef = useRef<TrendlinePoint | null>(null);
  pendingTrendStartRef.current = pendingTrendStart;
  const pendingMeasureStartRef = useRef<number | null>(null);
  pendingMeasureStartRef.current = pendingMeasureStart;
  const onAddCustomLineRef = useRef(onAddCustomLine);
  onAddCustomLineRef.current = onAddCustomLine;
  const onAddTrendlineRef = useRef(onAddTrendline);
  onAddTrendlineRef.current = onAddTrendline;
  const measureDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startTime: number;
    moved: boolean;
  } | null>(null);

  const horizontalLines = useMemo<CustomPriceLine[]>(
    () => drawings.filter(isHorizontalDrawing),
    [drawings]
  );
  const trendlines = useMemo<TrendlineDrawing[]>(
    () => drawings.filter(isTrendlineDrawing),
    [drawings]
  );

  // Historical K-Line Bar Replay & Paper-Trading State
  const [replayActive, setReplayActive] = useState(false);
  const [replayPlaying, setReplayPlaying] = useState(false);
  const [replaySpeedIdx, setReplaySpeedIdx] = useState(0);
  const [replayIdx, setReplayIdx] = useState(0);
  const [simCash, setSimCash] = useState(INITIAL_SIM_CAPITAL);
  const [simShares, setSimShares] = useState(0);
  const [simEntryPrice, setSimEntryPrice] = useState<number | null>(null);
  const [simTradesCount, setSimTradesCount] = useState(0);

  // Reset replay when switching stock or timeframe
  useEffect(() => {
    setReplayActive(false);
    setReplayPlaying(false);
  }, [stock.id, timeframe]);

  // Playback timer during Bar Replay
  useEffect(() => {
    if (!replayActive || !replayPlaying) return;
    const speed = REPLAY_SPEEDS[replaySpeedIdx] || 1;
    const intervalMs = Math.round(700 / speed);
    const timer = setInterval(() => {
      setReplayIdx((cur) => {
        if (cur >= candles.length - 1) {
          setReplayPlaying(false);
          return cur;
        }
        return cur + 1;
      });
    }, intervalMs);
    return () => clearInterval(timer);
  }, [replayActive, replayPlaying, replaySpeedIdx, candles.length]);

  const startReplay = () => {
    if (candles.length < 12) return;
    setDrawingTool('none');
    setPendingTrendStart(null);
    setHoverTrendPoint(null);
    setPendingMeasureStart(null);
    setMeasureDraft(null);
    setSelectedDrawingId(null);
    if (compareSeries.length > 0) onClearCompare();
    const startIdx = Math.max(8, candles.length - Math.min(55, Math.floor(candles.length * 0.5)));
    setReplayIdx(startIdx);
    setSimCash(INITIAL_SIM_CAPITAL);
    setSimShares(0);
    setSimEntryPrice(null);
    setSimTradesCount(0);
    setReplayPlaying(false);
    setReplayActive(true);
  };

  const exitReplay = () => {
    setReplayPlaying(false);
    setReplayActive(false);
  };

  const visibleCandles = useMemo(
    () => (replayActive ? candles.slice(0, Math.min(candles.length, replayIdx + 1)) : candles),
    [replayActive, candles, replayIdx]
  );

  const currentReplayClose =
    visibleCandles.length > 0 ? visibleCandles[visibleCandles.length - 1].close : 0;
  const simEquity = simCash + simShares * currentReplayClose;
  const simReturnPct = ((simEquity - INITIAL_SIM_CAPITAL) / INITIAL_SIM_CAPITAL) * 100;

  const handleSimTradeToggle = () => {
    if (currentReplayClose <= 0) return;
    if (simShares > 0) {
      // Close simulated long position
      const proceeds = simShares * currentReplayClose;
      setSimCash((c) => c + proceeds);
      setSimShares(0);
      setSimEntryPrice(null);
      setSimTradesCount((n) => n + 1);
    } else {
      // Enter simulated long position with 100% available virtual cash
      const qty = simCash / currentReplayClose;
      setSimShares(qty);
      setSimCash(0);
      setSimEntryPrice(currentReplayClose);
    }
  };

  const palette = useMemo(() => getTrendPalette(colorScheme, resolvedMode), [colorScheme, resolvedMode]);
  const isLight = resolvedMode === 'light';
  const hasCompare = !replayActive && compareSeries.length > 0;
  const effectiveScaleMode = hasCompare ? 'percent' : scaleMode;

  useEffect(() => {
    if (!compareMenuOpen) return;
    const id = requestAnimationFrame(() => compareInputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [compareMenuOpen]);

  useEffect(() => {
    setDrawingTool('none');
    setPendingTrendStart(null);
    setHoverTrendPoint(null);
    setPendingMeasureStart(null);
    setMeasureDraft(null);
    setSelectedDrawingId(null);
    setDrawingsMenuOpen(false);
  }, [stock.id, timeframe, replayActive, hasCompare]);

  useEffect(() => {
    if (selectedDrawingId && !drawings.some((d) => d.id === selectedDrawingId)) {
      setSelectedDrawingId(null);
    }
  }, [drawings, selectedDrawingId]);

  useEffect(() => {
    chartRef.current?.applyOptions({
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: drawingTool !== 'measure',
        horzTouchDrag: true,
        vertTouchDrag: false,
      },
    });
  }, [drawingTool]);

  useEffect(() => {
    const active =
      drawingTool !== 'none' ||
      pendingTrendStart !== null ||
      pendingMeasureStart !== null ||
      measureDraft !== null ||
      selectedDrawingId !== null;
    if (!active) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setDrawingTool('none');
        setPendingTrendStart(null);
        setHoverTrendPoint(null);
        setPendingMeasureStart(null);
        setMeasureDraft(null);
        setSelectedDrawingId(null);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedDrawingId) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        e.preventDefault();
        onDeleteDrawing(selectedDrawingId);
        setSelectedDrawingId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    drawingTool,
    pendingTrendStart,
    pendingMeasureStart,
    measureDraft,
    selectedDrawingId,
    onDeleteDrawing,
  ]);

  useEffect(() => {
    const trimmed = compareQuery.trim();
    if (!trimmed) {
      setCompareResults([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await api.searchStocks(trimmed, dataSource);
        if (!cancelled) setCompareResults(res.slice(0, 8));
      } catch {
        if (!cancelled) setCompareResults([]);
      }
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [compareQuery, dataSource]);

  const toggleOverlay = (ov: OverlayIndicator) => {
    setActiveOverlays((prev) => (prev.includes(ov) ? prev.filter((x) => x !== ov) : [...prev, ov]));
  };

  const toggleSub = (sub: SubIndicator) => {
    setActiveSubs((prev) => (prev.includes(sub) ? prev.filter((x) => x !== sub) : [...prev, sub]));
  };

  const candleMap = useMemo(() => {
    const m = new Map<number, CandlePoint>();
    for (const c of visibleCandles) m.set(c.time, c);
    return m;
  }, [visibleCandles]);

  const candleMapRef = useRef<Map<number, CandlePoint>>(candleMap);
  candleMapRef.current = candleMap;

  const periodReturnPct = useMemo(() => {
    if (visibleCandles.length < 2) return null;
    const first = visibleCandles[0].open || visibleCandles[0].close;
    const last = visibleCandles[visibleCandles.length - 1].close;
    if (first <= 0) return null;
    return ((last - first) / first) * 100;
  }, [visibleCandles]);

  const accentColor = getThemeAccent(theme, resolvedMode, accentPreset);

  interface StockChartSeriesBundle {
    mainHandle: MainPriceSeriesHandle | null;
    mainSeries: ISeriesApi<any>;
    compareSeriesMap: Map<string, ISeriesApi<'Line'>>;
    maSeries: Array<{ period: number; series: ISeriesApi<'Line'> }>;
    ema12Series: ISeriesApi<'Line'> | null;
    ema26Series: ISeriesApi<'Line'> | null;
    bollSeries: {
      upper: ISeriesApi<'Line'>;
      mid: ISeriesApi<'Line'>;
      lower: ISeriesApi<'Line'>;
    } | null;
    vwapSeries: ISeriesApi<'Line'> | null;
    customOverlaySeries: ISeriesApi<'Line'> | null;
    volSeries: ISeriesApi<'Histogram'> | null;
    macdSeries: {
      hist: ISeriesApi<'Histogram'>;
      dif: ISeriesApi<'Line'>;
      dea: ISeriesApi<'Line'>;
    } | null;
    rsiSeries: ISeriesApi<'Line'> | null;
    kdjSeries: {
      k: ISeriesApi<'Line'>;
      d: ISeriesApi<'Line'>;
      j: ISeriesApi<'Line'>;
    } | null;
  }

  const seriesBundleRef = useRef<StockChartSeriesBundle | null>(null);
  const markersPluginRef = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
  const priceLinesRef = useRef<IPriceLine[]>([]);
  const savedLogicalRangeRef = useRef<LogicalRange | null>(null);
  const lastContextSigRef = useRef('');
  const justCreatedRef = useRef(false);
  const prevSeriesSpanRef = useRef<{ firstTime: number; length: number } | null>(null);

  const latestDataRef = useRef<{
    visibleCandles: CandlePoint[];
    compareSeries: CompareSeriesData[];
    customOverlay?: CustomFormulaOverlay | null;
    backtestTrades?: BacktestTrade[];
    quote: StockQuote | null;
    palette: SeriesTrendColors & { upBorder: string; downBorder: string };
    accentColor: string;
    isLight: boolean;
    isIntraday: boolean;
    replayActive: boolean;
    hasCompare: boolean;
    chartStyle: ChartStyle;
    simShares: number;
    simEntryPrice: number | null;
    privacyMode: boolean;
    position?: StockPosition;
    activeAlerts: PriceAlert[];
    showPivots: boolean;
    pivots?: PivotLevels;
    horizontalLines: CustomPriceLine[];
    tPrevClose: string;
    tSimEntryLine: string;
    tCostBasisLine: string;
    tCustomLineLabel: string;
    tSignalBuy: string;
    tSignalSell: string;
  }>({
    visibleCandles,
    compareSeries,
    customOverlay,
    backtestTrades,
    quote,
    palette,
    accentColor,
    isLight,
    isIntraday,
    replayActive,
    hasCompare,
    chartStyle,
    simShares,
    simEntryPrice,
    privacyMode,
    position,
    activeAlerts,
    showPivots,
    pivots,
    horizontalLines,
    tPrevClose: t.prevClose,
    tSimEntryLine: t.simEntryLine,
    tCostBasisLine: t.costBasisLine,
    tCustomLineLabel: t.customLineLabel,
    tSignalBuy: t.signalBuy,
    tSignalSell: t.signalSell,
  });

  latestDataRef.current = {
    visibleCandles,
    compareSeries,
    customOverlay,
    backtestTrades,
    quote,
    palette,
    accentColor,
    isLight,
    isIntraday,
    replayActive,
    hasCompare,
    chartStyle,
    simShares,
    simEntryPrice,
    privacyMode,
    position,
    activeAlerts,
    showPivots,
    pivots,
    horizontalLines,
    tPrevClose: t.prevClose,
    tSimEntryLine: t.simEntryLine,
    tCostBasisLine: t.costBasisLine,
    tCustomLineLabel: t.customLineLabel,
    tSignalBuy: t.signalBuy,
    tSignalSell: t.signalSell,
  };

  const syncBacktestMarkersOnBundle = (
    bundle: StockChartSeriesBundle | null,
    snap: typeof latestDataRef.current
  ) => {
    if (!bundle) return;
    if (snap.hasCompare || !snap.backtestTrades?.length || snap.visibleCandles.length === 0) {
      if (markersPluginRef.current) {
        try {
          markersPluginRef.current.setMarkers([]);
        } catch {
          // ignore cleanup race
        }
      }
      return;
    }

    const timeSet = new Set(snap.visibleCandles.map((c) => c.time));
    const markers: SeriesMarker<Time>[] = [];
    for (const tr of snap.backtestTrades) {
      if (timeSet.has(tr.entryTime)) {
        markers.push({
          time: tr.entryTime as UTCTimestamp,
          position: 'belowBar',
          color: snap.palette.up,
          shape: 'arrowUp',
          text: snap.tSignalBuy,
        });
      }
      if (!tr.isOpen && timeSet.has(tr.exitTime)) {
        markers.push({
          time: tr.exitTime as UTCTimestamp,
          position: 'aboveBar',
          color: snap.palette.down,
          shape: 'arrowDown',
          text: snap.tSignalSell,
        });
      }
    }

    markers.sort((a, b) => Number(a.time) - Number(b.time));
    if (!markersPluginRef.current) {
      markersPluginRef.current = createSeriesMarkers<Time>(
        bundle.mainSeries as ISeriesApi<SeriesType, Time>,
        markers
      );
    } else {
      markersPluginRef.current.setMarkers(markers);
    }
  };

  const syncPriceLinesOnBundle = (
    bundle: StockChartSeriesBundle | null,
    snap: typeof latestDataRef.current
  ) => {
    if (!bundle) return;
    const ms = bundle.mainSeries;
    for (const pl of priceLinesRef.current) {
      try {
        ms.removePriceLine(pl);
      } catch {
        // Ignore already removed price lines
      }
    }
    priceLinesRef.current = [];
    if (snap.hasCompare) return;

    const lines: IPriceLine[] = [];
    if (
      snap.isIntraday &&
      !snap.replayActive &&
      snap.quote?.prevClose &&
      snap.quote.prevClose > 0 &&
      snap.chartStyle !== 'baseline'
    ) {
      lines.push(
        ms.createPriceLine({
          price: snap.quote.prevClose,
          color: snap.isLight ? 'rgba(100, 116, 139, 0.55)' : 'rgba(148, 163, 184, 0.42)',
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: snap.tPrevClose,
        })
      );
    }

    // Simulated Paper-Trade Entry Line during Replay
    if (snap.replayActive && snap.simShares > 0 && snap.simEntryPrice !== null) {
      lines.push(
        ms.createPriceLine({
          price: snap.simEntryPrice,
          color: '#10b981',
          lineWidth: 2,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: `${snap.tSimEntryLine} ${formatPlainPrice(snap.simEntryPrice)}`,
        })
      );
    }

    // Real Personal Position Cost Line (hidden in privacy mode or replay mode)
    if (
      !snap.replayActive &&
      !snap.privacyMode &&
      snap.position &&
      snap.position.shares > 0 &&
      snap.position.avgCost > 0
    ) {
      lines.push(
        ms.createPriceLine({
          price: snap.position.avgCost,
          color: snap.isLight ? '#0284c7' : '#38bdf8',
          lineWidth: 1,
          lineStyle: LineStyle.LargeDashed,
          axisLabelVisible: true,
          title: `${snap.tCostBasisLine} (${snap.position.shares})`,
        })
      );
    }

    if (!snap.replayActive) {
      // Active Price Alert Target Lines (convert intraday % thresholds via prevClose)
      for (const al of snap.activeAlerts) {
        if (!isAlertArmed(al)) continue;
        let linePrice = al.targetPrice;
        if (isPercentAlertCondition(al.condition)) {
          const baseClose = snap.quote?.prevClose ?? 0;
          if (!baseClose || baseClose <= 0) continue;
          const pct = getAlertThresholdValue(al);
          linePrice =
            al.condition === 'changePctUp'
              ? baseClose * (1 + pct / 100)
              : baseClose * (1 - pct / 100);
        }
        if (!Number.isFinite(linePrice) || linePrice <= 0) continue;
        lines.push(
          ms.createPriceLine({
            price: linePrice,
            color: '#f59e0b',
            lineWidth: 1,
            lineStyle: LineStyle.Dotted,
            axisLabelVisible: true,
            title: formatAlertConditionSummary(al, (v) => formatPlainPrice(v)),
          })
        );
      }

      // Automatic Pivot Support & Resistance Levels (when toggled from Quant panel)
      if (snap.showPivots && snap.pivots) {
        const levels = [
          { p: snap.pivots.r2, title: 'R2', color: snap.palette.up },
          { p: snap.pivots.r1, title: 'R1', color: snap.palette.up },
          { p: snap.pivots.pivot, title: 'P', color: snap.isLight ? '#64748b' : '#94a3b8' },
          { p: snap.pivots.s1, title: 'S1', color: snap.palette.down },
          { p: snap.pivots.s2, title: 'S2', color: snap.palette.down },
        ];
        for (const lv of levels) {
          lines.push(
            ms.createPriceLine({
              price: lv.p,
              color: lv.color,
              lineWidth: 1,
              lineStyle: LineStyle.SparseDotted,
              axisLabelVisible: true,
              title: lv.title,
            })
          );
        }
      }

      // User's Custom Drawn Horizontal Reference Lines (persisted in drawings.json)
      for (const line of snap.horizontalLines) {
        lines.push(
          ms.createPriceLine({
            price: line.price,
            color: line.color || '#8b5cf6',
            lineWidth: 1,
            lineStyle: LineStyle.Solid,
            axisLabelVisible: true,
            title: line.label || `${snap.tCustomLineLabel} ${formatPlainPrice(line.price)}`,
          })
        );
      }
    }

    priceLinesRef.current = lines;
  };

  const populateSeriesBundleData = (
    bundle: StockChartSeriesBundle,
    snap: typeof latestDataRef.current,
    updateMain: boolean
  ) => {
    const candlesData = snap.visibleCandles;
    if (snap.hasCompare) {
      if (updateMain) {
        bundle.mainSeries.applyOptions({ color: snap.accentColor });
        bundle.mainSeries.setData(
          candlesData.map((c) => ({ time: c.time as UTCTimestamp, value: c.close }))
        );
      }
      for (const cmp of snap.compareSeries) {
        if (cmp.candles.length === 0) continue;
        const cs = bundle.compareSeriesMap.get(cmp.stock.id);
        if (cs) {
          cs.applyOptions({ color: cmp.color });
          cs.setData(cmp.candles.map((c) => ({ time: c.time as UTCTimestamp, value: c.close })));
        }
      }
    } else {
      const overlayPriceFormat =
        candlesData.length > 0
          ? getChartPriceFormat(candlesData.map((c) => c.close))
          : undefined;

      if (updateMain && bundle.mainHandle && candlesData.length > 0) {
        const isUpOverall =
          (snap.quote?.change ??
            candlesData[candlesData.length - 1].close - candlesData[0].open) >= 0;
        const primaryLineColor = isUpOverall ? snap.palette.up : snap.palette.down;
        const baselineValue =
          snap.isIntraday && snap.quote?.prevClose && snap.quote.prevClose > 0
            ? snap.quote.prevClose
            : candlesData[0].open || candlesData[0].close;

        bundle.mainHandle.updateData(
          candlesData,
          snap.palette,
          snap.accentColor,
          primaryLineColor,
          baselineValue,
          isUpOverall
        );
      }

      for (const { period, series } of bundle.maSeries) {
        if (overlayPriceFormat) {
          series.applyOptions({ priceFormat: overlayPriceFormat });
        }
        const pts = computeSMA(candlesData, period);
        series.setData(pts.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
      }

      if (bundle.ema12Series) {
        if (overlayPriceFormat) {
          bundle.ema12Series.applyOptions({ priceFormat: overlayPriceFormat });
        }
        const ema12 = computeEMA(candlesData, 12);
        bundle.ema12Series.setData(
          ema12.map((p) => ({ time: p.time as UTCTimestamp, value: p.value }))
        );
      }
      if (bundle.ema26Series) {
        if (overlayPriceFormat) {
          bundle.ema26Series.applyOptions({ priceFormat: overlayPriceFormat });
        }
        const ema26 = computeEMA(candlesData, 26);
        bundle.ema26Series.setData(
          ema26.map((p) => ({ time: p.time as UTCTimestamp, value: p.value }))
        );
      }

      if (bundle.bollSeries) {
        if (overlayPriceFormat) {
          bundle.bollSeries.upper.applyOptions({ priceFormat: overlayPriceFormat });
          bundle.bollSeries.mid.applyOptions({ priceFormat: overlayPriceFormat });
          bundle.bollSeries.lower.applyOptions({ priceFormat: overlayPriceFormat });
        }
        const boll = computeBollingerBands(candlesData, 20, 2);
        bundle.bollSeries.upper.setData(
          boll.map((b) => ({ time: b.time as UTCTimestamp, value: b.upper }))
        );
        bundle.bollSeries.mid.setData(
          boll.map((b) => ({ time: b.time as UTCTimestamp, value: b.middle }))
        );
        bundle.bollSeries.lower.setData(
          boll.map((b) => ({ time: b.time as UTCTimestamp, value: b.lower }))
        );
      }

      if (bundle.vwapSeries) {
        if (overlayPriceFormat) {
          bundle.vwapSeries.applyOptions({ priceFormat: overlayPriceFormat });
        }
        const vwap = computeVWAP(candlesData);
        bundle.vwapSeries.setData(
          vwap.map((p) => ({ time: p.time as UTCTimestamp, value: p.value }))
        );
      }

      if (bundle.customOverlaySeries) {
        const pts = snap.customOverlay?.points ?? [];
        const customPriceFormat =
          pts.length > 0
            ? getChartPriceFormat(pts.map((p) => Math.abs(p.value)))
            : overlayPriceFormat;
        if (customPriceFormat) {
          bundle.customOverlaySeries.applyOptions({ priceFormat: customPriceFormat });
        }
        bundle.customOverlaySeries.setData(
          pts.map((p) => ({ time: p.time as UTCTimestamp, value: p.value }))
        );
      }
    }

    if (bundle.volSeries) {
      bundle.volSeries.setData(
        candlesData.map((c) => ({
          time: c.time as UTCTimestamp,
          value: c.volume,
          color: c.close >= c.open ? snap.palette.upBorder : snap.palette.downBorder,
        }))
      );
    }

    if (bundle.macdSeries) {
      const macd = computeMACD(candlesData);
      const macdValues = macd.flatMap((p) => [
        Math.abs(p.macd),
        Math.abs(p.signal),
        Math.abs(p.histogram),
      ]);
      if (macdValues.length > 0) {
        const macdPriceFormat = getChartPriceFormat(macdValues);
        bundle.macdSeries.hist.applyOptions({ priceFormat: macdPriceFormat });
        bundle.macdSeries.dif.applyOptions({ priceFormat: macdPriceFormat });
        bundle.macdSeries.dea.applyOptions({ priceFormat: macdPriceFormat });
      }
      bundle.macdSeries.hist.setData(
        macd.map((p) => ({
          time: p.time as UTCTimestamp,
          value: p.histogram,
          color: p.histogram >= 0 ? snap.palette.upBorder : snap.palette.downBorder,
        }))
      );
      bundle.macdSeries.dif.setData(
        macd.map((p) => ({ time: p.time as UTCTimestamp, value: p.macd }))
      );
      bundle.macdSeries.dea.setData(
        macd.map((p) => ({ time: p.time as UTCTimestamp, value: p.signal }))
      );
    }

    if (bundle.rsiSeries) {
      const rsi = computeRSI(candlesData, 14);
      bundle.rsiSeries.setData(
        rsi.map((p) => ({ time: p.time as UTCTimestamp, value: p.value }))
      );
    }

    if (bundle.kdjSeries) {
      const kdj = computeKDJ(candlesData, 9);
      bundle.kdjSeries.k.setData(
        kdj.map((p) => ({ time: p.time as UTCTimestamp, value: p.k }))
      );
      bundle.kdjSeries.d.setData(
        kdj.map((p) => ({ time: p.time as UTCTimestamp, value: p.d }))
      );
      bundle.kdjSeries.j.setData(
        kdj.map((p) => ({ time: p.time as UTCTimestamp, value: p.j }))
      );
    }
  };

  const hasCandles = visibleCandles.length > 0;
  const compareKey = hasCompare
    ? compareSeries
        .filter((c) => c.candles.length > 0)
        .map((c) => c.stock.id)
        .join(',')
    : '';
  const hasCustomOverlay = Boolean(customOverlay && customOverlay.points.length > 0);
  const customOverlayLabel = customOverlay?.label || '';

  // Effect 1: Chart & Series Structure Lifecycle (only rebuilds when chart structure/theme changes)
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !hasCandles) return;

    const contextSig = `${stock.id}:${timeframe}:${isIntraday ? 1 : 0}:${hasCompare ? 1 : 0}`;
    if (lastContextSigRef.current !== contextSig) {
      lastContextSigRef.current = contextSig;
      savedLogicalRangeRef.current = null;
    }

    const snap = latestDataRef.current;
    if (snap.visibleCandles.length === 0) return;

    const textColor = isLight ? '#475569' : 'rgba(194, 203, 218, 0.78)';
    const gridColor = isLight ? 'rgba(15, 23, 42, 0.055)' : 'rgba(255, 255, 255, 0.05)';
    const borderColor = isLight ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.09)';

    const chart = createChart(el, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor,
        fontFamily: "'SF Mono', 'JetBrains Mono', ui-monospace, monospace",
        fontSize: 11,
        attributionLogo: false,
        panes: {
          separatorColor: borderColor,
          separatorHoverColor: snap.accentColor,
          enableResize: true,
        },
      },
      grid: {
        vertLines: { color: gridColor },
        horzLines: { color: gridColor },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: isLight ? 'rgba(15, 23, 42, 0.28)' : 'rgba(255, 255, 255, 0.28)',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: isLight ? '#1e293b' : '#334155',
        },
        horzLine: {
          color: isLight ? 'rgba(15, 23, 42, 0.28)' : 'rgba(255, 255, 255, 0.28)',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: isLight ? '#1e293b' : '#334155',
        },
      },
      rightPriceScale: {
        borderColor,
        mode:
          effectiveScaleMode === 'log'
            ? PriceScaleMode.Logarithmic
            : effectiveScaleMode === 'percent'
            ? PriceScaleMode.Percentage
            : PriceScaleMode.Normal,
        scaleMargins: { top: 0.08, bottom: 0.08 },
      },
      timeScale: {
        borderColor,
        timeVisible: isIntraday,
        secondsVisible: false,
        rightOffset: 6,
        barSpacing:
          snap.visibleCandles.length > 180 ? 5 : snap.visibleCandles.length > 80 ? 8 : 11,
        tickMarkFormatter:
          isIntraday && isMultiDayIntradayTimeframe(timeframe)
            ? (time: Time, tickMarkType: TickMarkType) =>
                typeof time === 'number'
                  ? formatMultiDayIntradayTickMark(time, tickMarkType)
                  : null
            : undefined,
      },
      handleScale: {
        axisPressedMouseMove: true,
        mouseWheel: true,
        pinch: true,
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: false,
      },
    });

    chartRef.current = chart;

    const isUpOverall =
      (snap.quote?.change ??
        snap.visibleCandles[snap.visibleCandles.length - 1].close - snap.visibleCandles[0].open) >=
      0;
    const primaryLineColor = isUpOverall ? palette.up : palette.down;
    const baselineValue =
      isIntraday && snap.quote?.prevClose && snap.quote.prevClose > 0
        ? snap.quote.prevClose
        : snap.visibleCandles[0].open || snap.visibleCandles[0].close;

    let mainHandle: MainPriceSeriesHandle | null = null;
    let mainSeries: ISeriesApi<any>;
    const compareSeriesMap = new Map<string, ISeriesApi<'Line'>>();

    if (hasCompare) {
      mainSeries = chart.addSeries(
        LineSeries,
        {
          color: snap.accentColor,
          lineWidth: 2,
          title: stock.symbol,
        },
        0
      );
      mainSeries.setData(
        snap.visibleCandles.map((c) => ({ time: c.time as UTCTimestamp, value: c.close }))
      );

      for (const cmp of snap.compareSeries) {
        if (cmp.candles.length === 0) continue;
        const cs = chart.addSeries(
          LineSeries,
          {
            color: cmp.color,
            lineWidth: 2,
            title: cmp.stock.symbol,
          },
          0
        );
        compareSeriesMap.set(cmp.stock.id, cs);
      }
    } else {
      mainHandle = createMainPriceSeriesHandle(
        chart,
        snap.visibleCandles,
        chartStyle,
        palette,
        snap.accentColor,
        primaryLineColor,
        baselineValue,
        isUpOverall
      );
      mainSeries = mainHandle.series;
    }

    const maSeries: Array<{ period: number; series: ISeriesApi<'Line'> }> = [];
    let ema12Series: ISeriesApi<'Line'> | null = null;
    let ema26Series: ISeriesApi<'Line'> | null = null;
    let bollSeries: StockChartSeriesBundle['bollSeries'] = null;
    let vwapSeries: ISeriesApi<'Line'> | null = null;
    let customOverlaySeries: ISeriesApi<'Line'> | null = null;

    if (!hasCompare) {
      if (activeOverlays.includes('MA')) {
        const maConfigs = [
          { p: 5, color: isLight ? '#d97706' : '#fbbf24' },
          { p: 10, color: isLight ? '#0284c7' : '#38bdf8' },
          { p: 20, color: isLight ? '#7c3aed' : '#a78bfa' },
          { p: 60, color: isLight ? '#be123c' : '#fb7185' },
        ];
        for (const cfg of maConfigs) {
          const s = chart.addSeries(
            LineSeries,
            {
              color: cfg.color,
              lineWidth: 1,
              priceLineVisible: false,
              lastValueVisible: false,
              crosshairMarkerVisible: false,
            },
            0
          );
          maSeries.push({ period: cfg.p, series: s });
        }
      }

      if (activeOverlays.includes('EMA')) {
        ema12Series = chart.addSeries(
          LineSeries,
          {
            color: isLight ? '#0891b2' : '#22d3ee',
            lineWidth: 1,
            priceLineVisible: false,
            lastValueVisible: false,
            crosshairMarkerVisible: false,
          },
          0
        );
        ema26Series = chart.addSeries(
          LineSeries,
          {
            color: isLight ? '#ea580c' : '#fb923c',
            lineWidth: 1,
            priceLineVisible: false,
            lastValueVisible: false,
            crosshairMarkerVisible: false,
          },
          0
        );
      }

      if (activeOverlays.includes('BOLL')) {
        const bollColor = isLight ? 'rgba(124, 58, 237, 0.72)' : 'rgba(168, 85, 247, 0.78)';
        const upper = chart.addSeries(
          LineSeries,
          {
            color: bollColor,
            lineWidth: 1,
            lineStyle: LineStyle.Dashed,
            priceLineVisible: false,
            lastValueVisible: false,
            crosshairMarkerVisible: false,
          },
          0
        );
        const mid = chart.addSeries(
          LineSeries,
          {
            color: isLight ? '#6d28d9' : '#c084fc',
            lineWidth: 1,
            priceLineVisible: false,
            lastValueVisible: false,
            crosshairMarkerVisible: false,
          },
          0
        );
        const lower = chart.addSeries(
          LineSeries,
          {
            color: bollColor,
            lineWidth: 1,
            lineStyle: LineStyle.Dashed,
            priceLineVisible: false,
            lastValueVisible: false,
            crosshairMarkerVisible: false,
          },
          0
        );
        bollSeries = { upper, mid, lower };
      }

      if (activeOverlays.includes('VWAP')) {
        vwapSeries = chart.addSeries(
          LineSeries,
          {
            color: isLight ? '#b45309' : '#f59e0b',
            lineWidth: 2,
            lineStyle: LineStyle.Dashed,
            priceLineVisible: false,
            lastValueVisible: false,
            crosshairMarkerVisible: false,
          },
          0
        );
      }

      if (hasCustomOverlay) {
        customOverlaySeries = chart.addSeries(
          LineSeries,
          {
            color: isLight ? '#6366f1' : '#818cf8',
            lineWidth: 2,
            priceLineVisible: false,
            lastValueVisible: true,
            crosshairMarkerVisible: true,
            title: customOverlayLabel,
          },
          0
        );
      }
    }

    // Sub-Indicator Panes (created unconditionally when toggled so replay does not rebuild charts)
    let nextPane = 1;
    let volSeries: ISeriesApi<'Histogram'> | null = null;
    let macdSeries: StockChartSeriesBundle['macdSeries'] = null;
    let rsiSeries: ISeriesApi<'Line'> | null = null;
    let kdjSeries: StockChartSeriesBundle['kdjSeries'] = null;

    if (activeSubs.includes('VOL')) {
      const volPaneIdx = nextPane++;
      volSeries = chart.addSeries(
        HistogramSeries,
        {
          priceFormat: { type: 'volume' },
          priceLineVisible: false,
          lastValueVisible: false,
        },
        volPaneIdx
      );
    }

    if (!hasCompare && activeSubs.includes('MACD')) {
      const macdPaneIdx = nextPane++;
      const hist = chart.addSeries(
        HistogramSeries,
        { priceLineVisible: false, lastValueVisible: false },
        macdPaneIdx
      );
      const dif = chart.addSeries(
        LineSeries,
        {
          color: isLight ? '#0284c7' : '#38bdf8',
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
        },
        macdPaneIdx
      );
      const dea = chart.addSeries(
        LineSeries,
        {
          color: isLight ? '#d97706' : '#fbbf24',
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
        },
        macdPaneIdx
      );
      macdSeries = { hist, dif, dea };
    }

    if (!hasCompare && activeSubs.includes('RSI')) {
      const rsiPaneIdx = nextPane++;
      rsiSeries = chart.addSeries(
        LineSeries,
        { color: isLight ? '#7c3aed' : '#c084fc', lineWidth: 2, priceLineVisible: false },
        rsiPaneIdx
      );
      rsiSeries.createPriceLine({
        price: 70,
        color: 'rgba(220, 38, 38, 0.35)',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: false,
        title: '70',
      });
      rsiSeries.createPriceLine({
        price: 30,
        color: 'rgba(22, 163, 74, 0.35)',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: false,
        title: '30',
      });
    }

    if (!hasCompare && activeSubs.includes('KDJ')) {
      const kdjPaneIdx = nextPane++;
      const k = chart.addSeries(
        LineSeries,
        {
          color: isLight ? '#d97706' : '#fbbf24',
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
        },
        kdjPaneIdx
      );
      const d = chart.addSeries(
        LineSeries,
        {
          color: isLight ? '#0284c7' : '#38bdf8',
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
        },
        kdjPaneIdx
      );
      const j = chart.addSeries(
        LineSeries,
        {
          color: isLight ? '#be185d' : '#f472b6',
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
        },
        kdjPaneIdx
      );
      kdjSeries = { k, d, j };
    }

    const bundle: StockChartSeriesBundle = {
      mainHandle,
      mainSeries,
      compareSeriesMap,
      maSeries,
      ema12Series,
      ema26Series,
      bollSeries,
      vwapSeries,
      customOverlaySeries,
      volSeries,
      macdSeries,
      rsiSeries,
      kdjSeries,
    };
    seriesBundleRef.current = bundle;

    // Populate initial data and price lines immediately before restoring/fitting range
    populateSeriesBundleData(bundle, snap, false);
    syncPriceLinesOnBundle(bundle, snap);
    syncBacktestMarkersOnBundle(bundle, snap);

    const panes = chart.panes();
    if (panes.length > 1) {
      panes[0].setStretchFactor(3.4);
      for (let i = 1; i < panes.length; i++) {
        panes[i].setStretchFactor(1);
        panes[i].priceScale('right').applyOptions({ mode: PriceScaleMode.Normal });
      }
    }

    if (savedLogicalRangeRef.current) {
      try {
        chart.timeScale().setVisibleLogicalRange(savedLogicalRangeRef.current);
      } catch {
        chart.timeScale().fitContent();
      }
    } else {
      const initRange = computeInitialLogicalRange(snap.visibleCandles.length, timeframe);
      if (initRange) {
        const logicalRange = initRange as LogicalRange;
        chart.timeScale().setVisibleLogicalRange(logicalRange);
        savedLogicalRangeRef.current = logicalRange;
      } else {
        chart.timeScale().fitContent();
      }
    }
    prevSeriesSpanRef.current = {
      firstTime: snap.visibleCandles[0].time,
      length: snap.visibleCandles.length,
    };
    justCreatedRef.current = true;
    scheduleOverlaySyncRef.current();

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            scheduleOverlaySyncRef.current();
          })
        : null;
    ro?.observe(el);

    chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
      if (range) savedLogicalRangeRef.current = range;
      scheduleOverlaySyncRef.current();
    });

    const resolveChartPoint = (
      x: number,
      y: number,
      explicitTime?: Time
    ): TrendlinePoint | null => {
      if (!seriesBundleRef.current) return null;
      const pSize = chart.paneSize(0);
      if (y < 0 || y > pSize.height) return null;
      const rawPrice = seriesBundleRef.current.mainSeries.coordinateToPrice(y);
      if (rawPrice === null || !Number.isFinite(rawPrice) || rawPrice <= 0) return null;
      const candlesList = latestDataRef.current.visibleCandles;
      let resolvedTime: number | null =
        typeof explicitTime === 'number' && Number.isFinite(explicitTime) ? explicitTime : null;
      if (resolvedTime === null && candlesList.length > 0) {
        const logical = chart.timeScale().coordinateToLogical(x);
        if (logical !== null && Number.isFinite(logical)) {
          const idx = Math.max(0, Math.min(candlesList.length - 1, Math.round(logical)));
          resolvedTime = candlesList[idx]?.time ?? null;
        }
      }
      if (resolvedTime === null) return null;
      return {
        time: resolvedTime,
        price: Number(rawPrice.toFixed(getAdaptivePriceDecimals(rawPrice))),
      };
    };

    chart.subscribeCrosshairMove((param) => {
      if (!param.time || typeof param.time !== 'number') {
        setHoveredCandle(null);
      } else {
        const found = candleMapRef.current.get(param.time);
        setHoveredCandle(found ?? null);
      }
      if (drawingToolRef.current === 'trendline' && pendingTrendStartRef.current && param.point) {
        const pt = resolveChartPoint(param.point.x, param.point.y, param.time);
        setHoverTrendPoint(pt);
      } else if (!param.point) {
        setHoverTrendPoint(null);
      }
    });

    // Click-to-place custom horizontal level or two-point trendline inside pane 0
    chart.subscribeClick((param) => {
      if (!param.point || !seriesBundleRef.current) return;
      const mode = drawingToolRef.current;
      if (mode === 'none') {
        setSelectedDrawingId(null);
        return;
      }
      if (mode === 'horizontal') {
        const pSize = chart.paneSize(0);
        if (param.point.y < 0 || param.point.y > pSize.height) return;
        const price = seriesBundleRef.current.mainSeries.coordinateToPrice(param.point.y);
        if (price !== null && Number.isFinite(price) && price > 0) {
          onAddCustomLineRef.current(Number(price.toFixed(getAdaptivePriceDecimals(price))));
          setDrawingTool('none');
        }
        return;
      }
      if (mode === 'trendline') {
        const pt = resolveChartPoint(param.point.x, param.point.y, param.time);
        if (!pt) return;
        if (!pendingTrendStartRef.current) {
          setPendingTrendStart(pt);
          setHoverTrendPoint(pt);
        } else {
          onAddTrendlineRef.current(pendingTrendStartRef.current, pt);
          setPendingTrendStart(null);
          setHoverTrendPoint(null);
          setDrawingTool('none');
        }
      }
    });

    return () => {
      ro?.disconnect();
      const range = chart.timeScale().getVisibleLogicalRange();
      if (range) savedLogicalRangeRef.current = range;
      if (markersPluginRef.current) {
        try {
          markersPluginRef.current.detach();
        } catch {
          // ignore detach error on teardown
        }
        markersPluginRef.current = null;
      }
      priceLinesRef.current = [];
      seriesBundleRef.current = null;
      chart.remove();
      chartRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    hasCandles,
    stock.id,
    timeframe,
    chartStyle,
    activeOverlays,
    activeSubs,
    effectiveScaleMode,
    colorScheme,
    theme,
    accentPreset,
    resolvedMode,
    isIntraday,
    isLight,
    palette,
    hasCompare,
    compareKey,
    hasCustomOverlay,
    customOverlayLabel,
  ]);

  // Effect 2: In-Place Data Update preserving zoom/pan (plus right-edge following during Replay)
  useEffect(() => {
    if (justCreatedRef.current) {
      justCreatedRef.current = false;
      return;
    }
    const chart = chartRef.current;
    const bundle = seriesBundleRef.current;
    if (!chart || !bundle || visibleCandles.length === 0) return;

    const prevSpan = prevSeriesSpanRef.current;
    const nextFirstTime = visibleCandles[0].time;
    const historyDepthChanged =
      !replayActive &&
      Boolean(prevSpan) &&
      prevSpan!.firstTime !== nextFirstTime &&
      Math.abs(visibleCandles.length - prevSpan!.length) > 5;
    prevSeriesSpanRef.current = {
      firstTime: nextFirstTime,
      length: visibleCandles.length,
    };

    const prevRange = chart.timeScale().getVisibleLogicalRange();
    const wasAtRightEdge = replayActive && chart.timeScale().scrollPosition() >= 0;

    populateSeriesBundleData(bundle, latestDataRef.current, true);

    if (wasAtRightEdge) {
      chart.timeScale().scrollToRealTime();
    } else if (historyDepthChanged) {
      const initRange = computeInitialLogicalRange(visibleCandles.length, timeframe);
      if (initRange) {
        const logicalRange = initRange as LogicalRange;
        chart.timeScale().setVisibleLogicalRange(logicalRange);
        savedLogicalRangeRef.current = logicalRange;
      } else {
        savedLogicalRangeRef.current = null;
        chart.timeScale().fitContent();
      }
    } else if (prevRange) {
      try {
        chart.timeScale().setVisibleLogicalRange(prevRange);
      } catch {
        // Ignore invalid range across context transitions
      }
    }
    scheduleOverlaySyncRef.current();
  }, [
    hasCandles,
    visibleCandles,
    compareSeries,
    customOverlay,
    quote?.change,
    quote?.prevClose,
    palette,
    accentColor,
    isLight,
    isIntraday,
    replayActive,
    hasCompare,
  ]);

  // Effect 3: In-Place Price Line Updates without rebuilding chart series
  useEffect(() => {
    if (!seriesBundleRef.current || !hasCandles) return;
    syncPriceLinesOnBundle(seriesBundleRef.current, latestDataRef.current);
  }, [
    hasCandles,
    hasCompare,
    isIntraday,
    replayActive,
    quote?.prevClose,
    chartStyle,
    isLight,
    simShares,
    simEntryPrice,
    privacyMode,
    position,
    activeAlerts,
    showPivots,
    pivots,
    palette,
    horizontalLines,
    t.prevClose,
    t.simEntryLine,
    t.costBasisLine,
    t.customLineLabel,
  ]);

  // Effect 4: In-Place Buy/Sell Backtest Signal Markers without rebuilding chart
  useEffect(() => {
    if (!seriesBundleRef.current || !hasCandles) return;
    syncBacktestMarkersOnBundle(seriesBundleRef.current, latestDataRef.current);
  }, [
    hasCandles,
    hasCompare,
    visibleCandles,
    backtestTrades,
    palette,
    chartStyle,
    t.signalBuy,
    t.signalSell,
  ]);

  const activeDisplayCandle =
    hoveredCandle ?? (visibleCandles.length > 0 ? visibleCandles[visibleCandles.length - 1] : null);
  const candleDeltaPct =
    activeDisplayCandle && activeDisplayCandle.open > 0
      ? ((activeDisplayCandle.close - activeDisplayCandle.open) / activeDisplayCandle.open) * 100
      : 0;
  const isCandleUp = activeDisplayCandle ? activeDisplayCandle.close >= activeDisplayCandle.open : true;

  const handleResetZoom = () => {
    setResetSpinning(true);
    setTimeout(() => setResetSpinning(false), 430);
    const chart = chartRef.current;
    if (!chart) return;
    const initRange = computeInitialLogicalRange(visibleCandles.length, timeframe);
    if (initRange) {
      const logicalRange = initRange as LogicalRange;
      savedLogicalRangeRef.current = logicalRange;
      chart.timeScale().setVisibleLogicalRange(logicalRange);
    } else {
      savedLogicalRangeRef.current = null;
      chart.timeScale().fitContent();
    }
    scheduleOverlaySyncRef.current();
  };

  const handleApplyViewportPreset = (preset: ChartViewportPreset) => {
    const chart = chartRef.current;
    if (!chart || visibleCandles.length === 0) return;
    const range = computeViewportLogicalRangeForPreset(visibleCandles, preset);
    if (range) {
      const logicalRange = range as LogicalRange;
      savedLogicalRangeRef.current = logicalRange;
      chart.timeScale().setVisibleLogicalRange(logicalRange);
    } else {
      savedLogicalRangeRef.current = null;
      chart.timeScale().fitContent();
    }
    scheduleOverlaySyncRef.current();
  };

  const resolveCandleTimeAtClientX = (clientX: number): number | null => {
    const chart = chartRef.current;
    const el = containerRef.current;
    if (!chart || !el || visibleCandles.length === 0) return null;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left;
    const rawTime = chart.timeScale().coordinateToTime(x);
    if (typeof rawTime === 'number' && Number.isFinite(rawTime)) {
      return rawTime;
    }
    const logical = chart.timeScale().coordinateToLogical(x);
    if (logical === null || !Number.isFinite(logical)) return null;
    const idx = Math.max(0, Math.min(visibleCandles.length - 1, Math.round(logical)));
    return visibleCandles[idx]?.time ?? null;
  };

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drawingTool !== 'measure' || e.button !== 0 || visibleCandles.length === 0) return;
    const el = containerRef.current;
    const chart = chartRef.current;
    if (!el || !chart) return;
    const rect = el.getBoundingClientRect();
    const relY = e.clientY - rect.top;
    if (relY < 0 || relY > chart.paneSize(0).height) return;
    const tBar = resolveCandleTimeAtClientX(e.clientX);
    if (tBar === null) return;
    measureDragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startTime: tBar,
      moved: false,
    };
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drawingTool !== 'measure' || visibleCandles.length === 0) return;
    const tBar = resolveCandleTimeAtClientX(e.clientX);
    if (tBar === null) return;
    const drag = measureDragRef.current;
    if (drag?.active) {
      if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) >= 10) {
        drag.moved = true;
      }
      if (drag.moved) {
        setPendingMeasureStart(drag.startTime);
        setMeasureDraft({ startTime: drag.startTime, endTime: tBar });
      }
      return;
    }
    if (pendingMeasureStart !== null) {
      setMeasureDraft({ startTime: pendingMeasureStart, endTime: tBar });
    }
  };

  const handleViewportPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    scheduleOverlaySyncRef.current();
    if (drawingTool !== 'measure') return;
    const drag = measureDragRef.current;
    measureDragRef.current = null;
    if (!drag?.active) return;

    const endTime = resolveCandleTimeAtClientX(e.clientX) ?? drag.startTime;
    if (drag.moved) {
      setMeasureDraft({ startTime: drag.startTime, endTime });
      setPendingMeasureStart(null);
      setDrawingTool('none');
      return;
    }

    if (pendingMeasureStart === null) {
      setPendingMeasureStart(drag.startTime);
      setMeasureDraft({ startTime: drag.startTime, endTime: drag.startTime });
    } else {
      setMeasureDraft({ startTime: pendingMeasureStart, endTime });
      setPendingMeasureStart(null);
      setDrawingTool('none');
    }
  };

  const overlayMetrics = (() => {
    const chart = chartRef.current;
    const bundle = seriesBundleRef.current;
    if (!chart || !bundle || hasCompare || visibleCandles.length === 0) {
      return null;
    }
    let paneW = 0;
    let paneH = 0;
    try {
      const ps = chart.paneSize(0);
      paneW = ps.width;
      paneH = ps.height;
    } catch {
      return null;
    }
    if (paneW <= 0 || paneH <= 0) return null;

    const projectPt = (pt: TrendlinePoint): { x: number; y: number } | null => {
      const idx = findLogicalIndexForTime(visibleCandles, pt.time);
      if (idx === null) return null;
      const x = chart.timeScale().logicalToCoordinate(idx as Logical);
      const y = bundle.mainSeries.priceToCoordinate(pt.price);
      if (x === null || y === null || !Number.isFinite(x) || !Number.isFinite(y)) return null;
      return { x, y };
    };

    const projectTimeX = (time: number): number | null => {
      const idx = findLogicalIndexForTime(visibleCandles, time);
      if (idx === null) return null;
      const x = chart.timeScale().logicalToCoordinate(idx as Logical);
      return x !== null && Number.isFinite(x) ? x : null;
    };

    const projectedLines = trendlines
      .map((tl) => {
        const p1 = projectPt(tl.start);
        const p2 = projectPt(tl.end);
        if (!p1 || !p2) return null;
        return { drawing: tl, p1, p2 };
      })
      .filter(
        (
          item
        ): item is {
          drawing: TrendlineDrawing;
          p1: { x: number; y: number };
          p2: { x: number; y: number };
        } => item !== null
      );

    let previewLine: { p1: { x: number; y: number }; p2: { x: number; y: number } } | null = null;
    if (drawingTool === 'trendline' && pendingTrendStart) {
      const p1 = projectPt(pendingTrendStart);
      const p2 = projectPt(hoverTrendPoint ?? pendingTrendStart);
      if (p1 && p2) previewLine = { p1, p2 };
    }

    let measureBox: {
      stats: NonNullable<ReturnType<typeof computeRangeMeasureStats>>;
      xLeft: number;
      xRight: number;
      yTop: number;
      yBottom: number;
      cardLeft: number;
      cardTop: number;
    } | null = null;
    if (measureDraft) {
      const stats = computeRangeMeasureStats(
        visibleCandles,
        measureDraft.startTime,
        measureDraft.endTime
      );
      if (stats) {
        const xA = projectTimeX(stats.startTime);
        const xB = projectTimeX(stats.endTime);
        const yHigh = bundle.mainSeries.priceToCoordinate(stats.highPrice);
        const yLow = bundle.mainSeries.priceToCoordinate(stats.lowPrice);
        if (xA !== null && xB !== null && yHigh !== null && yLow !== null) {
          const xLeft = Math.min(xA, xB);
          const xRight = Math.max(xA, xB);
          const yTop = Math.min(yHigh, yLow);
          const yBottom = Math.max(yHigh, yLow);
          const cardW = 248;
          const cardH = 166;
          const preferRight = xRight + 12 + cardW <= paneW - 8;
          const cardLeft = preferRight
            ? Math.max(8, xRight + 12)
            : Math.max(8, Math.min(paneW - cardW - 8, xLeft - cardW - 12));
          const cardTop = Math.max(8, Math.min(paneH - cardH - 8, yTop));
          measureBox = { stats, xLeft, xRight, yTop, yBottom, cardLeft, cardTop };
        }
      }
    }

    const selectedLine = projectedLines.find((l) => l.drawing.id === selectedDrawingId) ?? null;

    return {
      paneW,
      paneH,
      projectedLines,
      previewLine,
      measureBox,
      selectedLine,
    };
  })();

  const handleSnapshot = () => {
    if (!chartRef.current) return;
    setSnapshotFlash(true);
    setTimeout(() => setSnapshotFlash(false), 320);
    const canvas = chartRef.current.takeScreenshot();
    const dataUrl = canvas.toDataURL('image/png');
    onExportPng(dataUrl);
  };

  const handleExportCsvClick = () => {
    setCsvPulse(true);
    setTimeout(() => setCsvPulse(false), 300);
    onExportCsv();
  };

  const comparePickCandidates = compareQuery.trim()
    ? compareResults
    : favorites.filter((f) => f.id !== stock.id);

  const cw = containerWidth ?? 1000;
  const showToolLabels = cw >= 1040;
  const showStyleLabel = cw >= 600;
  const showFullOhlc = cw >= 560;
  const showVolumeOhlc = cw >= 860;
  const compactCard = compactVertical || cw < 620;

  return (
    <GlassCard
      elevated
      className={`flex flex-col flex-1 min-h-0 rounded-[22px] overflow-hidden ${
        compactCard ? 'p-2.5 gap-1.5' : 'p-3.5 gap-2.5'
      }`}
    >
      {/* Top Controls Row */}
      <div data-tour="chart-tools" className="flex flex-wrap items-center justify-between gap-2 z-20">
        {/* Gliding Spring Timeframe Pill Strip */}
        <div
          ref={tfScrollRef}
          onWheel={(e) => {
            const scroller = tfScrollRef.current;
            if (!scroller || scroller.scrollWidth <= scroller.clientWidth) return;
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
              scroller.scrollLeft += e.deltaY;
            }
          }}
          className="p-1 rounded-full glass-tile overflow-x-auto no-scrollbar max-w-full"
        >
          <div ref={tfIndicator.containerRef} className="relative inline-flex items-center gap-0.5 min-w-max">
            <div
              aria-hidden="true"
              className="sliding-pill-indicator liquid-pill-active"
              data-animate={tfIndicator.animate ? 'true' : 'false'}
              style={tfIndicator.indicatorStyle}
            />
            {CHART_PERIODS.map((tf) => {
              const active = timeframe === tf;
              return (
                <button
                  key={tf}
                  ref={tfIndicator.registerItem(tf)}
                  type="button"
                  onClick={() => onTimeframeChange(tf)}
                  className={`relative z-10 px-2.5 py-1 rounded-full text-[11px] font-medium tracking-wide transition-all duration-150 active:scale-95 cursor-pointer whitespace-nowrap ${
                    active
                      ? tfIndicator.ready
                        ? 'text-[var(--text-primary)] font-semibold'
                        : 'liquid-pill-active text-[var(--text-primary)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t.timeframes[tf]}
                </button>
              );
            })}
          </div>
        </div>

        {isHistoricalKlinePeriod(timeframe) && !replayActive && visibleCandles.length > 0 && (
          <div className="inline-flex items-center gap-0.5 p-0.5 rounded-full glass-tile shrink-0">
            {VIEWPORT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleApplyViewportPreset(preset)}
                className="px-2 py-0.5 rounded-full text-[10.5px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-subtle)] transition-colors cursor-pointer active:scale-95 whitespace-nowrap"
              >
                {preset === 'ALL' ? t.viewportAll : preset}
              </button>
            ))}
          </div>
        )}

        {/* Right Controls: Style, Replay, Compare, News, Scale, Export, Expand */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* 11-Style Chart Picker (Viewport-Aware Portal) */}
          <div className="relative inline-flex shrink-0" ref={styleMenuRef}>
            <GlassPill
              active={styleMenuOpen}
              size="xs"
              onClick={() => {
                setCompareMenuOpen(false);
                setStyleMenuOpen((o) => !o);
              }}
              className="group gap-1.5 pr-2 whitespace-nowrap"
              title={t.chartStyle}
            >
              <ChartStyleIcon
                key={chartStyle}
                styleType={chartStyle}
                className="w-3.5 h-3.5 text-[var(--accent)] shrink-0 animate-icon-pop"
              />
              {showStyleLabel && <span>{t.chartStyles[chartStyle]}</span>}
              <ChevronDown
                className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ease-out ${
                  styleMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </GlassPill>

            <AnchoredPopover
              open={styleMenuOpen}
              anchorRef={styleMenuRef}
              onClose={() => setStyleMenuOpen(false)}
              menuId="chart-style"
              width={324}
              align="auto"
              maxHeight={420}
              className="rounded-[20px] p-3 liquid-popover"
            >
              <ChartStyleMenuBody
                chartStyle={chartStyle}
                t={t}
                onSelect={(st) => {
                  onChartStyleChange(st);
                  setStyleMenuOpen(false);
                }}
              />
            </AnchoredPopover>
          </div>

          {/* K-Line Historical Bar Replay Toggle */}
          <GlassPill
            size="xs"
            active={replayActive}
            onClick={() => (replayActive ? exitReplay() : startReplay())}
            title={t.replay}
            className="group"
          >
            <History
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                replayActive ? '-rotate-12 text-[var(--accent)]' : 'group-hover:-rotate-12'
              }`}
            />
            {showToolLabels && <span>{t.replay}</span>}
          </GlassPill>

          {/* Drawing Tools: Horizontal Level, Trendline, Range Measure */}
          <GlassPill
            size="xs"
            active={drawingTool === 'horizontal'}
            disabled={hasCompare || replayActive || !hasCandles}
            onClick={() => {
              setStyleMenuOpen(false);
              setCompareMenuOpen(false);
              setDrawingsMenuOpen(false);
              setPendingTrendStart(null);
              setHoverTrendPoint(null);
              setPendingMeasureStart(null);
              setSelectedDrawingId(null);
              setDrawingTool((m) => (m === 'horizontal' ? 'none' : 'horizontal'));
            }}
            title={t.drawLineHint}
            className="group"
          >
            <PenLine
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                drawingTool === 'horizontal'
                  ? '-rotate-12 scale-105 text-[var(--accent)]'
                  : 'group-hover:-rotate-12'
              }`}
            />
            {showToolLabels && <span>{t.drawLine}</span>}
          </GlassPill>

          <GlassPill
            size="xs"
            active={drawingTool === 'trendline'}
            disabled={hasCompare || replayActive || !hasCandles}
            onClick={() => {
              setStyleMenuOpen(false);
              setCompareMenuOpen(false);
              setDrawingsMenuOpen(false);
              setPendingTrendStart(null);
              setHoverTrendPoint(null);
              setPendingMeasureStart(null);
              setSelectedDrawingId(null);
              setDrawingTool((m) => (m === 'trendline' ? 'none' : 'trendline'));
            }}
            title={t.drawTrendlineHintStart}
            className="group"
          >
            <TrendingUp
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                drawingTool === 'trendline'
                  ? 'scale-105 text-[var(--accent)]'
                  : 'group-hover:scale-110'
              }`}
            />
            {showToolLabels && <span>{t.drawTrendline}</span>}
          </GlassPill>

          <GlassPill
            size="xs"
            active={drawingTool === 'measure' || measureDraft !== null}
            disabled={hasCompare || replayActive || !hasCandles}
            onClick={() => {
              setStyleMenuOpen(false);
              setCompareMenuOpen(false);
              setDrawingsMenuOpen(false);
              setPendingTrendStart(null);
              setHoverTrendPoint(null);
              setSelectedDrawingId(null);
              if (drawingTool === 'measure') {
                setPendingMeasureStart(null);
                setDrawingTool('none');
              } else {
                setPendingMeasureStart(null);
                setMeasureDraft(null);
                setDrawingTool('measure');
              }
            }}
            title={t.rangeMeasureHintStart}
            className="group"
          >
            <Ruler
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                drawingTool === 'measure' || measureDraft !== null
                  ? '-rotate-12 scale-105 text-[var(--accent)]'
                  : 'group-hover:-rotate-12'
              }`}
            />
            {showToolLabels && <span>{t.rangeMeasure}</span>}
          </GlassPill>

          {drawings.length > 0 && !hasCompare && (
            <div className="relative inline-flex shrink-0" ref={drawingsMenuRef}>
              <GlassPill
                size="xs"
                active={drawingsMenuOpen}
                onClick={() => {
                  setStyleMenuOpen(false);
                  setCompareMenuOpen(false);
                  setDrawingsMenuOpen((o) => !o);
                }}
                title={t.drawingsListTitle}
                className="group animate-fade-scale"
              >
                <Layers className="w-3.5 h-3.5 transition-transform duration-150 group-hover:scale-110" />
                <span className="font-num text-[10px]">{drawings.length}</span>
              </GlassPill>

              <AnchoredPopover
                open={drawingsMenuOpen}
                anchorRef={drawingsMenuRef}
                onClose={() => setDrawingsMenuOpen(false)}
                menuId="chart-drawings"
                width={260}
                align="auto"
                maxHeight={320}
                className="rounded-[18px] p-2.5 liquid-popover flex flex-col gap-2"
              >
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                    {t.drawingsListTitle} ({drawings.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClearDrawings();
                      setSelectedDrawingId(null);
                      setDrawingsMenuOpen(false);
                    }}
                    className="inline-flex items-center gap-1 text-[10.5px] text-red-500 hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{t.clearLines}</span>
                  </button>
                </div>

                <div className="max-h-[220px] overflow-y-auto flex flex-col gap-1">
                  {drawings.map((d) => {
                    const isTl = isTrendlineDrawing(d);
                    const isSel = selectedDrawingId === d.id;
                    return (
                      <div
                        key={d.id}
                        className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl text-[11px] transition-colors ${
                          isSel ? 'liquid-pill-active' : 'glass-tile'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (isTl) setSelectedDrawingId(d.id);
                          }}
                          className={`flex items-center gap-1.5 min-w-0 flex-1 text-left ${
                            isTl ? 'cursor-pointer' : 'cursor-default'
                          }`}
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: d.color || (isTl ? '#0ea5e9' : '#8b5cf6') }}
                          />
                          <span className="text-[10px] text-[var(--text-muted)] shrink-0">
                            {isTl ? t.drawingTrendlineItem : t.drawingHorizontalItem}
                          </span>
                          <span className="font-num font-medium text-[var(--text-primary)] truncate">
                            {isTl
                              ? `${formatPlainPrice(d.start.price)} → ${formatPlainPrice(d.end.price)}`
                              : formatPlainPrice(d.price)}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteDrawing(d.id);
                            if (selectedDrawingId === d.id) setSelectedDrawingId(null);
                          }}
                          title={t.deleteDrawing}
                          aria-label={t.deleteDrawing}
                          className="p-1 rounded-full text-[var(--text-muted)] hover:text-red-500 hover:bg-[var(--glass-subtle)] cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </AnchoredPopover>
            </div>
          )}

          {/* Split-Screen Workspace Trigger */}
          <GlassPill
            size="xs"
            onClick={() => onSwitchViewMode('split-4')}
            title={`${t.layoutSplit2} / ${t.layoutSplit4}`}
            className="group"
          >
            <Columns2 className="w-3.5 h-3.5 transition-transform duration-200 group-hover:scale-110" />
          </GlassPill>

          {/* Multi-Stock Compare Popover (Viewport-Aware Portal) */}
          <div className="relative inline-flex shrink-0" ref={compareMenuRef}>
            <GlassPill
              active={compareMenuOpen || hasCompare}
              size="xs"
              onClick={() => {
                setStyleMenuOpen(false);
                setCompareMenuOpen((o) => !o);
              }}
              title={t.compare}
              className="group"
            >
              <GitCompare
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  hasCompare ? 'text-[var(--accent)]' : 'group-hover:rotate-12'
                }`}
              />
              {showToolLabels && <span>{t.compare}</span>}
              {hasCompare && (
                <span className="font-num text-[10px] px-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] animate-fade-scale">
                  {compareSeries.length}
                </span>
              )}
            </GlassPill>

            <AnchoredPopover
              open={compareMenuOpen}
              anchorRef={compareMenuRef}
              onClose={() => setCompareMenuOpen(false)}
              menuId="chart-compare"
              width={300}
              align="auto"
              maxHeight={380}
              className="rounded-[20px] p-3 liquid-popover flex flex-col gap-2"
            >
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                  {t.compare} ({compareSeries.length}/3)
                </span>
                {hasCompare && (
                  <button
                    type="button"
                    onClick={onClearCompare}
                    className="text-[10.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                  >
                    {t.clearCompare}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-full glass-tile shrink-0 focus-within:border-[var(--accent-border)]">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                <input
                  ref={compareInputRef}
                  type="text"
                  value={compareQuery}
                  onChange={(e) => setCompareQuery(e.target.value)}
                  placeholder={t.compareAddPlaceholder}
                  className="w-full bg-transparent border-none outline-none text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
                {compareQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setCompareQuery('');
                      compareInputRef.current?.focus();
                    }}
                    className="p-0.5 rounded-full hover:bg-[var(--glass-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer animate-fade-scale"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="max-h-[200px] overflow-y-auto flex flex-col gap-0.5">
                {comparePickCandidates.map((cand) => {
                  const alreadyAdded = compareSeries.some((c) => c.stock.id === cand.id);
                  const disabled = alreadyAdded || compareSeries.length >= 3 || cand.id === stock.id;
                  return (
                    <button
                      key={cand.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        if (replayActive) exitReplay();
                        onAddCompare(cand);
                        setCompareQuery('');
                      }}
                      className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs text-left transition-colors ${
                        disabled
                          ? 'opacity-45 cursor-not-allowed'
                          : 'hover:bg-[var(--glass-subtle)] cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-num font-semibold text-[var(--text-primary)]">
                          {cand.symbol}
                        </span>
                        <span className="text-[11px] text-[var(--text-secondary)] truncate">
                          {cand.name}
                        </span>
                      </div>
                      <span className="text-[10px] text-[var(--text-muted)] shrink-0 ml-2">
                        {t.markets[cand.market]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </AnchoredPopover>
          </div>

          <GlassPill
            size="xs"
            active={quantOpen}
            onClick={onToggleQuant}
            title={t.quantAnalysis}
            className="group"
          >
            <Activity
              className={`w-3.5 h-3.5 transition-transform duration-200 group-hover:scale-110 ${
                quantOpen ? 'text-[var(--accent)]' : ''
              }`}
            />
            {showToolLabels && <span>{t.quantAnalysis}</span>}
          </GlassPill>

          <GlassPill
            size="xs"
            active={newsOpen}
            onClick={onToggleNews}
            title={t.news}
            className="group"
          >
            <Newspaper
              className={`w-3.5 h-3.5 transition-transform duration-200 group-hover:scale-110 ${
                newsOpen ? 'text-[var(--accent)]' : ''
              }`}
            />
            {showToolLabels && <span>{t.news}</span>}
          </GlassPill>

          <GlassPill
            size="xs"
            active={effectiveScaleMode === 'log'}
            onClick={() => !hasCompare && setScaleMode((m) => (m === 'log' ? 'normal' : 'log'))}
          >
            {t.logScale}
          </GlassPill>

          <GlassPill
            size="xs"
            active={effectiveScaleMode === 'percent'}
            onClick={() => !hasCompare && setScaleMode((m) => (m === 'percent' ? 'normal' : 'percent'))}
          >
            {t.percentScale}
          </GlassPill>

          <GlassPill size="xs" onClick={handleResetZoom} title={t.resetZoom} className="group">
            <RotateCcw
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                resetSpinning ? 'animate-spin-ccw-once text-[var(--accent)]' : 'group-hover:-rotate-45'
              }`}
            />
          </GlassPill>

          <GlassPill size="xs" onClick={handleExportCsvClick} title={t.exportCsv} className="group">
            <Download
              className={`w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-y-[1.5px] ${
                csvPulse ? 'animate-icon-pop text-[var(--accent)]' : ''
              }`}
            />
          </GlassPill>

          <GlassPill size="xs" onClick={handleSnapshot} title={t.exportPng} className="group">
            <Camera
              className={`w-3.5 h-3.5 transition-transform duration-200 group-hover:scale-110 ${
                snapshotFlash ? 'animate-icon-pop text-[var(--accent)]' : ''
              }`}
            />
          </GlassPill>

          <GlassPill
            size="xs"
            active={isExpanded}
            onClick={onToggleExpand}
            title={isExpanded ? t.exitFullscreen : t.fullscreenChart}
            className="group"
          >
            {isExpanded ? (
              <Minimize2 className="w-3.5 h-3.5 transition-transform duration-200 group-hover:scale-90" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 transition-transform duration-200 group-hover:scale-110" />
            )}
          </GlassPill>
        </div>
      </div>

      {/* Overlays + Sub-Indicators + Period Return + Crosshair Telemetry */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] z-10">
        <div className="flex items-center gap-1.5 flex-wrap">
          {!hasCompare && (
            <>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mr-0.5">
                {t.overlays}
              </span>
              {OVERLAYS.map((ov) => {
                const active = activeOverlays.includes(ov);
                return (
                  <button
                    key={ov}
                    type="button"
                    onClick={() => toggleOverlay(ov)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium transition-all duration-150 active:scale-95 cursor-pointer border ${
                      active
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--text-primary)]'
                        : 'glass-tile text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {active && <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-fade-scale" />}
                    <span>{ov}</span>
                  </button>
                );
              })}
              <span className="w-px h-3.5 glass-divider mx-1" />
            </>
          )}

          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mr-0.5">
            {t.indicators}
          </span>
          {(hasCompare ? (['VOL'] as SubIndicator[]) : SUB_INDICATORS).map((sub) => {
            const active = activeSubs.includes(sub);
            return (
              <button
                key={sub}
                type="button"
                onClick={() => toggleSub(sub)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium transition-all duration-150 active:scale-95 cursor-pointer border ${
                  active
                    ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--text-primary)]'
                    : 'glass-tile text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {active && <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-fade-scale" />}
                <span>{sub}</span>
              </button>
            );
          })}

          {periodReturnPct !== null && (
            <span
              key={`${stock.id}-${timeframe}`}
              className="ml-1 px-2 py-0.5 rounded-full font-num text-[10.5px] font-semibold animate-fade-scale"
              style={{
                color: periodReturnPct >= 0 ? palette.up : palette.down,
                backgroundColor: periodReturnPct >= 0 ? palette.upBg : palette.downBg,
              }}
            >
              {t.periodReturn} {formatSigned(periodReturnPct, '%')}
            </span>
          )}
        </div>

        {activeDisplayCandle && (
          <div className="flex items-center gap-2 px-2.5 sm:px-3 py-1 rounded-full glass-tile font-num text-[11px]">
            <span className="text-[var(--text-muted)]">
              {formatCandleTime(activeDisplayCandle.time, isIntraday)}
            </span>
            {showFullOhlc && (
              <>
                <span>
                  <b className="text-[var(--text-muted)] font-normal mr-1">O</b>
                  {formatPlainPrice(activeDisplayCandle.open)}
                </span>
                <span>
                  <b className="text-[var(--text-muted)] font-normal mr-1">H</b>
                  <span style={{ color: palette.up }}>{formatPlainPrice(activeDisplayCandle.high)}</span>
                </span>
                <span>
                  <b className="text-[var(--text-muted)] font-normal mr-1">L</b>
                  <span style={{ color: palette.down }}>{formatPlainPrice(activeDisplayCandle.low)}</span>
                </span>
              </>
            )}
            <span>
              <b className="text-[var(--text-muted)] font-normal mr-1">C</b>
              <span style={{ color: isCandleUp ? palette.up : palette.down }} className="font-semibold">
                {formatPlainPrice(activeDisplayCandle.close)}
              </span>
            </span>
            <span className="font-semibold" style={{ color: isCandleUp ? palette.up : palette.down }}>
              {formatSigned(candleDeltaPct, '%')}
            </span>
            {showVolumeOhlc && (
              <span className="text-[var(--text-secondary)]">
                V {formatCompactNumber(activeDisplayCandle.volume, language)}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Main Chart Viewport */}
      <div
        onPointerDown={handleViewportPointerDown}
        onPointerMove={handleViewportPointerMove}
        onPointerUp={handleViewportPointerUp}
        className={`relative flex-1 w-full rounded-[16px] overflow-hidden ${
          compactVertical ? 'min-h-[150px]' : 'min-h-[210px]'
        } ${drawingTool !== 'none' ? 'cursor-crosshair ring-1 ring-[var(--accent)]' : ''}`}
      >
        {drawingTool !== 'none' && (
          <div className="pointer-events-auto absolute top-2 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-2 pl-3 pr-1.5 py-1 rounded-full liquid-popover text-[11px] font-medium text-[var(--accent)] animate-bar-up max-w-[92%] truncate">
            <span className="truncate">
              {drawingTool === 'horizontal'
                ? t.drawLineHint
                : drawingTool === 'trendline'
                ? pendingTrendStart
                  ? t.drawTrendlineHintEnd
                  : t.drawTrendlineHintStart
                : pendingMeasureStart !== null
                ? t.rangeMeasureHintEnd
                : t.rangeMeasureHintStart}
            </span>
            <button
              type="button"
              onClick={() => {
                setDrawingTool('none');
                setPendingTrendStart(null);
                setHoverTrendPoint(null);
                setPendingMeasureStart(null);
                measureDragRef.current = null;
              }}
              className="p-0.5 rounded-full hover:bg-[var(--glass-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
              aria-label={t.close}
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}
        {hasCompare ? (
          <div className="absolute top-1.5 left-2 z-10 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full liquid-popover text-[10.5px] font-num font-semibold animate-fade-scale">
              <span
                className="w-2 h-2 rounded-full"
                style={{ background: getThemeAccent(theme, resolvedMode, accentPreset) }}
              />
              <span>{stock.symbol}</span>
              {periodReturnPct !== null && (
                <span style={{ color: periodReturnPct >= 0 ? palette.up : palette.down }}>
                  {formatSigned(periodReturnPct, '%')}
                </span>
              )}
            </span>
            {compareSeries.map((cmp) => (
              <span
                key={cmp.stock.id}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full liquid-popover text-[10.5px] font-num font-semibold animate-fade-scale"
              >
                <span className="w-2 h-2 rounded-full" style={{ background: cmp.color }} />
                <span>{cmp.stock.symbol}</span>
                <span style={{ color: cmp.periodChangePct >= 0 ? palette.up : palette.down }}>
                  {formatSigned(cmp.periodChangePct, '%')}
                </span>
                <button
                  type="button"
                  onClick={() => onRemoveCompare(cmp.stock.id)}
                  className="ml-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        ) : (
          activeOverlays.includes('MA') &&
          visibleCandles.length > 0 && (
            <div className="pointer-events-none absolute top-1.5 left-2 z-10 flex items-center gap-2.5 text-[10px] font-num font-medium opacity-85 animate-fade-scale">
              <span style={{ color: isLight ? '#d97706' : '#fbbf24' }}>MA5</span>
              <span style={{ color: isLight ? '#0284c7' : '#38bdf8' }}>MA10</span>
              <span style={{ color: isLight ? '#7c3aed' : '#a78bfa' }}>MA20</span>
              <span style={{ color: isLight ? '#be123c' : '#fb7185' }}>MA60</span>
            </div>
          )
        )}

        <div ref={containerRef} className={`w-full h-full ${chartSettling ? 'animate-chart-settle' : ''}`} />

        {overlayMetrics && (
          <svg
            width={overlayMetrics.paneW}
            height={overlayMetrics.paneH}
            viewBox={`0 0 ${overlayMetrics.paneW} ${overlayMetrics.paneH}`}
            className="pointer-events-none absolute top-0 left-0 z-10 overflow-hidden"
          >
            {overlayMetrics.measureBox && (() => {
              const { stats, xLeft, xRight, yTop, yBottom } = overlayMetrics.measureBox;
              const boxColor = stats.priceChange >= 0 ? palette.up : palette.down;
              const spanW = Math.max(2, xRight - xLeft);
              const spanH = Math.max(2, yBottom - yTop);
              return (
                <g>
                  <rect
                    x={xLeft}
                    y={0}
                    width={spanW}
                    height={overlayMetrics.paneH}
                    fill={boxColor}
                    fillOpacity={0.07}
                  />
                  <line
                    x1={xLeft}
                    y1={0}
                    x2={xLeft}
                    y2={overlayMetrics.paneH}
                    stroke={boxColor}
                    strokeWidth={1}
                    strokeDasharray="3 3"
                    strokeOpacity={0.7}
                  />
                  <line
                    x1={xRight}
                    y1={0}
                    x2={xRight}
                    y2={overlayMetrics.paneH}
                    stroke={boxColor}
                    strokeWidth={1}
                    strokeDasharray="3 3"
                    strokeOpacity={0.7}
                  />
                  <rect
                    x={xLeft}
                    y={yTop}
                    width={spanW}
                    height={spanH}
                    fill={boxColor}
                    fillOpacity={0.14}
                    stroke={boxColor}
                    strokeWidth={1.25}
                    strokeDasharray="4 3"
                  />
                </g>
              );
            })()}

            {overlayMetrics.projectedLines.map(({ drawing, p1, p2 }) => {
              const isSel = selectedDrawingId === drawing.id;
              const strokeColor = isSel ? accentColor : drawing.color || '#0ea5e9';
              return (
                <g key={drawing.id}>
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke="transparent"
                    strokeWidth={14}
                    className={drawingTool === 'none' ? 'pointer-events-auto cursor-pointer' : ''}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (drawingTool === 'none') {
                        setSelectedDrawingId((cur) => (cur === drawing.id ? null : drawing.id));
                      }
                    }}
                  />
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={strokeColor}
                    strokeWidth={isSel ? 2.5 : 1.75}
                    strokeLinecap="round"
                  />
                  <circle
                    cx={p1.x}
                    cy={p1.y}
                    r={isSel ? 4 : 2.5}
                    fill={strokeColor}
                    stroke="#ffffff"
                    strokeWidth={isSel ? 1.25 : 0.75}
                  />
                  <circle
                    cx={p2.x}
                    cy={p2.y}
                    r={isSel ? 4 : 2.5}
                    fill={strokeColor}
                    stroke="#ffffff"
                    strokeWidth={isSel ? 1.25 : 0.75}
                  />
                </g>
              );
            })}

            {overlayMetrics.previewLine && (
              <g>
                <line
                  x1={overlayMetrics.previewLine.p1.x}
                  y1={overlayMetrics.previewLine.p1.y}
                  x2={overlayMetrics.previewLine.p2.x}
                  y2={overlayMetrics.previewLine.p2.y}
                  stroke={accentColor}
                  strokeWidth={1.75}
                  strokeDasharray="5 4"
                  strokeLinecap="round"
                />
                <circle
                  cx={overlayMetrics.previewLine.p1.x}
                  cy={overlayMetrics.previewLine.p1.y}
                  r={3.5}
                  fill={accentColor}
                  stroke="#ffffff"
                  strokeWidth={1}
                />
              </g>
            )}
          </svg>
        )}

        {overlayMetrics?.selectedLine && drawingTool === 'none' && (() => {
          const { drawing, p1, p2 } = overlayMetrics.selectedLine;
          const midX = Math.max(8, Math.min(overlayMetrics.paneW - 190, (p1.x + p2.x) / 2 - 80));
          const midY = Math.max(8, Math.min(overlayMetrics.paneH - 36, (p1.y + p2.y) / 2 - 28));
          return (
            <div
              style={{ left: midX, top: midY }}
              className="pointer-events-auto absolute z-20 inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full liquid-popover text-[10.5px] animate-fade-scale"
            >
              <span className="font-num font-medium text-[var(--text-primary)]">
                {formatPlainPrice(drawing.start.price)} → {formatPlainPrice(drawing.end.price)}
              </span>
              <button
                type="button"
                onClick={() => {
                  onDeleteDrawing(drawing.id);
                  setSelectedDrawingId(null);
                }}
                title={t.deleteDrawing}
                aria-label={t.deleteDrawing}
                className="p-0.5 rounded-full text-red-500 hover:bg-[var(--glass-subtle)] cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          );
        })()}

        {overlayMetrics?.measureBox && (() => {
          const { stats, cardLeft, cardTop } = overlayMetrics.measureBox;
          const deltaColor = stats.priceChange >= 0 ? palette.up : palette.down;
          return (
            <div
              style={{ left: cardLeft, top: cardTop }}
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto absolute z-20 w-[248px] rounded-[14px] p-2.5 liquid-popover text-[11px] flex flex-col gap-1.5 animate-fade-scale shadow-lg"
            >
              <div className="flex items-center justify-between gap-2 pb-1 border-b border-[var(--glass-border)]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Ruler className="w-3 h-3 text-[var(--accent)] shrink-0" />
                  <span className="font-semibold text-[var(--text-primary)] truncate">
                    {t.rangeMeasureTitle}
                  </span>
                  <span className="font-num text-[10px] text-[var(--text-muted)] shrink-0">
                    {stats.barCount} {t.rangeBarsCount}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMeasureDraft(null);
                    setPendingMeasureStart(null);
                    setDrawingTool('none');
                  }}
                  className="p-0.5 rounded-full hover:bg-[var(--glass-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                  aria-label={t.close}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-[var(--text-muted)]">{t.rangePeriod}</span>
                <span className="font-num text-[10px] text-[var(--text-secondary)]">
                  {formatCandleTime(stats.startTime, isIntraday)} →{' '}
                  {formatCandleTime(stats.endTime, isIntraday)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-[var(--text-muted)]">{t.rangeChange}</span>
                <span className="font-num font-semibold" style={{ color: deltaColor }}>
                  {formatSignedPrice(stats.priceChange)} ({formatSigned(stats.changePercent, '%')})
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-[var(--text-muted)]">{t.rangeHighLow}</span>
                <span className="font-num text-[var(--text-primary)]">
                  <span style={{ color: palette.up }}>{formatPlainPrice(stats.highPrice)}</span>
                  <span className="mx-1 text-[var(--text-muted)]">/</span>
                  <span style={{ color: palette.down }}>{formatPlainPrice(stats.lowPrice)}</span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-[var(--text-muted)]">{t.rangeAmplitude}</span>
                <span className="font-num text-[var(--text-primary)]">
                  {stats.amplitudePercent.toFixed(2)}%
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-[var(--text-muted)]">{t.rangeTotalVolume}</span>
                <span className="font-num text-[var(--text-primary)]">
                  {formatCompactNumber(stats.totalVolume, language)}
                </span>
              </div>
            </div>
          );
        })()}

        {snapshotFlash && (
          <div className="pointer-events-none absolute inset-0 z-30 bg-white dark:bg-sky-100 rounded-[16px] animate-camera-flash" />
        )}

        {loading && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 backdrop-blur-sm bg-[var(--glass-bg)] rounded-[16px] animate-fade-scale">
            <div className="w-8 h-8 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
            <span className="text-xs font-medium text-[var(--text-secondary)]">{t.loadingChart}</span>
          </div>
        )}

        {!loading && error && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 backdrop-blur-sm bg-[var(--glass-bg)] rounded-[16px] p-6 text-center">
            <div className="text-sm font-semibold text-[var(--text-primary)]">{t.loadErrorTitle}</div>
            <div className="text-xs text-[var(--text-secondary)] max-w-md">{error}</div>
            <GlassPill onClick={onRetry} active>
              {t.retry}
            </GlassPill>
          </div>
        )}

        {!loading && !error && visibleCandles.length === 0 && (
          <div className="absolute inset-0 z-10 flex items-center justify-center text-xs text-[var(--text-secondary)]">
            {t.noDataPoints}
          </div>
        )}
      </div>

      {/* Historical Bar Replay & Paper-Trade Controller Bar */}
      {replayActive && candles.length >= 12 && (
        <div className="rounded-[16px] px-3.5 py-2 glass-tile flex flex-wrap items-center justify-between gap-3 shrink-0 z-20 animate-bar-up">
          {/* Playback Controls + Timeline Scrubber */}
          <div className={`flex items-center gap-2 flex-1 ${cw < 640 ? 'min-w-[180px]' : 'min-w-[260px]'}`}>
            <GlassPill
              size="xs"
              onClick={() => {
                setReplayPlaying(false);
                setReplayIdx(8);
              }}
              title={t.replayReset}
            >
              <SkipBack className="w-3.5 h-3.5" />
            </GlassPill>

            <GlassPill
              size="xs"
              active={replayPlaying}
              onClick={() => setReplayPlaying((p) => !p)}
              title={replayPlaying ? t.replayPause : t.replayPlay}
            >
              {replayPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{replayPlaying ? t.replayPause : t.replayPlay}</span>
            </GlassPill>

            <GlassPill
              size="xs"
              onClick={() => {
                setReplayPlaying(false);
                setReplayIdx((i) => Math.min(candles.length - 1, i + 1));
              }}
              disabled={replayIdx >= candles.length - 1}
              title={t.replayStep}
            >
              <StepForward className="w-3.5 h-3.5" />
              <span>{t.replayStep}</span>
            </GlassPill>

            <GlassPill
              size="xs"
              onClick={() => setReplaySpeedIdx((s) => (s + 1) % REPLAY_SPEEDS.length)}
              className="font-num"
            >
              <FastForward className="w-3 h-3" />
              <span>{REPLAY_SPEEDS[replaySpeedIdx]}x</span>
            </GlassPill>

            <input
              type="range"
              min={8}
              max={candles.length - 1}
              value={replayIdx}
              onChange={(e) => {
                setReplayPlaying(false);
                setReplayIdx(Number(e.target.value));
              }}
              className="flex-1 min-w-[80px] accent-[var(--accent)] cursor-pointer"
            />

            <span className="font-num text-[11px] text-[var(--text-muted)] shrink-0">
              {replayIdx + 1}/{candles.length}
            </span>
          </div>

          {/* Paper-Trading Simulator Controls & Live Equity */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={handleSimTradeToggle}
              className="px-3 py-1 rounded-full text-xs font-semibold text-white cursor-pointer transition-opacity hover:opacity-90"
              style={{
                backgroundColor: simShares > 0 ? palette.down : palette.up,
              }}
            >
              {simShares > 0 ? t.simSellClose : t.simBuy}
            </button>

            <div className="flex items-center gap-2.5 px-2.5 py-1 rounded-full glass-tile text-[11px] font-num">
              <span className="text-[var(--text-secondary)]">
                {t.simEquity}:{' '}
                <b className="text-[var(--text-primary)]">
                  {simEquity.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </b>
              </span>
              <span
                className="font-semibold"
                style={{ color: simReturnPct >= 0 ? palette.up : palette.down }}
              >
                {formatSigned(simReturnPct, '%')}
              </span>
              <span className="text-[var(--text-muted)]">
                {simTradesCount} {t.simTrades}
              </span>
            </div>

            <GlassPill size="xs" onClick={exitReplay}>
              <X className="w-3 h-3" />
              <span>{t.replayExit}</span>
            </GlassPill>
          </div>
        </div>
      )}
    </GlassCard>
  );
};

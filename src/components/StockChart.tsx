import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AreaSeries,
  ColorType,
  createChart,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  PriceScaleMode,
  type IChartApi,
  type ISeriesApi,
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
  Maximize2,
  Minimize2,
  Newspaper,
  Pause,
  PenLine,
  Play,
  RotateCcw,
  Search,
  SkipBack,
  StepForward,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AccentPreset,
  CandlePoint,
  ChartStyle,
  ColorScheme,
  CompareSeriesData,
  CustomPriceLine,
  DataSourceMode,
  FavoriteStock,
  GlassTheme,
  LanguageCode,
  OverlayIndicator,
  PriceAlert,
  ResolvedAppearance,
  StockIdentifier,
  StockPosition,
  StockQuote,
  SubIndicator,
  Timeframe,
  WorkspaceViewMode,
} from '../../shared/types';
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
import { addMainPriceSeries } from '../utils/chartSeries';
import type { CustomFormulaOverlay } from '../utils/customScript';
import { formatCompactNumber, formatPlainPrice, formatSigned, getTrendPalette } from '../utils/format';
import { api } from '../services/api';
import { AnchoredPopover } from './AnchoredPopover';
import { ChartStyleIcon } from './ChartStyleIcon';
import { ChartStyleMenuBody } from './ChartStylePicker';
import { GlassCard, GlassPill } from './LiquidGlass';
import { useSlidingIndicator } from '../hooks/useSlidingIndicator';

const TIMEFRAMES: Timeframe[] = [
  '1D',
  '5D',
  '15m',
  '1H',
  '1M',
  '3M',
  '6M',
  'YTD',
  '1Y',
  '5Y',
  'MAX',
];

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
  customLines: CustomPriceLine[];
  onAddCustomLine: (price: number) => void;
  onClearCustomLines: () => void;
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
  customLines,
  onAddCustomLine,
  onClearCustomLines,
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
  const [drawMode, setDrawMode] = useState(false);
  const drawModeRef = useRef(false);
  useEffect(() => {
    drawModeRef.current = drawMode;
  }, [drawMode]);
  const onAddCustomLineRef = useRef(onAddCustomLine);
  useEffect(() => {
    onAddCustomLineRef.current = onAddCustomLine;
  }, [onAddCustomLine]);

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
    setDrawMode(false);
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
    if (!drawMode) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawMode(false);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [drawMode]);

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

  const periodReturnPct = useMemo(() => {
    if (visibleCandles.length < 2) return null;
    const first = visibleCandles[0].open || visibleCandles[0].close;
    const last = visibleCandles[visibleCandles.length - 1].close;
    if (first <= 0) return null;
    return ((last - first) / first) * 100;
  }, [visibleCandles]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || visibleCandles.length === 0) return;

    const textColor = isLight ? '#475569' : 'rgba(194, 203, 218, 0.78)';
    const gridColor = isLight ? 'rgba(15, 23, 42, 0.055)' : 'rgba(255, 255, 255, 0.05)';
    const borderColor = isLight ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.09)';
    const accentColor = getThemeAccent(theme, resolvedMode, accentPreset);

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
          separatorHoverColor: accentColor,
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
        barSpacing: visibleCandles.length > 180 ? 5 : visibleCandles.length > 80 ? 8 : 11,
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
      (quote?.change ??
        visibleCandles[visibleCandles.length - 1].close - visibleCandles[0].open) >= 0;
    const primaryLineColor = isUpOverall ? palette.up : palette.down;
    const baselineValue =
      isIntraday && quote?.prevClose && quote.prevClose > 0
        ? quote.prevClose
        : visibleCandles[0].open || visibleCandles[0].close;

    let mainSeries: ISeriesApi<any>;

    if (hasCompare) {
      mainSeries = chart.addSeries(
        LineSeries,
        {
          color: accentColor,
          lineWidth: 2,
          title: stock.symbol,
        },
        0
      );
      mainSeries.setData(
        visibleCandles.map((c) => ({ time: c.time as UTCTimestamp, value: c.close }))
      );

      for (const cmp of compareSeries) {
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
        cs.setData(cmp.candles.map((c) => ({ time: c.time as UTCTimestamp, value: c.close })));
      }
    } else {
      mainSeries = addMainPriceSeries(
        chart,
        visibleCandles,
        chartStyle,
        palette,
        accentColor,
        primaryLineColor,
        baselineValue,
        isUpOverall
      );
    }

    if (!hasCompare) {
      if (isIntraday && !replayActive && quote?.prevClose && quote.prevClose > 0 && chartStyle !== 'baseline') {
        mainSeries.createPriceLine({
          price: quote.prevClose,
          color: isLight ? 'rgba(100, 116, 139, 0.55)' : 'rgba(148, 163, 184, 0.42)',
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: t.prevClose,
        });
      }

      // Simulated Paper-Trade Entry Line during Replay
      if (replayActive && simShares > 0 && simEntryPrice !== null) {
        mainSeries.createPriceLine({
          price: simEntryPrice,
          color: '#10b981',
          lineWidth: 2,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: `${t.simEntryLine} ${formatPlainPrice(simEntryPrice)}`,
        });
      }

      // Real Personal Position Cost Line (hidden in privacy mode or replay mode)
      if (!replayActive && !privacyMode && position && position.shares > 0 && position.avgCost > 0) {
        mainSeries.createPriceLine({
          price: position.avgCost,
          color: isLight ? '#0284c7' : '#38bdf8',
          lineWidth: 1,
          lineStyle: LineStyle.LargeDashed,
          axisLabelVisible: true,
          title: `${t.costBasisLine} (${position.shares})`,
        });
      }

      // Active Price Alert Target Lines
      if (!replayActive) {
        for (const al of activeAlerts) {
          if (!al.enabled || al.triggered) continue;
          mainSeries.createPriceLine({
            price: al.targetPrice,
            color: '#f59e0b',
            lineWidth: 1,
            lineStyle: LineStyle.Dotted,
            axisLabelVisible: true,
            title: `${al.condition === 'above' ? '≥' : '≤'} ${formatPlainPrice(al.targetPrice)}`,
          });
        }

        // Automatic Pivot Support & Resistance Levels (when toggled from Quant panel)
        if (showPivots && pivots) {
          const levels = [
            { p: pivots.r2, title: 'R2', color: palette.up },
            { p: pivots.r1, title: 'R1', color: palette.up },
            { p: pivots.pivot, title: 'P', color: isLight ? '#64748b' : '#94a3b8' },
            { p: pivots.s1, title: 'S1', color: palette.down },
            { p: pivots.s2, title: 'S2', color: palette.down },
          ];
          for (const lv of levels) {
            mainSeries.createPriceLine({
              price: lv.p,
              color: lv.color,
              lineWidth: 1,
              lineStyle: LineStyle.SparseDotted,
              axisLabelVisible: true,
              title: lv.title,
            });
          }
        }

        // User's Custom Drawn Horizontal Reference Lines (persisted in drawings.json)
        for (const line of customLines) {
          mainSeries.createPriceLine({
            price: line.price,
            color: line.color || '#8b5cf6',
            lineWidth: 1,
            lineStyle: LineStyle.Solid,
            axisLabelVisible: true,
            title: line.label || `${t.customLineLabel} ${formatPlainPrice(line.price)}`,
          });
        }
      }

      // Technical Overlays (computed strictly over visibleCandles — zero lookahead during Replay!)
      if (activeOverlays.includes('MA')) {
        const maConfigs = [
          { p: 5, color: isLight ? '#d97706' : '#fbbf24' },
          { p: 10, color: isLight ? '#0284c7' : '#38bdf8' },
          { p: 20, color: isLight ? '#7c3aed' : '#a78bfa' },
          { p: 60, color: isLight ? '#be123c' : '#fb7185' },
        ];
        for (const cfg of maConfigs) {
          const pts = computeSMA(visibleCandles, cfg.p);
          if (pts.length > 0) {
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
            s.setData(pts.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
          }
        }
      }

      if (activeOverlays.includes('EMA')) {
        const ema12 = computeEMA(visibleCandles, 12);
        const ema26 = computeEMA(visibleCandles, 26);
        if (ema12.length > 0) {
          const s1 = chart.addSeries(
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
          s1.setData(ema12.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
        }
        if (ema26.length > 0) {
          const s2 = chart.addSeries(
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
          s2.setData(ema26.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
        }
      }

      if (activeOverlays.includes('BOLL')) {
        const boll = computeBollingerBands(visibleCandles, 20, 2);
        if (boll.length > 0) {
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
          upper.setData(boll.map((b) => ({ time: b.time as UTCTimestamp, value: b.upper })));
          mid.setData(boll.map((b) => ({ time: b.time as UTCTimestamp, value: b.middle })));
          lower.setData(boll.map((b) => ({ time: b.time as UTCTimestamp, value: b.lower })));
        }
      }

      if (activeOverlays.includes('VWAP')) {
        const vwap = computeVWAP(visibleCandles);
        if (vwap.length > 0) {
          const s = chart.addSeries(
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
          s.setData(vwap.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
        }
      }

      if (customOverlay && customOverlay.points.length > 0) {
        const s = chart.addSeries(
          LineSeries,
          {
            color: isLight ? '#6366f1' : '#818cf8',
            lineWidth: 2,
            priceLineVisible: false,
            lastValueVisible: true,
            crosshairMarkerVisible: true,
            title: customOverlay.label,
          },
          0
        );
        s.setData(
          customOverlay.points.map((p) => ({
            time: p.time as UTCTimestamp,
            value: p.value,
          }))
        );
      }
    }

    // Sub-Indicator Panes
    let nextPane = 1;

    if (activeSubs.includes('VOL')) {
      const volPaneIdx = nextPane++;
      const volSeries = chart.addSeries(
        HistogramSeries,
        {
          priceFormat: { type: 'volume' },
          priceLineVisible: false,
          lastValueVisible: false,
        },
        volPaneIdx
      );
      volSeries.setData(
        visibleCandles.map((c) => ({
          time: c.time as UTCTimestamp,
          value: c.volume,
          color: c.close >= c.open ? palette.upBorder : palette.downBorder,
        }))
      );
    }

    if (!hasCompare && activeSubs.includes('MACD')) {
      const macd = computeMACD(visibleCandles);
      if (macd.length > 0) {
        const macdPaneIdx = nextPane++;
        const hist = chart.addSeries(
          HistogramSeries,
          { priceLineVisible: false, lastValueVisible: false },
          macdPaneIdx
        );
        hist.setData(
          macd.map((p) => ({
            time: p.time as UTCTimestamp,
            value: p.histogram,
            color: p.histogram >= 0 ? palette.upBorder : palette.downBorder,
          }))
        );
        const dif = chart.addSeries(
          LineSeries,
          { color: isLight ? '#0284c7' : '#38bdf8', lineWidth: 1, priceLineVisible: false, lastValueVisible: false },
          macdPaneIdx
        );
        dif.setData(macd.map((p) => ({ time: p.time as UTCTimestamp, value: p.macd })));
        const dea = chart.addSeries(
          LineSeries,
          { color: isLight ? '#d97706' : '#fbbf24', lineWidth: 1, priceLineVisible: false, lastValueVisible: false },
          macdPaneIdx
        );
        dea.setData(macd.map((p) => ({ time: p.time as UTCTimestamp, value: p.signal })));
      }
    }

    if (!hasCompare && activeSubs.includes('RSI')) {
      const rsi = computeRSI(visibleCandles, 14);
      if (rsi.length > 0) {
        const rsiPaneIdx = nextPane++;
        const rsiLine = chart.addSeries(
          LineSeries,
          { color: isLight ? '#7c3aed' : '#c084fc', lineWidth: 2, priceLineVisible: false },
          rsiPaneIdx
        );
        rsiLine.setData(rsi.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
        rsiLine.createPriceLine({
          price: 70,
          color: 'rgba(220, 38, 38, 0.35)',
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: false,
          title: '70',
        });
        rsiLine.createPriceLine({
          price: 30,
          color: 'rgba(22, 163, 74, 0.35)',
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: false,
          title: '30',
        });
      }
    }

    if (!hasCompare && activeSubs.includes('KDJ')) {
      const kdj = computeKDJ(visibleCandles, 9);
      if (kdj.length > 0) {
        const kdjPaneIdx = nextPane++;
        const kLine = chart.addSeries(
          LineSeries,
          { color: isLight ? '#d97706' : '#fbbf24', lineWidth: 1, priceLineVisible: false, lastValueVisible: false },
          kdjPaneIdx
        );
        const dLine = chart.addSeries(
          LineSeries,
          { color: isLight ? '#0284c7' : '#38bdf8', lineWidth: 1, priceLineVisible: false, lastValueVisible: false },
          kdjPaneIdx
        );
        const jLine = chart.addSeries(
          LineSeries,
          { color: isLight ? '#be185d' : '#f472b6', lineWidth: 1, priceLineVisible: false, lastValueVisible: false },
          kdjPaneIdx
        );
        kLine.setData(kdj.map((p) => ({ time: p.time as UTCTimestamp, value: p.k })));
        dLine.setData(kdj.map((p) => ({ time: p.time as UTCTimestamp, value: p.d })));
        jLine.setData(kdj.map((p) => ({ time: p.time as UTCTimestamp, value: p.j })));
      }
    }

    const panes = chart.panes();
    if (panes.length > 1) {
      panes[0].setStretchFactor(3.4);
      for (let i = 1; i < panes.length; i++) {
        panes[i].setStretchFactor(1);
        panes[i].priceScale('right').applyOptions({ mode: PriceScaleMode.Normal });
      }
    }

    chart.timeScale().fitContent();

    chart.subscribeCrosshairMove((param) => {
      if (!param.time || typeof param.time !== 'number') {
        setHoveredCandle(null);
        return;
      }
      const found = candleMap.get(param.time);
      setHoveredCandle(found ?? null);
    });

    // Click-to-place custom horizontal price reference line when Draw Mode is active
    chart.subscribeClick((param) => {
      if (!drawModeRef.current || !param.point) return;
      const price = mainSeries.coordinateToPrice(param.point.y);
      if (price !== null && Number.isFinite(price) && price > 0) {
        onAddCustomLineRef.current(Number(price.toFixed(2)));
        setDrawMode(false);
      }
    });

    return () => {
      chart.remove();
      chartRef.current = null;
    };
  }, [
    stock.symbol,
    visibleCandles,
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
    quote?.prevClose,
    quote?.change,
    candleMap,
    t.prevClose,
    t.costBasisLine,
    t.simEntryLine,
    t.customLineLabel,
    compareSeries,
    hasCompare,
    position,
    privacyMode,
    activeAlerts,
    showPivots,
    pivots,
    customLines,
    customOverlay,
    replayActive,
    simShares,
    simEntryPrice,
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
    chartRef.current?.timeScale().fitContent();
  };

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
            {TIMEFRAMES.map((tf) => {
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

          {/* Draw Custom Price Level */}
          <GlassPill
            size="xs"
            active={drawMode}
            onClick={() => setDrawMode((d) => !d)}
            title={t.drawLineHint}
            className="group"
          >
            <PenLine
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                drawMode ? '-rotate-12 scale-105 text-[var(--accent)]' : 'group-hover:-rotate-12'
              }`}
            />
            {showToolLabels && <span>{t.drawLine}</span>}
          </GlassPill>

          {customLines.length > 0 && (
            <GlassPill
              size="xs"
              onClick={onClearCustomLines}
              title={t.clearLines}
              className="group animate-fade-scale hover:text-red-500"
            >
              <Trash2 className="w-3 h-3 transition-transform duration-150 group-hover:scale-110" />
              <span className="font-num text-[10px]">{customLines.length}</span>
            </GlassPill>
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
        className={`relative flex-1 w-full rounded-[16px] overflow-hidden ${
          compactVertical ? 'min-h-[150px]' : 'min-h-[210px]'
        } ${drawMode ? 'cursor-crosshair ring-1 ring-[var(--accent)]' : ''}`}
      >
        {drawMode && (
          <div className="pointer-events-auto absolute top-2 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-2 pl-3 pr-1.5 py-1 rounded-full liquid-popover text-[11px] font-medium text-[var(--accent)] animate-bar-up">
            <span>{t.drawLineHint}</span>
            <button
              type="button"
              onClick={() => setDrawMode(false)}
              className="p-0.5 rounded-full hover:bg-[var(--glass-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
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

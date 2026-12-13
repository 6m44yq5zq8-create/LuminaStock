import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ColorType,
  createChart,
  CrosshairMode,
  HistogramSeries,
  LineStyle,
  type IChartApi,
  type ISeriesApi,
  type LogicalRange,
  type TickMarkType,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import { Maximize2, RefreshCw } from 'lucide-react';
import type {
  AccentPreset,
  CandlePoint,
  ColorScheme,
  DataSourceMode,
  GlassTheme,
  IntradayDepth,
  ResolvedAppearance,
  SplitPaneConfig,
  StockIdentifier,
  StockQuote,
  Timeframe,
} from '../../shared/types';
import {
  SPLIT_PANE_PERIODS,
  computeInitialLogicalRange,
  formatMultiDayIntradayTickMark,
  isMultiDayIntradayTimeframe,
} from '../../shared/timeframeUtils';
import type { FullTranslationDict } from '../i18n/extra';
import { getThemeAccent } from '../theme/themes';
import { formatPlainPrice, formatSigned, getTrendPalette } from '../utils/format';
import {
  createMainPriceSeriesHandle,
  type MainPriceSeriesHandle,
  type SeriesTrendColors,
} from '../utils/chartSeries';
import { api } from '../services/api';
import { AnchoredPopover } from './AnchoredPopover';
import { ChartStyleIcon } from './ChartStyleIcon';
import { ChartStyleMenuBody } from './ChartStylePicker';
import { GlassCard, GlassPill } from './LiquidGlass';

const QUICK_TFS: Timeframe[] = SPLIT_PANE_PERIODS;

export type { SplitPaneConfig };

interface SingleSplitPaneProps {
  paneIndex: number;
  config: SplitPaneConfig;
  isActive: boolean;
  dataSource: DataSourceMode;
  intradayDepth?: IntradayDepth;
  refreshIntervalSec?: number;
  liveQuote?: StockQuote;
  colorScheme: ColorScheme;
  theme: GlassTheme;
  accentPreset?: AccentPreset;
  resolvedMode: ResolvedAppearance;
  compactVertical?: boolean;
  t: FullTranslationDict;
  onFocus: () => void;
  onUpdateConfig: (patch: Partial<SplitPaneConfig>) => void;
  onExpandSingle: () => void;
}

const SplitChartPane: React.FC<SingleSplitPaneProps> = ({
  paneIndex,
  config,
  isActive,
  dataSource,
  intradayDepth = 'standard',
  refreshIntervalSec = 30,
  liveQuote,
  colorScheme,
  theme,
  accentPreset = 'auto',
  resolvedMode,
  compactVertical = false,
  t,
  onFocus,
  onUpdateConfig,
  onExpandSingle,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const mainHandleRef = useRef<MainPriceSeriesHandle | null>(null);
  const volSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const savedLogicalRangeRef = useRef<LogicalRange | null>(null);
  const lastContextSigRef = useRef('');
  const lastFetchKeyRef = useRef('');
  const justCreatedRef = useRef(false);
  const reqIdRef = useRef(0);
  const candlesRef = useRef<CandlePoint[]>([]);
  const styleBtnRef = useRef<HTMLDivElement>(null);

  const [styleMenuOpen, setStyleMenuOpen] = useState(false);
  const [candles, setCandles] = useState<CandlePoint[]>([]);
  const [quote, setQuote] = useState<StockQuote | null>(null);
  const [isIntraday, setIsIntraday] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const palette = useMemo(
    () => getTrendPalette(colorScheme, resolvedMode),
    [colorScheme, resolvedMode]
  );
  const isLight = resolvedMode === 'light';
  const accent = getThemeAccent(theme, resolvedMode, accentPreset);

  const displayQuote = useMemo(() => {
    if (liveQuote && (!quote || liveQuote.timestamp >= quote.timestamp)) {
      return liveQuote;
    }
    return quote;
  }, [liveQuote, quote]);

  const latestDataRef = useRef<{
    candles: CandlePoint[];
    quote: StockQuote | null;
    isIntraday: boolean;
    palette: SeriesTrendColors & { upBg: string; downBg: string };
    accentColor: string;
  }>({
    candles: [],
    quote: null,
    isIntraday: false,
    palette,
    accentColor: accent,
  });
  latestDataRef.current = {
    candles,
    quote: displayQuote,
    isIntraday,
    palette,
    accentColor: accent,
  };

  const fetchPaneData = useCallback(
    async (silent = false, forceRefresh = false) => {
      const reqId = ++reqIdRef.current;
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const res = await api.getChartData(
          config.stock,
          config.timeframe,
          dataSource,
          forceRefresh
        );
        if (reqId !== reqIdRef.current) return;
        candlesRef.current = res.candles;
        setCandles(res.candles);
        setQuote(res.quote);
        setIsIntraday(res.isIntraday);
        setError(null);
      } catch (err: any) {
        if (reqId !== reqIdRef.current) return;
        if (!silent && candlesRef.current.length === 0) {
          setError(err?.message || 'Network error');
        }
      } finally {
        if (reqId === reqIdRef.current) {
          setLoading(false);
        }
      }
    },
    [
      config.stock,
      config.timeframe,
      dataSource,
      config.timeframe === '15m' || config.timeframe === '1H' ? intradayDepth : 'standard',
    ]
  );

  useEffect(() => {
    const effectiveDepth =
      config.timeframe === '15m' || config.timeframe === '1H' ? intradayDepth : 'standard';
    const fetchKey = `${config.stock.id}:${config.timeframe}:${dataSource}:${effectiveDepth}`;
    const isContextSwitch = lastFetchKeyRef.current !== fetchKey;
    if (isContextSwitch) {
      lastFetchKeyRef.current = fetchKey;
      candlesRef.current = [];
      setCandles([]);
    }
    fetchPaneData(false, !isContextSwitch && reloadNonce > 0);
  }, [fetchPaneData, config.stock.id, config.timeframe, dataSource, reloadNonce]);

  useEffect(() => {
    if (!refreshIntervalSec || refreshIntervalSec <= 0) return;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchPaneData(true, false);
    }, refreshIntervalSec * 1000);
    return () => clearInterval(timer);
  }, [refreshIntervalSec, fetchPaneData]);

  const hasCandles = candles.length > 0;

  // Effect 1: Chart & Series Structure Lifecycle (preserves zoom/pan across live updates)
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !hasCandles) return;

    const contextSig = `${config.stock.id}:${config.timeframe}:${isIntraday ? 1 : 0}`;
    if (lastContextSigRef.current !== contextSig) {
      lastContextSigRef.current = contextSig;
      savedLogicalRangeRef.current = null;
    }

    const snap = latestDataRef.current;
    if (snap.candles.length === 0) return;

    const textColor = isLight ? '#475569' : 'rgba(194, 203, 218, 0.78)';
    const gridColor = isLight ? 'rgba(15, 23, 42, 0.055)' : 'rgba(255, 255, 255, 0.05)';
    const borderColor = isLight ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.09)';

    const chart = createChart(el, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor,
        fontFamily: "'SF Mono', 'JetBrains Mono', ui-monospace, monospace",
        fontSize: 10,
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: gridColor },
        horzLines: { color: gridColor },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { width: 1, style: LineStyle.Dashed },
        horzLine: { width: 1, style: LineStyle.Dashed },
      },
      rightPriceScale: {
        borderColor,
        scaleMargins: { top: 0.08, bottom: 0.22 },
      },
      timeScale: {
        borderColor,
        timeVisible: isIntraday,
        secondsVisible: false,
        rightOffset: 4,
        tickMarkFormatter:
          isIntraday && isMultiDayIntradayTimeframe(config.timeframe)
            ? (time: Time, tickMarkType: TickMarkType) =>
                typeof time === 'number'
                  ? formatMultiDayIntradayTickMark(time, tickMarkType)
                  : null
            : undefined,
      },
    });
    chartRef.current = chart;

    const isUpOverall =
      (snap.quote?.change ?? snap.candles[snap.candles.length - 1].close - snap.candles[0].open) >= 0;
    const primaryColor = isUpOverall ? snap.palette.up : snap.palette.down;
    const baselineValue =
      snap.isIntraday && snap.quote?.prevClose
        ? snap.quote.prevClose
        : snap.candles[0].open || snap.candles[0].close;

    mainHandleRef.current = createMainPriceSeriesHandle(
      chart,
      snap.candles,
      config.style,
      snap.palette,
      snap.accentColor,
      primaryColor,
      baselineValue,
      isUpOverall
    );

    const vol = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: '',
      priceLineVisible: false,
      lastValueVisible: false,
    });
    vol.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    vol.setData(
      snap.candles.map((c) => ({
        time: c.time as UTCTimestamp,
        value: c.volume,
        color: c.close >= c.open ? snap.palette.upBg : snap.palette.downBg,
      }))
    );
    volSeriesRef.current = vol;

    if (savedLogicalRangeRef.current) {
      try {
        chart.timeScale().setVisibleLogicalRange(savedLogicalRangeRef.current);
      } catch {
        chart.timeScale().fitContent();
      }
    } else {
      const initRange = computeInitialLogicalRange(snap.candles.length, config.timeframe, 3);
      if (initRange) {
        const logicalRange = initRange as LogicalRange;
        chart.timeScale().setVisibleLogicalRange(logicalRange);
        savedLogicalRangeRef.current = logicalRange;
      } else {
        chart.timeScale().fitContent();
      }
    }
    justCreatedRef.current = true;

    chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
      if (range) savedLogicalRangeRef.current = range;
    });

    return () => {
      const range = chart.timeScale().getVisibleLogicalRange();
      if (range) savedLogicalRangeRef.current = range;
      mainHandleRef.current = null;
      volSeriesRef.current = null;
      chart.remove();
      chartRef.current = null;
    };
  }, [
    hasCandles,
    config.stock.id,
    config.timeframe,
    config.style,
    isIntraday,
    isLight,
    palette,
    theme,
    accentPreset,
    resolvedMode,
  ]);

  // Effect 2: In-Place Data Update preserving zoom/pan
  useEffect(() => {
    if (justCreatedRef.current) {
      justCreatedRef.current = false;
      return;
    }
    const chart = chartRef.current;
    const handle = mainHandleRef.current;
    if (!chart || !handle || candles.length === 0) return;

    const prevRange = chart.timeScale().getVisibleLogicalRange();

    const isUpOverall =
      (displayQuote?.change ?? candles[candles.length - 1].close - candles[0].open) >= 0;
    const primaryColor = isUpOverall ? palette.up : palette.down;
    const baselineValue =
      isIntraday && displayQuote?.prevClose
        ? displayQuote.prevClose
        : candles[0].open || candles[0].close;

    handle.updateData(
      candles,
      palette,
      accent,
      primaryColor,
      baselineValue,
      isUpOverall
    );

    if (volSeriesRef.current) {
      volSeriesRef.current.setData(
        candles.map((c) => ({
          time: c.time as UTCTimestamp,
          value: c.volume,
          color: c.close >= c.open ? palette.upBg : palette.downBg,
        }))
      );
    }

    if (prevRange) {
      try {
        chart.timeScale().setVisibleLogicalRange(prevRange);
      } catch {
        // Ignore invalid range during context transitions
      }
    }
  }, [candles, displayQuote?.change, displayQuote?.prevClose, isIntraday, palette, accent]);

  const isUp = (displayQuote?.change ?? 0) >= 0;
  const trendColor = displayQuote ? (isUp ? palette.up : palette.down) : palette.flat;

  return (
    <GlassCard
      elevated
      onClick={onFocus}
      style={isActive ? { borderColor: accent } : undefined}
      className="flex flex-col min-h-0 min-w-0 rounded-[20px] p-2.5 gap-2 overflow-hidden cursor-pointer"
    >
      {/* Compact Pane Header */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${isActive ? '' : 'opacity-25'}`}
            style={{ background: accent }}
          />
          <span className="font-num font-bold text-[13px] text-[var(--text-primary)] truncate">
            {config.stock.symbol}
          </span>
          <span className="text-[11px] text-[var(--text-muted)] truncate hidden xl:inline max-w-[110px]">
            {displayQuote?.name || config.stock.name}
          </span>
          <span className="font-num font-semibold text-xs text-[var(--text-primary)]">
            {displayQuote ? formatPlainPrice(displayQuote.price) : '—'}
          </span>
          {displayQuote && (
            <span
              className="font-num text-[10px] font-semibold px-1.5 py-[1px] rounded-full"
              style={{
                color: trendColor,
                backgroundColor: isUp ? palette.upBg : palette.downBg,
              }}
            >
              {formatSigned(displayQuote.changePercent, '%')}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-0.5 p-0.5 rounded-full glass-tile">
            {QUICK_TFS.map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => onUpdateConfig({ timeframe: tf })}
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium cursor-pointer transition-colors ${
                  config.timeframe === tf
                    ? 'liquid-pill-active text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t.timeframes[tf]}
              </button>
            ))}
          </div>

          <div ref={styleBtnRef} className="inline-flex shrink-0">
            <button
              type="button"
              onClick={() => setStyleMenuOpen((o) => !o)}
              title={`${t.chartStyle}: ${t.chartStyles[config.style]}`}
              className={`liquid-pill w-6 h-6 p-0 ${styleMenuOpen ? 'liquid-pill-active' : ''}`}
            >
              <ChartStyleIcon styleType={config.style} className="w-3 h-3 text-[var(--accent)]" />
            </button>

            <AnchoredPopover
              open={styleMenuOpen}
              anchorRef={styleBtnRef}
              onClose={() => setStyleMenuOpen(false)}
              menuId={`split-style-${paneIndex}`}
              width={310}
              align="auto"
              maxHeight={390}
              className="rounded-[20px] p-3 liquid-popover"
            >
              <ChartStyleMenuBody
                chartStyle={config.style}
                t={t}
                onSelect={(st) => {
                  onUpdateConfig({ style: st });
                  setStyleMenuOpen(false);
                }}
              />
            </AnchoredPopover>
          </div>

          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            title={t.refreshNow}
            className="liquid-pill w-6 h-6 p-0"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onExpandSingle}
            title={t.layoutSingle}
            className="liquid-pill w-6 h-6 p-0"
          >
            <Maximize2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Pane Canvas */}
      <div
        className={`relative flex-1 w-full rounded-[12px] overflow-hidden ${
          compactVertical ? 'min-h-[112px]' : 'min-h-[150px]'
        }`}
      >
        <div ref={containerRef} className="w-full h-full" />
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center backdrop-blur-[2px] bg-[var(--glass-bg)]">
            <div className="w-6 h-6 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
          </div>
        )}
        {!loading && error && candles.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center px-4">
            <span className="text-[11px] text-[var(--text-muted)] line-clamp-2">{error}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setReloadNonce((n) => n + 1);
              }}
              className="liquid-pill px-2.5 py-1 text-[11px]"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{t.retry}</span>
            </button>
          </div>
        )}
      </div>
    </GlassCard>
  );
};

interface MultiChartWorkspaceProps {
  paneCount: 2 | 4;
  panes: SplitPaneConfig[];
  activePaneIdx: number;
  dataSource: DataSourceMode;
  intradayDepth?: IntradayDepth;
  refreshIntervalSec?: number;
  liveQuotes?: Record<string, StockQuote>;
  colorScheme: ColorScheme;
  theme: GlassTheme;
  accentPreset?: AccentPreset;
  resolvedMode: ResolvedAppearance;
  containerWidth?: number;
  compactVertical?: boolean;
  t: FullTranslationDict;
  onFocusPane: (idx: number) => void;
  onUpdatePane: (idx: number, patch: Partial<SplitPaneConfig>) => void;
  onExpandPaneToSingle: (stock: StockIdentifier, timeframe: Timeframe) => void;
  onSwitchLayout: (mode: 'chart' | 'split-2' | 'split-4') => void;
}

export const MultiChartWorkspace: React.FC<MultiChartWorkspaceProps> = ({
  paneCount,
  panes,
  activePaneIdx,
  dataSource,
  intradayDepth = 'standard',
  refreshIntervalSec = 30,
  liveQuotes = {},
  colorScheme,
  theme,
  accentPreset = 'auto',
  resolvedMode,
  containerWidth,
  compactVertical = false,
  t,
  onFocusPane,
  onUpdatePane,
  onExpandPaneToSingle,
  onSwitchLayout,
}) => {
  const visiblePanes = panes.slice(0, paneCount);
  const twoCol = (containerWidth ?? 1000) >= 700;

  return (
    <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-2.5 overflow-hidden animate-view-in">
      {/* Compact Split Workspace Header */}
      <GlassCard elevated className="rounded-[18px] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <span className="text-[11.5px] text-[var(--text-secondary)] truncate">{t.splitHint}</span>

        <div className="flex items-center gap-1 shrink-0">
          <GlassPill size="xs" onClick={() => onSwitchLayout('chart')}>
            {t.layoutSingle}
          </GlassPill>
          <GlassPill size="xs" active={paneCount === 2} onClick={() => onSwitchLayout('split-2')}>
            {t.layoutSplit2}
          </GlassPill>
          <GlassPill size="xs" active={paneCount === 4} onClick={() => onSwitchLayout('split-4')}>
            {t.layoutSplit4}
          </GlassPill>
        </div>
      </GlassCard>

      {/* Responsive Split Grid: container-width aware 2-col vs stacked layout */}
      <div
        className={`flex-1 min-h-0 grid gap-2.5 ${
          paneCount === 2
            ? twoCol
              ? 'grid-cols-2 grid-rows-1'
              : 'grid-cols-1 grid-rows-2'
            : twoCol
            ? 'grid-cols-2 grid-rows-2'
            : 'grid-cols-1 grid-rows-4'
        }`}
      >
        {visiblePanes.map((pane, idx) => (
          <SplitChartPane
            key={`${idx}-${pane.stock.id}`}
            paneIndex={idx}
            config={pane}
            isActive={idx === activePaneIdx}
            dataSource={dataSource}
            intradayDepth={intradayDepth}
            refreshIntervalSec={refreshIntervalSec}
            liveQuote={liveQuotes[pane.stock.id]}
            colorScheme={colorScheme}
            theme={theme}
            accentPreset={accentPreset}
            resolvedMode={resolvedMode}
            compactVertical={compactVertical}
            t={t}
            onFocus={() => onFocusPane(idx)}
            onUpdateConfig={(patch) => onUpdatePane(idx, patch)}
            onExpandSingle={() => onExpandPaneToSingle(pane.stock, pane.timeframe)}
          />
        ))}
      </div>
    </div>
  );
};

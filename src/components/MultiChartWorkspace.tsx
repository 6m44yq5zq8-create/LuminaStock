import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ColorType,
  createChart,
  CrosshairMode,
  HistogramSeries,
  LineStyle,
  type IChartApi,
  type UTCTimestamp,
} from 'lightweight-charts';
import { Maximize2, RefreshCw } from 'lucide-react';
import type {
  AccentPreset,
  CandlePoint,
  ChartStyle,
  ColorScheme,
  DataSourceMode,
  GlassTheme,
  ResolvedAppearance,
  StockIdentifier,
  StockQuote,
  Timeframe,
} from '../../shared/types';
import type { FullTranslationDict } from '../i18n/extra';
import { getThemeAccent } from '../theme/themes';
import { formatPlainPrice, formatSigned, getTrendPalette } from '../utils/format';
import { addMainPriceSeries } from '../utils/chartSeries';
import { api } from '../services/api';
import { AnchoredPopover } from './AnchoredPopover';
import { ChartStyleIcon } from './ChartStyleIcon';
import { ChartStyleMenuBody } from './ChartStylePicker';
import { GlassCard, GlassPill } from './LiquidGlass';

const QUICK_TFS: Timeframe[] = ['1D', '5D', '1M', '3M', '1Y'];

export interface SplitPaneConfig {
  stock: StockIdentifier;
  timeframe: Timeframe;
  style: ChartStyle;
}

interface SingleSplitPaneProps {
  paneIndex: number;
  config: SplitPaneConfig;
  isActive: boolean;
  dataSource: DataSourceMode;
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
  const styleBtnRef = useRef<HTMLDivElement>(null);

  const [styleMenuOpen, setStyleMenuOpen] = useState(false);
  const [candles, setCandles] = useState<CandlePoint[]>([]);
  const [quote, setQuote] = useState<StockQuote | null>(null);
  const [isIntraday, setIsIntraday] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reloadNonce, setReloadNonce] = useState(0);

  const palette = useMemo(
    () => getTrendPalette(colorScheme, resolvedMode),
    [colorScheme, resolvedMode]
  );
  const isLight = resolvedMode === 'light';

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const res = await api.getChartData(config.stock, config.timeframe, dataSource);
        if (cancelled) return;
        setCandles(res.candles);
        setQuote(res.quote);
        setIsIntraday(res.isIntraday);
      } catch {
        if (!cancelled) setCandles([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [config.stock.id, config.timeframe, dataSource, reloadNonce]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || candles.length === 0) return;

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
      },
    });
    chartRef.current = chart;

    const isUpOverall =
      (quote?.change ?? candles[candles.length - 1].close - candles[0].open) >= 0;
    const primaryColor = isUpOverall ? palette.up : palette.down;
    const accentColor = getThemeAccent(theme, resolvedMode, accentPreset);
    const baselineValue =
      isIntraday && quote?.prevClose ? quote.prevClose : candles[0].open || candles[0].close;

    addMainPriceSeries(
      chart,
      candles,
      config.style,
      palette,
      accentColor,
      primaryColor,
      baselineValue,
      isUpOverall
    );

    // Subtle integrated bottom volume overlay so each pane stays ultra-clean
    const vol = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: '',
      priceLineVisible: false,
      lastValueVisible: false,
    });
    vol.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    vol.setData(
      candles.map((c) => ({
        time: c.time as UTCTimestamp,
        value: c.volume,
        color: c.close >= c.open ? palette.upBg : palette.downBg,
      }))
    );

    chart.timeScale().fitContent();

    return () => {
      chart.remove();
      chartRef.current = null;
    };
  }, [candles, config.style, isIntraday, isLight, palette, quote?.change, quote?.prevClose, theme, accentPreset, resolvedMode]);

  const isUp = (quote?.change ?? 0) >= 0;
  const trendColor = quote ? (isUp ? palette.up : palette.down) : palette.flat;
  const accent = getThemeAccent(theme, resolvedMode, accentPreset);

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
            {quote?.name || config.stock.name}
          </span>
          <span className="font-num font-semibold text-xs text-[var(--text-primary)]">
            {quote ? formatPlainPrice(quote.price) : '—'}
          </span>
          {quote && (
            <span
              className="font-num text-[10px] font-semibold px-1.5 py-[1px] rounded-full"
              style={{
                color: trendColor,
                backgroundColor: isUp ? palette.upBg : palette.downBg,
              }}
            >
              {formatSigned(quote.changePercent, '%')}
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
      </div>
    </GlassCard>
  );
};

interface MultiChartWorkspaceProps {
  paneCount: 2 | 4;
  panes: SplitPaneConfig[];
  activePaneIdx: number;
  dataSource: DataSourceMode;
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

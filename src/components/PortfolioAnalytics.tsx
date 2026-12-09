import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ColorType,
  createChart,
  CrosshairMode,
  LineSeries,
  LineStyle,
  type UTCTimestamp,
} from 'lightweight-charts';
import {
  ArrowLeft,
  BookOpen,
  Briefcase,
  Download,
  FileText,
  Image as ImageIcon,
  Link2,
  PieChart,
  Plus,
  RefreshCw,
  Scale,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  AccentPreset,
  AiDiagnosisResult,
  AiPortfolioDiagnosisInput,
  CandlePoint,
  ColorScheme,
  DataSourceMode,
  GlassTheme,
  JournalEntry,
  LanguageCode,
  PortfolioCurrency,
  ResolvedAppearance,
  StockIdentifier,
  StockPosition,
  StockQuote,
  Timeframe,
} from '../../shared/types';
import { normalizeBrokerSymbol } from '../../shared/symbolNormalizer';
import { MARKET_INDICES } from '../../electron/catalog';
import type { FullTranslationDict } from '../i18n/extra';
import { api } from '../services/api';
import { getThemeAccent } from '../theme/themes';
import { isCryptoAsset } from '../../shared/cryptoUtils';
import {
  formatPlainPrice,
  formatPrice,
  formatQuantity,
  formatSigned,
  getTrendPalette,
} from '../utils/format';
import {
  computeCorrelationMatrix,
  computeEquityCurveAndRisk,
  computePortfolioSummary,
  computeRebalancePlan,
} from '../utils/portfolioAnalytics';
import {
  buildPortfolioCsvReport,
  buildPortfolioMarkdownReport,
  renderPortfolioSummaryCardPng,
} from '../utils/portfolioReport';
import { GlassCard, GlassPill } from './LiquidGlass';

const CURRENCIES: PortfolioCurrency[] = ['USD', 'CNY', 'EUR', 'JPY', 'HKD', 'GBP'];
const CURVE_RANGES: Array<'1M' | '3M' | '6M' | '1Y'> = ['1M', '3M', '6M', '1Y'];
const BENCHMARKS: Array<{ stock: StockIdentifier; label: string }> = [
  { stock: MARKET_INDICES[0], label: 'S&P 500' },
  { stock: MARKET_INDICES[1], label: 'NASDAQ' },
  { stock: MARKET_INDICES[6], label: 'SSE Comp' },
  { stock: MARKET_INDICES[5], label: 'Hang Seng' },
  { stock: MARKET_INDICES[4], label: 'Nikkei 225' },
  {
    stock: {
      id: 'GLOBAL:BTC-USD',
      symbol: 'BTC-USD',
      yahooSymbol: 'BTC-USD',
      name: 'Bitcoin USD',
      market: 'GLOBAL',
      exchange: 'CRYPTO',
      currency: 'USD',
      assetType: 'CRYPTO',
    },
    label: 'Bitcoin',
  },
];

interface PortfolioAnalyticsProps {
  positions: Record<string, StockPosition>;
  stocksMap: Map<string, StockIdentifier>;
  quotes: Record<string, StockQuote>;
  fxRates: Record<string, number>;
  baseCurrency: PortfolioCurrency;
  dataSource: DataSourceMode;
  privacyMode: boolean;
  colorScheme: ColorScheme;
  theme: GlassTheme;
  accentPreset?: AccentPreset;
  resolvedMode: ResolvedAppearance;
  language?: LanguageCode;
  selectedStock: StockIdentifier;
  journal: JournalEntry[];
  containerWidth?: number;
  t: FullTranslationDict;
  onBaseCurrencyChange: (c: PortfolioCurrency) => void;
  onAddJournalEntry: (entry: Omit<JournalEntry, 'id' | 'createdAt'>) => void;
  onDeleteJournalEntry: (id: string) => void;
  onOpenBrokerSync: () => void;
  onOpenSettings?: () => void;
  onToast?: (msg: string) => void;
  onSelectStock: (stock: StockIdentifier) => void;
  onBackToChart: () => void;
}

export const PortfolioAnalytics: React.FC<PortfolioAnalyticsProps> = ({
  positions,
  stocksMap,
  quotes,
  fxRates,
  baseCurrency,
  dataSource,
  privacyMode,
  colorScheme,
  theme,
  accentPreset = 'auto',
  resolvedMode,
  language = 'en',
  selectedStock,
  journal,
  containerWidth,
  t,
  onBaseCurrencyChange,
  onAddJournalEntry,
  onDeleteJournalEntry,
  onOpenBrokerSync,
  onOpenSettings,
  onToast,
  onSelectStock,
  onBackToChart,
}) => {
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const [curveRange, setCurveRange] = useState<'1M' | '3M' | '6M' | '1Y'>('3M');
  const [benchmarkIdx, setBenchmarkIdx] = useState(0);
  const [allocTab, setAllocTab] = useState<'holding' | 'market' | 'currency'>('holding');
  const [bottomTab, setBottomTab] = useState<'rebalancer' | 'correlation' | 'journal'>('rebalancer');
  const [hoveredSliceKey, setHoveredSliceKey] = useState<string | null>(null);
  const [targetWeights, setTargetWeights] = useState<Record<string, number>>({});
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  // AI Portfolio Risk Diagnosis state
  const [aiDiagLoading, setAiDiagLoading] = useState(false);
  const [aiDiagResult, setAiDiagResult] = useState<AiDiagnosisResult | null>(null);
  const [aiDiagError, setAiDiagError] = useState<string | null>(null);

  // Trade Journal composer state
  const [journalSym, setJournalSym] = useState(selectedStock.symbol);
  const [journalAction, setJournalAction] = useState<'buy' | 'sell' | 'note'>('note');
  const [journalPrice, setJournalPrice] = useState('');
  const [journalShares, setJournalShares] = useState('');
  const [journalNote, setJournalNote] = useState('');

  // Cached historical candles for portfolio holdings & benchmark
  const candleCacheRef = useRef<Record<string, CandlePoint[]>>({});
  const [candlesByStockId, setCandlesByStockId] = useState<Record<string, CandlePoint[]>>({});
  const [benchmarkCandles, setBenchmarkCandles] = useState<CandlePoint[]>([]);
  const [curveLoading, setCurveLoading] = useState(false);

  const curveContainerRef = useRef<HTMLDivElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  const palette = useMemo(
    () => getTrendPalette(colorScheme, resolvedMode),
    [colorScheme, resolvedMode]
  );
  const isLight = resolvedMode === 'light';
  const accentColor = getThemeAccent(theme, resolvedMode, accentPreset);

  const summary = useMemo(
    () =>
      computePortfolioSummary(
        positions,
        stocksMap,
        quotes,
        fxRates,
        baseCurrency,
        accountFilter
      ),
    [positions, stocksMap, quotes, fxRates, baseCurrency, accountFilter]
  );

  // Sync journal symbol default if empty
  useEffect(() => {
    if (!journalSym) setJournalSym(selectedStock.symbol);
  }, [selectedStock.symbol, journalSym]);

  // Throttled fetch (3 concurrent requests max) for top holdings & selected benchmark
  const benchmarkStock = BENCHMARKS[benchmarkIdx]?.stock ?? MARKET_INDICES[0];
  const topHoldingSignature = summary.rows
    .slice(0, 12)
    .map((r) => r.stock.id)
    .join(',');

  useEffect(() => {
    let cancelled = false;
    const topRows = summary.rows.slice(0, 12);
    if (topRows.length === 0) {
      setCandlesByStockId({});
      setBenchmarkCandles([]);
      return;
    }

    (async () => {
      setCurveLoading(true);
      try {
        const nextMap: Record<string, CandlePoint[]> = {};
        const missingMap = new Map<string, StockIdentifier>();

        for (const r of topRows) {
          const cacheKey = `${r.stock.id}:${curveRange}:${dataSource}`;
          if (candleCacheRef.current[cacheKey]) {
            nextMap[r.stock.id] = candleCacheRef.current[cacheKey];
          } else if (!missingMap.has(r.stock.id)) {
            missingMap.set(r.stock.id, r.stock);
          }
        }

        const benchKey = `${benchmarkStock.id}:${curveRange}:${dataSource}`;
        let benchRes = candleCacheRef.current[benchKey];
        if (!benchRes && !missingMap.has(benchmarkStock.id)) {
          missingMap.set(benchmarkStock.id, benchmarkStock);
        }

        const missing = [...missingMap.values()];
        // Process in batches of 3 to avoid throttling public APIs
        for (let i = 0; i < missing.length; i += 3) {
          if (cancelled) return;
          const chunk = missing.slice(i, i + 3);
          const fetched = await Promise.allSettled(
            chunk.map((st) => api.getChartData(st, curveRange as Timeframe, dataSource))
          );
          fetched.forEach((res, idx) => {
            if (res.status === 'fulfilled') {
              const st = chunk[idx];
              candleCacheRef.current[`${st.id}:${curveRange}:${dataSource}`] = res.value.candles;
              if (st.id === benchmarkStock.id) {
                benchRes = res.value.candles;
              } else {
                nextMap[st.id] = res.value.candles;
              }
            }
          });
        }

        if (!cancelled) {
          setCandlesByStockId(nextMap);
          setBenchmarkCandles(benchRes || []);
        }
      } finally {
        if (!cancelled) setCurveLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topHoldingSignature, curveRange, benchmarkStock.id, dataSource]);

  const equity = useMemo(
    () =>
      computeEquityCurveAndRisk(
        summary.rows,
        candlesByStockId,
        benchmarkCandles,
        fxRates,
        baseCurrency
      ),
    [summary.rows, candlesByStockId, benchmarkCandles, fxRates, baseCurrency]
  );

  const correlation = useMemo(
    () => computeCorrelationMatrix(summary.rows, candlesByStockId, 8),
    [summary.rows, candlesByStockId]
  );

  const rebalanceRows = useMemo(
    () => computeRebalancePlan(summary.rows, targetWeights),
    [summary.rows, targetWeights]
  );

  const totalTargetWeightPct = useMemo(
    () => rebalanceRows.reduce((sum, rb) => sum + rb.targetWeightPct, 0),
    [rebalanceRows]
  );

  // Render Lightweight Charts Equity Curve vs Benchmark
  useEffect(() => {
    const el = curveContainerRef.current;
    if (!el || equity.portfolioSeries.length < 2) return;

    const textColor = isLight ? '#475569' : 'rgba(194, 203, 218, 0.78)';
    const gridColor = isLight ? 'rgba(15, 23, 42, 0.05)' : 'rgba(255, 255, 255, 0.05)';
    const borderColor = isLight ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.09)';

    const chart = createChart(el, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor,
        fontFamily: "'SF Mono', 'JetBrains Mono', ui-monospace, monospace",
        fontSize: 10.5,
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
        scaleMargins: { top: 0.1, bottom: 0.1 },
      },
      timeScale: {
        borderColor,
        rightOffset: 4,
      },
    });

    const portSeries = chart.addSeries(LineSeries, {
      color: accentColor,
      lineWidth: 2,
      priceFormat: { type: 'custom', formatter: (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}%` },
    });
    portSeries.setData(
      equity.portfolioSeries.map((p) => ({ time: p.time as UTCTimestamp, value: p.value }))
    );
    portSeries.createPriceLine({
      price: 0,
      color: isLight ? 'rgba(100, 116, 139, 0.35)' : 'rgba(148, 163, 184, 0.30)',
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: false,
      title: '',
    });

    if (equity.benchmarkSeries.length >= 2) {
      const benchSeries = chart.addSeries(LineSeries, {
        color: isLight ? 'rgba(100, 116, 139, 0.72)' : 'rgba(148, 163, 184, 0.65)',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        priceFormat: { type: 'custom', formatter: (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}%` },
      });
      benchSeries.setData(
        equity.benchmarkSeries.map((p) => ({ time: p.time as UTCTimestamp, value: p.value }))
      );
    }

    chart.timeScale().fitContent();
    return () => chart.remove();
  }, [equity.portfolioSeries, equity.benchmarkSeries, accentColor, isLight]);

  const localizedMarketSlices = summary.byMarket.map((sl) => ({
    ...sl,
    label:
      sl.key === 'CRYPTO'
        ? t.assetFilterCrypto
        : sl.key === 'COMMODITY'
        ? t.assetFilterCommodities
        : sl.label,
  }));

  const activeSlices =
    allocTab === 'holding'
      ? summary.byHolding
      : allocTab === 'market'
      ? localizedMarketSlices
      : summary.byCurrency;

  const handleEqualWeight = () => {
    const n = summary.rows.length;
    if (n === 0) return;
    const baseEq = Number((100 / n).toFixed(1));
    const next: Record<string, number> = {};
    let allocated = 0;
    summary.rows.forEach((r, idx) => {
      if (idx === n - 1) {
        next[r.rowKey] = Number(Math.max(0, 100 - allocated).toFixed(1));
      } else {
        next[r.rowKey] = baseEq;
        allocated += baseEq;
      }
    });
    setTargetWeights(next);
  };

  const handleAddJournalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const sym = journalSym.trim().toUpperCase();
    const note = journalNote.trim();
    if (!sym || !note) return;

    const matchedRow = summary.rows.find((r) => r.stock.symbol.toUpperCase() === sym);
    let resolvedStockId = matchedRow?.stock.id;
    if (!resolvedStockId) {
      for (const st of stocksMap.values()) {
        if (st.symbol.toUpperCase() === sym) {
          resolvedStockId = st.id;
          break;
        }
      }
    }
    if (!resolvedStockId && selectedStock.symbol.toUpperCase() === sym) {
      resolvedStockId = selectedStock.id;
    }
    if (!resolvedStockId) {
      resolvedStockId = normalizeBrokerSymbol(sym).id;
    }

    const numPrice = Number(journalPrice);
    const numShares = Number(journalShares);
    onAddJournalEntry({
      stockId: resolvedStockId,
      symbol: sym,
      action: journalAction,
      price: Number.isFinite(numPrice) && numPrice > 0 ? numPrice : undefined,
      shares: Number.isFinite(numShares) && numShares > 0 ? numShares : undefined,
      note,
    });
    setJournalPrice('');
    setJournalShares('');
    setJournalNote('');
  };

  const maskMoney = (formatted: string) => (privacyMode ? '••••••••' : formatted);

  const corrTileStyle = (v: number | null, isDiag: boolean): React.CSSProperties => {
    if (isDiag) {
      return {
        backgroundColor: 'var(--accent-soft)',
        color: 'var(--accent)',
      };
    }
    if (v === null) return { backgroundColor: 'var(--glass-subtle)', color: 'var(--text-muted)' };
    if (v >= 0.6) {
      return {
        backgroundColor: isLight ? 'rgba(239, 68, 68, 0.22)' : 'rgba(239, 68, 68, 0.26)',
        color: isLight ? '#b91c1c' : '#fca5a5',
      };
    }
    if (v >= 0.25) {
      return {
        backgroundColor: isLight ? 'rgba(245, 158, 11, 0.16)' : 'rgba(245, 158, 11, 0.20)',
        color: isLight ? '#92400e' : '#fcd34d',
      };
    }
    if (v <= -0.15) {
      return {
        backgroundColor: isLight ? 'rgba(16, 185, 129, 0.22)' : 'rgba(16, 185, 129, 0.24)',
        color: isLight ? '#047857' : '#6ee7b7',
      };
    }
    return {
      backgroundColor: 'var(--glass-subtle)',
      color: 'var(--text-secondary)',
    };
  };

  // Close export popover on outside click
  useEffect(() => {
    if (!exportMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [exportMenuOpen]);

  const buildReportInput = () => ({
    accountFilter,
    baseCurrency,
    benchmarkLabel: BENCHMARKS[benchmarkIdx]?.label || 'S&P 500',
    curveRange,
    privacyMode,
    summary,
    equity,
    correlations: correlation,
    journal,
    aiDiagnosis: aiDiagResult?.content ?? null,
  });

  const handleExportMarkdown = async () => {
    setExportMenuOpen(false);
    const md = buildPortfolioMarkdownReport(buildReportInput());
    const dateTag = new Date().toISOString().slice(0, 10);
    const res = await api.exportMarkdownFile(`LuminaStock-Portfolio-${dateTag}.md`, md);
    if (res?.ok) onToast?.(t.exportedMarkdown);
  };

  const handleExportCsv = async () => {
    setExportMenuOpen(false);
    const csv = buildPortfolioCsvReport(buildReportInput());
    const dateTag = new Date().toISOString().slice(0, 10);
    const res = await api.exportCsvFile(csv, `LuminaStock-Portfolio-${dateTag}.csv`);
    if (res?.saved) onToast?.(t.exportedCsv);
  };

  const handleExportPngCard = async () => {
    setExportMenuOpen(false);
    const dataUrl = renderPortfolioSummaryCardPng(buildReportInput(), resolvedMode);
    if (!dataUrl) return;
    const dateTag = new Date().toISOString().slice(0, 10);
    const res = await api.saveChartImage(dataUrl, `LuminaStock-Portfolio-${dateTag}.png`);
    if (res?.saved) onToast?.(t.exportedPngCard);
  };

  const handleRunPortfolioAiDiagnosis = async () => {
    if (summary.rows.length === 0) return;
    setAiDiagLoading(true);
    setAiDiagError(null);
    try {
      const pairs: Array<{ pair: string; corr: number }> = [];
      for (let i = 0; i < correlation.symbols.length; i++) {
        for (let j = i + 1; j < correlation.symbols.length; j++) {
          const c = correlation.matrix[i]?.[j];
          if (typeof c === 'number' && Number.isFinite(c)) {
            pairs.push({
              pair: `${correlation.symbols[i]}/${correlation.symbols[j]}`,
              corr: Number(c.toFixed(2)),
            });
          }
        }
      }
      pairs.sort((a, b) => Math.abs(b.corr) - Math.abs(a.corr));

      const snapshot: AiPortfolioDiagnosisInput = {
        baseCurrency,
        holdingsCount: summary.rows.length,
        totalPnlPct: summary.totalPnlPct,
        portfolioReturnPct: equity.portfolioReturnPct,
        benchmarkLabel: BENCHMARKS[benchmarkIdx]?.label || 'S&P 500',
        benchmarkReturnPct: equity.benchmarkReturnPct,
        alphaPct: equity.alphaPct,
        annualizedVolPct: equity.annualizedVolPct,
        maxDrawdownPct: equity.maxDrawdownPct,
        hhiIndex: summary.hhiIndex,
        concentrationRating: summary.concentrationRating,
        top3WeightPct: summary.top3WeightPct,
        holdings: summary.rows.slice(0, 20).map((r) => ({
          symbol: r.stock.symbol,
          market: r.stock.market,
          currency: r.currency,
          weightPct: r.weightPct,
          pnlPct: r.totalPnlPct,
        })),
        marketWeights: summary.byMarket.map((m) => ({
          market: m.label,
          weightPct: m.weightPct,
        })),
        currencyWeights: summary.byCurrency.map((c) => ({
          currency: c.label,
          weightPct: c.weightPct,
        })),
        topCorrelations: pairs.slice(0, 6),
      };

      const res = await api.aiDiagnosePortfolio(snapshot, language);
      setAiDiagResult(res);
    } catch (err: any) {
      setAiDiagError(err?.message || 'AI portfolio diagnosis failed.');
    } finally {
      setAiDiagLoading(false);
    }
  };

  // SVG Donut ring geometry
  const R = 44;
  const CIRC = 2 * Math.PI * R;
  let runningOffset = 0;

  return (
    <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-2.5 overflow-hidden animate-view-in">
      {/* Header Bar */}
      <GlassCard elevated className="rounded-[20px] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <PieChart className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <h1 className="text-[15px] font-semibold text-[var(--text-primary)] truncate">
              {t.portfolioXray}
            </h1>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5 m-0 hidden sm:block">
            {t.portfolioSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {summary.accounts.length > 0 && (
            <div className="flex items-center gap-0.5 p-0.5 rounded-full glass-tile max-w-full sm:max-w-[380px] overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setAccountFilter('all')}
                className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium whitespace-nowrap cursor-pointer transition-all duration-150 ${
                  accountFilter === 'all'
                    ? 'liquid-pill-active text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t.allAccounts}
              </button>
              {summary.accounts.map((acc) => (
                <button
                  key={acc}
                  type="button"
                  onClick={() => setAccountFilter(acc)}
                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium whitespace-nowrap cursor-pointer transition-all duration-150 ${
                    accountFilter === acc
                      ? 'liquid-pill-active text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {acc}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-0.5 p-0.5 rounded-full glass-tile">
            {CURRENCIES.map((curr) => (
              <button
                key={curr}
                type="button"
                onClick={() => onBaseCurrencyChange(curr)}
                className={`px-2 py-0.5 rounded-full font-num text-[10.5px] font-medium cursor-pointer transition-all ${
                  baseCurrency === curr
                    ? 'liquid-pill-active text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {curr}
              </button>
            ))}
          </div>

          <GlassPill size="xs" onClick={onOpenBrokerSync}>
            <Link2 className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>{t.brokerSync}</span>
          </GlassPill>

          {summary.rows.length > 0 && (
            <div ref={exportMenuRef} className="relative">
              <GlassPill
                size="xs"
                active={exportMenuOpen}
                onClick={() => setExportMenuOpen((v) => !v)}
              >
                <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>{t.exportReportLabel}</span>
              </GlassPill>
              {exportMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-48 rounded-[16px] p-1.5 liquid-popover z-50 flex flex-col gap-0.5 animate-popover-in">
                  <button
                    type="button"
                    onClick={handleExportMarkdown}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-[10px] text-xs text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)] cursor-pointer text-left"
                  >
                    <FileText className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>{t.exportMarkdown}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-[10px] text-xs text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)] cursor-pointer text-left"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-500" />
                    <span>{t.exportCsvShort}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportPngCard}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-[10px] text-xs text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)] cursor-pointer text-left"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-amber-500" />
                    <span>{t.exportPngCard}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <GlassPill size="xs" active onClick={onBackToChart}>
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{t.backToChart}</span>
          </GlassPill>
        </div>
      </GlassCard>

      {summary.rows.length === 0 ? (
        <GlassCard
          elevated
          className="flex-1 rounded-[22px] flex flex-col items-center justify-center p-8 text-center gap-3"
        >
          <Briefcase className="w-10 h-10 text-[var(--accent)] opacity-60" />
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            {t.emptyHoldingsTitle}
          </h2>
          <p className="text-xs text-[var(--text-muted)] max-w-md m-0">{t.emptyHoldingsDesc}</p>
          <button
            type="button"
            onClick={onOpenBrokerSync}
            className="mt-1 inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>{t.brokerSync}</span>
          </button>
        </GlassCard>
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 flex flex-col gap-2.5">
          {/* 6-Tile KPI Strip */}
          <div
            className={`grid gap-2 shrink-0 ${
              (containerWidth ?? 1000) >= 920
                ? 'grid-cols-6'
                : (containerWidth ?? 1000) >= 580
                ? 'grid-cols-3'
                : 'grid-cols-2'
            }`}
          >
            <GlassCard
              className="rounded-[16px] px-3 py-2.5 animate-stagger-in hover:-translate-y-0.5"
              style={{ '--stagger-i': 0 } as React.CSSProperties}
            >
              <div className="text-[10px] text-[var(--text-muted)] truncate">{t.portfolioSummary}</div>
              <div className="font-num text-sm font-bold text-[var(--text-primary)] mt-0.5 truncate">
                {maskMoney(formatPrice(summary.totalValueBase, baseCurrency))}
              </div>
            </GlassCard>

            <GlassCard
              className="rounded-[16px] px-3 py-2.5 animate-stagger-in hover:-translate-y-0.5"
              style={{ '--stagger-i': 1 } as React.CSSProperties}
            >
              <div className="text-[10px] text-[var(--text-muted)] truncate">{t.totalPnl}</div>
              <div
                className="font-num text-sm font-bold mt-0.5 truncate"
                style={{ color: summary.totalPnlBase >= 0 ? palette.up : palette.down }}
              >
                {privacyMode
                  ? formatSigned(summary.totalPnlPct, '%')
                  : `${formatSigned(summary.totalPnlBase)} (${formatSigned(summary.totalPnlPct, '%')})`}
              </div>
            </GlassCard>

            <GlassCard
              className="rounded-[16px] px-3 py-2.5 animate-stagger-in hover:-translate-y-0.5"
              style={{ '--stagger-i': 2 } as React.CSSProperties}
            >
              <div className="text-[10px] text-[var(--text-muted)] truncate">{t.todayPnl}</div>
              <div
                className="font-num text-sm font-bold mt-0.5 truncate"
                style={{ color: summary.todayPnlBase >= 0 ? palette.up : palette.down }}
              >
                {maskMoney(formatSigned(summary.todayPnlBase))}
              </div>
            </GlassCard>

            <GlassCard
              className="rounded-[16px] px-3 py-2.5 animate-stagger-in hover:-translate-y-0.5"
              style={{ '--stagger-i': 3 } as React.CSSProperties}
            >
              <div className="text-[10px] text-[var(--text-muted)] truncate">{t.quantVolatility}</div>
              <div className="font-num text-sm font-bold text-[var(--text-primary)] mt-0.5">
                {equity.annualizedVolPct !== null ? `${equity.annualizedVolPct.toFixed(1)}%` : '—'}
              </div>
            </GlassCard>

            <GlassCard
              className="rounded-[16px] px-3 py-2.5 animate-stagger-in hover:-translate-y-0.5"
              style={{ '--stagger-i': 4 } as React.CSSProperties}
            >
              <div className="text-[10px] text-[var(--text-muted)] truncate">{t.quantMaxDrawdown}</div>
              <div className="font-num text-sm font-bold mt-0.5" style={{ color: palette.down }}>
                -{equity.maxDrawdownPct.toFixed(2)}%
              </div>
            </GlassCard>

            <GlassCard
              className="rounded-[16px] px-3 py-2.5 animate-stagger-in hover:-translate-y-0.5"
              style={{ '--stagger-i': 5 } as React.CSSProperties}
            >
              <div className="flex items-center justify-between gap-1 text-[10px] text-[var(--text-muted)]">
                <span className="truncate">{t.concentration}</span>
                <span
                  className="font-semibold"
                  style={{
                    color:
                      summary.concentrationRating === 'low'
                        ? palette.up
                        : summary.concentrationRating === 'high'
                        ? palette.down
                        : 'var(--accent)',
                  }}
                >
                  {t.concentrationRatings[summary.concentrationRating]}
                </span>
              </div>
              <div className="font-num text-xs font-bold text-[var(--text-primary)] mt-0.5 flex items-baseline gap-1.5">
                <span>HHI {summary.hhiIndex}</span>
                <span className="text-[10px] font-normal text-[var(--text-muted)]">
                  Top3 {summary.top3WeightPct.toFixed(0)}%
                </span>
              </div>
            </GlassCard>
          </div>

          {/* Middle Grid: Equity Curve vs Benchmark & Allocation X-Ray Donut */}
          <div
            className={`grid gap-2.5 shrink-0 ${
              (containerWidth ?? 1000) >= 860 ? 'grid-cols-12' : 'grid-cols-1'
            }`}
          >
            {/* Equity Curve Card */}
            <GlassCard
              elevated
              className={`${
                (containerWidth ?? 1000) >= 860 ? 'col-span-7' : 'col-span-1'
              } rounded-[20px] p-3.5 flex flex-col gap-2.5 min-h-[268px]`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    {t.equityCurve}
                  </span>
                  {equity.portfolioReturnPct !== null && (
                    <span
                      className="font-num text-[11px] font-semibold px-2 py-0.5 rounded-full"
                      style={{
                        color: equity.portfolioReturnPct >= 0 ? palette.up : palette.down,
                        backgroundColor: equity.portfolioReturnPct >= 0 ? palette.upBg : palette.downBg,
                      }}
                    >
                      {formatSigned(equity.portfolioReturnPct, '%')}
                    </span>
                  )}
                  {equity.alphaPct !== null && (
                    <span className="font-num text-[10.5px] font-semibold px-2 py-0.5 rounded-full glass-tile text-[var(--accent)]">
                      {t.alphaLabel} {formatSigned(equity.alphaPct, '%')}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <select
                    value={benchmarkIdx}
                    onChange={(e) => setBenchmarkIdx(Number(e.target.value))}
                    className="px-2 py-0.5 rounded-full glass-tile bg-transparent outline-none text-[11px] text-[var(--text-primary)] cursor-pointer"
                  >
                    {BENCHMARKS.map((bm, idx) => (
                      <option
                        key={bm.stock.id}
                        value={idx}
                        style={{ backgroundColor: 'var(--bg-base)', color: 'var(--text-primary)' }}
                      >
                        vs {bm.label}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-0.5 p-0.5 rounded-full glass-tile">
                    {CURVE_RANGES.map((rg) => (
                      <button
                        key={rg}
                        type="button"
                        onClick={() => setCurveRange(rg)}
                        className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium cursor-pointer transition-all duration-150 ${
                          curveRange === rg
                            ? 'liquid-pill-active text-[var(--text-primary)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {rg}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="relative flex-1 min-h-[195px] w-full rounded-[14px] overflow-hidden">
                <div ref={curveContainerRef} className="w-full h-full" />
                {curveLoading && (
                  <div className="absolute inset-0 flex items-center justify-center backdrop-blur-[2px] bg-[var(--glass-bg)]">
                    <div className="w-6 h-6 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
                  </div>
                )}
              </div>
            </GlassCard>

            {/* Allocation X-Ray Card */}
            <GlassCard
              elevated
              className={`${
                (containerWidth ?? 1000) >= 860 ? 'col-span-5' : 'col-span-1'
              } rounded-[20px] p-3.5 flex flex-col gap-2.5 min-h-[268px]`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--text-primary)]">{t.allocation}</span>
                <div className="flex items-center gap-0.5 p-0.5 rounded-full glass-tile text-[10.5px]">
                  {(
                    [
                      { id: 'holding', label: t.byHolding },
                      { id: 'market', label: t.byMarket },
                      { id: 'currency', label: t.byCurrency },
                    ] as const
                  ).map((tb) => (
                    <button
                      key={tb.id}
                      type="button"
                      onClick={() => setAllocTab(tb.id)}
                      className={`px-2 py-0.5 rounded-full font-medium cursor-pointer transition-colors ${
                        allocTab === tb.id
                          ? 'liquid-pill-active text-[var(--text-primary)]'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {tb.label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                className={`flex-1 flex items-center gap-3 min-h-0 ${
                  (containerWidth ?? 1000) >= 480 ? 'flex-row' : 'flex-col'
                }`}
              >
                {/* Crisp Vector Donut Chart */}
                <svg viewBox="0 0 120 120" className="w-[126px] h-[126px] shrink-0">
                  <circle
                    cx="60"
                    cy="60"
                    r={R}
                    fill="none"
                    stroke="var(--glass-subtle)"
                    strokeWidth="15"
                  />
                  {activeSlices.map((sl) => {
                    const segLen = (sl.weightPct / 100) * CIRC;
                    const dashArray = `${Math.max(0, segLen - 1.5)} ${CIRC}`;
                    const dashOffset = -runningOffset;
                    runningOffset += segLen;
                    const isHovered = hoveredSliceKey === sl.key;
                    const isDimmed = hoveredSliceKey !== null && !isHovered;
                    return (
                      <circle
                        key={sl.key}
                        cx="60"
                        cy="60"
                        r={R}
                        fill="none"
                        stroke={sl.color}
                        strokeWidth={isHovered ? '17.5' : '15'}
                        strokeDasharray={dashArray}
                        strokeDashoffset={dashOffset}
                        transform="rotate(-90 60 60)"
                        style={{ opacity: isDimmed ? 0.36 : 1, cursor: 'pointer' }}
                        className="transition-all duration-200"
                        onMouseEnter={() => setHoveredSliceKey(sl.key)}
                        onMouseLeave={() => setHoveredSliceKey(null)}
                        onClick={() => sl.stock && onSelectStock(sl.stock)}
                      />
                    );
                  })}
                  {(() => {
                    const hovered = hoveredSliceKey
                      ? activeSlices.find((s) => s.key === hoveredSliceKey)
                      : null;
                    return (
                      <>
                        <text
                          x="60"
                          y="57"
                          textAnchor="middle"
                          className="fill-[var(--text-muted)] text-[8px] font-medium"
                        >
                          {hovered ? hovered.label.slice(0, 10) : summary.rows.length}
                        </text>
                        <text
                          x="60"
                          y="70"
                          textAnchor="middle"
                          className="fill-[var(--text-primary)] text-[10px] font-bold font-num"
                        >
                          {hovered ? `${hovered.weightPct.toFixed(1)}%` : baseCurrency}
                        </text>
                      </>
                    );
                  })()}
                </svg>

                {/* Allocation Legend */}
                <div className="flex-1 w-full max-h-[195px] overflow-y-auto flex flex-col gap-1.5 pr-1">
                  {activeSlices.map((sl) => (
                    <button
                      key={sl.key}
                      type="button"
                      disabled={!sl.stock}
                      onMouseEnter={() => setHoveredSliceKey(sl.key)}
                      onMouseLeave={() => setHoveredSliceKey(null)}
                      onClick={() => sl.stock && onSelectStock(sl.stock)}
                      className={`flex items-center justify-between gap-2 px-2 py-1 rounded-lg text-left transition-all duration-150 ${
                        hoveredSliceKey === sl.key
                          ? 'liquid-pill-active'
                          : 'glass-tile'
                      } ${sl.stock ? 'hover:bg-[var(--glass-bg-hover)] cursor-pointer' : 'cursor-default'}`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ background: sl.color }}
                        />
                        <span className="text-[11px] font-medium text-[var(--text-primary)] truncate">
                          {sl.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 font-num text-[11px]">
                        <span className="text-[var(--text-muted)] hidden sm:inline">
                          {maskMoney(formatPrice(sl.valueBase, baseCurrency))}
                        </span>
                        <span className="font-semibold text-[var(--text-primary)] w-[42px] text-right">
                          {sl.weightPct.toFixed(1)}%
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </GlassCard>
          </div>

          {/* AI Portfolio Risk Diagnosis Card */}
          <GlassCard elevated className="rounded-[20px] p-3.5 flex flex-col gap-2 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[var(--accent)]" />
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  {t.aiPortfolioDiagnosis}
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] text-[var(--text-muted)] px-2 py-0.5 rounded-full glass-tile">
                  <ShieldCheck className="w-3 h-3 text-emerald-500" />
                  <span>{t.aiSanitizedBadge}</span>
                </span>
              </div>
              <GlassPill
                size="xs"
                active={!aiDiagResult && !aiDiagLoading}
                onClick={handleRunPortfolioAiDiagnosis}
                disabled={aiDiagLoading}
              >
                {aiDiagLoading ? (
                  <RefreshCw className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                <span>
                  {aiDiagLoading
                    ? t.aiDiagnosing
                    : aiDiagResult
                    ? t.aiRegenerate
                    : t.aiPortfolioDiagnosis}
                </span>
              </GlassPill>
            </div>

            {aiDiagError && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[12px] bg-red-500/10 text-red-500 text-xs">
                <span>{aiDiagError}</span>
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full glass-tile text-[var(--text-primary)] text-[11px] font-medium cursor-pointer"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                    <span>{t.aiConfigurePrompt}</span>
                  </button>
                )}
              </div>
            )}

            {aiDiagResult && (
              <div className="flex flex-col gap-1.5">
                <div className="text-xs leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap break-words rounded-[14px] p-3 bg-[var(--glass-subtle)]">
                  {aiDiagResult.content}
                </div>
                <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)] font-num px-1">
                  <span>{aiDiagResult.model}</span>
                  <span>{new Date(aiDiagResult.generatedAt).toLocaleTimeString()}</span>
                </div>
              </div>
            )}
          </GlassCard>

          {/* Bottom Tabbed Workbench: Rebalancer | Correlation Matrix | Trade Journal */}
          <GlassCard elevated className="rounded-[20px] p-3.5 flex flex-col gap-3 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-0.5 rounded-full glass-tile text-[11px]">
                <button
                  type="button"
                  onClick={() => setBottomTab('rebalancer')}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full font-medium cursor-pointer transition-colors ${
                    bottomTab === 'rebalancer'
                      ? 'liquid-pill-active text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <Scale className="w-3.5 h-3.5" />
                  <span>{t.tabRebalancer}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBottomTab('correlation')}
                  className={`px-3 py-1 rounded-full font-medium cursor-pointer transition-colors ${
                    bottomTab === 'correlation'
                      ? 'liquid-pill-active text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {t.tabCorrelation}
                </button>
                <button
                  type="button"
                  onClick={() => setBottomTab('journal')}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full font-medium cursor-pointer transition-colors ${
                    bottomTab === 'journal'
                      ? 'liquid-pill-active text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>
                    {t.tabJournal} ({journal.length})
                  </span>
                </button>
              </div>

              {bottomTab === 'rebalancer' && (
                <div className="flex items-center gap-2">
                  <span
                    className={`font-num text-[11px] font-semibold px-2.5 py-0.5 rounded-full glass-tile ${
                      Math.abs(totalTargetWeightPct - 100) <= 0.2
                        ? 'text-[var(--text-secondary)]'
                        : 'text-amber-500'
                    }`}
                  >
                    Σ {totalTargetWeightPct.toFixed(1)}%
                  </span>
                  <GlassPill size="xs" onClick={handleEqualWeight}>
                    <Scale className="w-3 h-3 text-[var(--accent)]" />
                    <span>{t.equalWeight}</span>
                  </GlassPill>
                </div>
              )}
            </div>

            {bottomTab === 'rebalancer' && (
              <div key="tab-rebalancer" className="overflow-x-auto animate-tab-in">
                <table className="w-full text-left border-collapse text-[11.5px]">
                  <thead>
                    <tr className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] border-b border-glass-divider">
                      <th className="py-2 pr-2">Ticker</th>
                      <th className="py-2 px-2">{t.accountLabel}</th>
                      <th className="py-2 px-2 text-right">{t.shares}</th>
                      <th className="py-2 px-2 text-right">{t.avgCost}</th>
                      <th className="py-2 px-2 text-right">{t.marketValue}</th>
                      <th className="py-2 px-2 text-right">{t.totalPnl}</th>
                      <th className="py-2 px-2 text-right">{t.currentWeight}</th>
                      <th className="py-2 px-2 text-right">{t.targetWeight}</th>
                      <th className="py-2 pl-2 text-right">{t.rebalanceAction}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rebalanceRows.map((rb) => {
                      const r = rb.row;
                      const isPos = r.totalPnlBase >= 0;
                      return (
                        <tr
                          key={r.rowKey}
                          className="border-b border-glass-divider last:border-b-0 hover:bg-[var(--glass-subtle)] transition-colors"
                        >
                          <td className="py-2 pr-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onSelectStock(r.stock)}
                              className="font-num font-bold text-[var(--text-primary)] hover:text-[var(--accent)] cursor-pointer text-left"
                            >
                              {r.stock.symbol}
                              <span className="ml-1.5 text-[10px] font-sans font-normal text-[var(--text-muted)]">
                                {r.stock.name}
                              </span>
                            </button>
                          </td>
                          <td className="py-2 px-2">
                            <span className="text-[10px] px-1.5 py-0.5 rounded glass-tile text-[var(--text-secondary)]">
                              {r.accountName}
                            </span>
                          </td>
                          <td className="py-2 px-2 text-right font-num">
                            {formatQuantity(r.position.shares, isCryptoAsset(r.stock))}
                          </td>
                          <td className="py-2 px-2 text-right font-num text-[var(--text-secondary)]">
                            {privacyMode ? '••••' : formatPlainPrice(r.position.avgCost)}
                          </td>
                          <td className="py-2 px-2 text-right font-num font-semibold text-[var(--text-primary)]">
                            {maskMoney(formatPrice(r.marketValueBase, baseCurrency))}
                          </td>
                          <td
                            className="py-2 px-2 text-right font-num font-semibold"
                            style={{ color: isPos ? palette.up : palette.down }}
                          >
                            {formatSigned(r.totalPnlPct, '%')}
                          </td>
                          <td className="py-2 px-2 text-right font-num">{r.weightPct.toFixed(1)}%</td>
                          <td className="py-2 px-2 text-right">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.5"
                              value={Number(rb.targetWeightPct.toFixed(1))}
                              onChange={(e) =>
                                setTargetWeights((prev) => ({
                                  ...prev,
                                  [r.rowKey]: Math.max(0, Number(e.target.value) || 0),
                                }))
                              }
                              className="w-[56px] px-1.5 py-0.5 rounded-lg glass-tile bg-transparent outline-none text-right font-num text-[11px] text-[var(--text-primary)]"
                            />
                          </td>
                          <td className="py-2 pl-2 text-right whitespace-nowrap">
                            {rb.action === 'hold' ? (
                              <span className="text-[10.5px] text-[var(--text-muted)]">{t.actionHold}</span>
                            ) : (
                              <span
                                className="inline-flex items-center font-num text-[10.5px] font-semibold px-2 py-0.5 rounded-full"
                                style={{
                                  color: rb.action === 'buy' ? palette.up : palette.down,
                                  backgroundColor:
                                    rb.action === 'buy' ? palette.upBg : palette.downBg,
                                }}
                              >
                                {rb.action === 'buy' ? t.actionBuy : t.actionSell}{' '}
                                {rb.deltaShares > 0 ? '+' : rb.deltaShares < 0 ? '-' : ''}
                                {formatQuantity(Math.abs(rb.deltaShares), isCryptoAsset(r.stock))}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {bottomTab === 'correlation' && (
              <div key="tab-correlation" className="flex flex-col gap-2.5 animate-tab-in">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="text-[var(--text-muted)]">{t.correlationHint}</span>
                  {correlation.avgPairwiseCorr !== null && (
                    <span className="font-num font-semibold px-2.5 py-0.5 rounded-full glass-tile text-[var(--text-primary)]">
                      {t.avgCorrelation}: {correlation.avgPairwiseCorr.toFixed(2)}
                    </span>
                  )}
                </div>

                {correlation.symbols.length < 2 ? (
                  <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                    {t.correlationInsufficient}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="border-collapse font-num text-[11px]">
                      <thead>
                        <tr>
                          <th className="p-1.5" />
                          {correlation.symbols.map((sym) => (
                            <th
                              key={sym}
                              className="p-1.5 text-center font-semibold text-[var(--text-secondary)] min-w-[62px]"
                            >
                              {sym}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {correlation.symbols.map((rowSym, i) => (
                          <tr key={rowSym}>
                            <td className="p-1.5 pr-3 font-semibold text-[var(--text-secondary)]">
                              {rowSym}
                            </td>
                            {correlation.matrix[i].map((val, j) => (
                              <td key={`${i}-${j}`} className="p-1">
                                <div
                                  className="rounded-lg py-1.5 px-2 text-center font-semibold transition-transform duration-150 hover:scale-[1.06]"
                                  style={corrTileStyle(val, i === j)}
                                >
                                  {val !== null ? val.toFixed(2) : '—'}
                                </div>
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {bottomTab === 'journal' && (
              <div key="tab-journal" className="flex flex-col gap-3 animate-tab-in">
                <form
                  onSubmit={handleAddJournalSubmit}
                  className="flex flex-wrap items-center gap-2 p-2.5 rounded-[14px] glass-tile"
                >
                  <input
                    type="text"
                    value={journalSym}
                    onChange={(e) => setJournalSym(e.target.value)}
                    placeholder="AAPL"
                    className="w-[82px] px-2.5 py-1.5 rounded-xl glass-tile bg-transparent outline-none font-num text-xs uppercase text-[var(--text-primary)]"
                  />
                  <select
                    value={journalAction}
                    onChange={(e) => setJournalAction(e.target.value as 'buy' | 'sell' | 'note')}
                    className="px-2 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs text-[var(--text-primary)] cursor-pointer"
                  >
                    <option
                      value="note"
                      style={{ backgroundColor: 'var(--bg-base)', color: 'var(--text-primary)' }}
                    >
                      {t.journalActionNote}
                    </option>
                    <option
                      value="buy"
                      style={{ backgroundColor: 'var(--bg-base)', color: 'var(--text-primary)' }}
                    >
                      {t.journalActionBuy}
                    </option>
                    <option
                      value="sell"
                      style={{ backgroundColor: 'var(--bg-base)', color: 'var(--text-primary)' }}
                    >
                      {t.journalActionSell}
                    </option>
                  </select>
                  <input
                    type="number"
                    step="any"
                    value={journalPrice}
                    onChange={(e) => setJournalPrice(e.target.value)}
                    placeholder={t.avgCost}
                    className="w-[88px] px-2.5 py-1.5 rounded-xl glass-tile bg-transparent outline-none font-num text-xs text-[var(--text-primary)]"
                  />
                  <input
                    type="number"
                    step="any"
                    value={journalShares}
                    onChange={(e) => setJournalShares(e.target.value)}
                    placeholder={t.shares}
                    className="w-[74px] px-2.5 py-1.5 rounded-xl glass-tile bg-transparent outline-none font-num text-xs text-[var(--text-primary)]"
                  />
                  <input
                    type="text"
                    value={journalNote}
                    onChange={(e) => setJournalNote(e.target.value)}
                    placeholder={t.journalPlaceholder}
                    className="flex-1 min-w-[180px] px-3 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs text-[var(--text-primary)]"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t.journalAdd}</span>
                  </button>
                </form>

                {journal.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                    {t.journalEmpty}
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5 max-h-[240px] overflow-y-auto">
                    {journal.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-start justify-between gap-2 px-3 py-2 rounded-[12px] glass-tile"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap text-xs">
                            <span className="font-num font-bold text-[var(--text-primary)]">
                              {entry.symbol}
                            </span>
                            <span
                              className="px-1.5 py-0.5 rounded-full text-[9.5px] font-semibold"
                              style={{
                                color:
                                  entry.action === 'buy'
                                    ? palette.up
                                    : entry.action === 'sell'
                                    ? palette.down
                                    : 'var(--accent)',
                                backgroundColor:
                                  entry.action === 'buy'
                                    ? palette.upBg
                                    : entry.action === 'sell'
                                    ? palette.downBg
                                    : 'var(--accent-soft)',
                              }}
                            >
                              {entry.action === 'buy'
                                ? t.journalActionBuy
                                : entry.action === 'sell'
                                ? t.journalActionSell
                                : t.journalActionNote}
                            </span>
                            {entry.price && (
                              <span className="font-num text-[11px] text-[var(--text-secondary)]">
                                @ {formatPlainPrice(entry.price)}
                              </span>
                            )}
                            {entry.shares && (
                              <span className="font-num text-[11px] text-[var(--text-muted)]">
                                × {entry.shares}
                              </span>
                            )}
                            <span className="text-[10px] text-[var(--text-muted)]">
                              {new Date(entry.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--text-primary)] mt-1 m-0 leading-relaxed">
                            {entry.note}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteJournalEntry(entry.id)}
                          className="p-1 rounded-full hover:bg-red-500/12 text-[var(--text-muted)] hover:text-red-500 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </GlassCard>
        </div>
      )}
    </div>
  );
};

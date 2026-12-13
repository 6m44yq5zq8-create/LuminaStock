import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Code2,
  Eye,
  EyeOff,
  Newspaper,
  Play,
  Radar,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { isCryptoAsset } from '../../shared/cryptoUtils';
import type {
  AiDiagnosisResult,
  AiStockDiagnosisInput,
  CandlePoint,
  ColorScheme,
  FavoriteStock,
  LanguageCode,
  ResolvedAppearance,
  StockIdentifier,
  StockQuote,
  Timeframe,
} from '../../shared/types';
import type { FullTranslationDict } from '../i18n/extra';
import { api } from '../services/api';
import { formatCompactNumber, formatPlainPrice, getTrendPalette } from '../utils/format';
import type { QuantReport, SignalBias } from '../utils/quant';
import {
  STRATEGY_PRESETS,
  evaluateFormulaRaw,
  evaluateFormulaSeries,
  runStrategyBacktest,
  scanStockSignals,
  type BacktestResult,
  type BacktestTrade,
  type StockSignalScanResult,
} from '../utils/customScript';
import { GlassCard, GlassPill } from './LiquidGlass';

interface WatchlistScanRow {
  stock: FavoriteStock;
  timeframe: Timeframe;
  scan: StockSignalScanResult;
}

interface QuantPanelProps {
  stock: StockIdentifier;
  timeframe?: Timeframe;
  report: QuantReport | null;
  quote?: StockQuote | null;
  candles?: CandlePoint[];
  language?: LanguageCode;
  showPivotsOnChart: boolean;
  activeCustomFormula?: string | null;
  favorites?: FavoriteStock[];
  showSignalsOnChart?: boolean;
  colorScheme: ColorScheme;
  resolvedMode: ResolvedAppearance;
  t: FullTranslationDict;
  onTogglePivots: () => void;
  onApplyCustomOverlay?: (formula: string | null) => void;
  onBacktestTradesChange?: (trades: BacktestTrade[]) => void;
  onToggleSignalsOnChart?: (show: boolean) => void;
  onSelectStock?: (stock: StockIdentifier) => void;
  onOpenNews?: () => void;
  onOpenSettings?: () => void;
  onToast?: (msg: string) => void;
  onClose: () => void;
}

export const QuantPanel: React.FC<QuantPanelProps> = ({
  stock,
  timeframe,
  report,
  quote,
  candles = [],
  language = 'en',
  showPivotsOnChart,
  activeCustomFormula,
  favorites = [],
  showSignalsOnChart = true,
  colorScheme,
  resolvedMode,
  t,
  onTogglePivots,
  onApplyCustomOverlay,
  onBacktestTradesChange,
  onToggleSignalsOnChart,
  onSelectStock,
  onOpenNews,
  onOpenSettings,
  onToast,
  onClose,
}) => {
  const [tab, setTab] = useState<'overview' | 'script'>('overview');
  const [formulaInput, setFormulaInput] = useState<string>(activeCustomFormula || 'EMA(CLOSE, 21)');
  const [formulaError, setFormulaError] = useState<string | null>(null);
  const [entryFormula, setEntryFormula] = useState<string>(STRATEGY_PRESETS[0].entryFormula);
  const [exitFormula, setExitFormula] = useState<string>(STRATEGY_PRESETS[0].exitFormula);
  const [backtestResult, setBacktestResult] = useState<BacktestResult | null>(null);
  const [backtestError, setBacktestError] = useState<string | null>(null);

  // AI Stock Technical Diagnosis state
  const [aiDiagLoading, setAiDiagLoading] = useState(false);
  const [aiDiagResult, setAiDiagResult] = useState<AiDiagnosisResult | null>(null);
  const [aiDiagError, setAiDiagError] = useState<string | null>(null);

  // AI NL -> AST Formula Generator state
  const [nlPrompt, setNlPrompt] = useState('');
  const [nlLoading, setNlLoading] = useState(false);
  const [nlExplanation, setNlExplanation] = useState<string | null>(null);
  const [nlError, setNlError] = useState<string | null>(null);

  // Watchlist Batch Screener state
  const [scanLoading, setScanLoading] = useState(false);
  const [scanRows, setScanRows] = useState<WatchlistScanRow[]>([]);
  const [scanCachedCount, setScanCachedCount] = useState<number>(0);
  const [scanElapsedMs, setScanElapsedMs] = useState<number | null>(null);
  const [scanFilter, setScanFilter] = useState<'all' | 'buy' | 'sell'>('all');
  const [scanError, setScanError] = useState<string | null>(null);

  useEffect(() => {
    setBacktestResult(null);
    setBacktestError(null);
    setFormulaError(null);
    setAiDiagResult(null);
    setAiDiagError(null);
    onBacktestTradesChange?.([]);
  }, [stock.id, timeframe]);

  useEffect(() => {
    if (activeCustomFormula) {
      setFormulaInput(activeCustomFormula);
    }
  }, [activeCustomFormula]);

  const handleApplyFormula = () => {
    const trimmed = formulaInput.trim();
    if (!trimmed) {
      setFormulaError(null);
      onApplyCustomOverlay?.(null);
      return;
    }
    const evaluated = evaluateFormulaSeries(trimmed, candles);
    if (!evaluated.ok) {
      setFormulaError(evaluated.error);
      return;
    }
    setFormulaError(null);
    onApplyCustomOverlay?.(trimmed);
  };

  const handleClearFormula = () => {
    setFormulaError(null);
    onApplyCustomOverlay?.(null);
  };

  const handleSelectPreset = (presetId: 'ma_cross' | 'rsi_reversion' | 'breakout') => {
    const preset = STRATEGY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setEntryFormula(preset.entryFormula);
    setExitFormula(preset.exitFormula);
    setBacktestError(null);
  };

  const executeBacktest = (entryExpr: string, exitExpr: string) => {
    const res = runStrategyBacktest({
      candles,
      entryFormula: entryExpr,
      exitFormula: exitExpr,
      commissionBps: 5,
    });
    if (!res.ok) {
      setBacktestError(res.error);
      setBacktestResult(null);
      onBacktestTradesChange?.([]);
      return;
    }
    setBacktestError(null);
    setBacktestResult(res);
    onBacktestTradesChange?.(res.trades);
  };

  const handleRunBacktest = () => {
    executeBacktest(entryFormula, exitFormula);
  };

  const handleRunAiDiagnosis = async () => {
    if (!report || !quote) return;
    setAiDiagLoading(true);
    setAiDiagError(null);
    try {
      let atrPercent: number | null = null;
      if (candles.length >= 15 && quote.price > 0) {
        try {
          const atrArr = evaluateFormulaRaw('ATR(14)', candles);
          const lastAtr = atrArr[atrArr.length - 1];
          if (typeof lastAtr === 'number' && Number.isFinite(lastAtr) && lastAtr >= 0) {
            atrPercent = Number(((lastAtr / quote.price) * 100).toFixed(2));
          }
        } catch {
          atrPercent = null;
        }
      }
      const payload: AiStockDiagnosisInput = {
        symbol: stock.symbol,
        name: stock.name,
        market: stock.market,
        currency: quote.currency || stock.currency || 'USD',
        timeframe: timeframe || 'DAY',
        price: quote.price,
        changePercent: quote.changePercent,
        overallScore: report.score,
        overallBias: report.rating,
        indicators: report.signals.map((s) => ({
          name: s.name,
          value: s.valueText,
          bias: s.bias,
        })),
        volatilityPct: report.annualizedVolPct,
        maxDrawdownPct: report.maxDrawdownPct,
        sharpeEstimate: report.returnVolRatio,
        betaEstimate: null,
        atrPercent,
        peRatio: quote.peRatio,
        pbRatio: quote.pbRatio,
        marketCap: quote.marketCap,
        fiftyTwoWeekHigh: quote.fiftyTwoWeekHigh,
        fiftyTwoWeekLow: quote.fiftyTwoWeekLow,
      };
      const res = await api.aiDiagnoseStock(payload, language);
      setAiDiagResult(res);
    } catch (err: any) {
      setAiDiagError(err?.message || 'AI diagnosis failed.');
    } finally {
      setAiDiagLoading(false);
    }
  };

  const handleGenerateFormula = async () => {
    const prompt = nlPrompt.trim();
    if (!prompt) return;
    setNlLoading(true);
    setNlError(null);
    try {
      const res = await api.aiGenerateFormula(prompt, language);
      setEntryFormula(res.entryFormula);
      setExitFormula(res.exitFormula);
      if (res.overlayFormula) {
        setFormulaInput(res.overlayFormula);
        onApplyCustomOverlay?.(res.overlayFormula);
      }
      setNlExplanation(res.explanation);
      if (candles.length >= 10) {
        executeBacktest(res.entryFormula, res.exitFormula);
      }
      onToast?.(res.explanation);
    } catch (err: any) {
      setNlError(err?.message || 'Formula generation failed.');
    } finally {
      setNlLoading(false);
    }
  };

  const handleScanWatchlist = async () => {
    if (favorites.length === 0) return;
    setScanLoading(true);
    setScanError(null);
    const t0 = performance.now();
    try {
      const targetTf: Timeframe =
        timeframe && !['1D', '5D', '15m', '1H'].includes(timeframe) ? timeframe : 'DAY';
      const batch = await api.readCachedCandlesBatch(
        favorites.map((f) => f.id),
        targetTf
      );

      const rows: WatchlistScanRow[] = [];
      let cachedCount = 0;

      for (const fav of favorites) {
        const cachedItem = batch[fav.id];
        let bars = cachedItem?.candles;
        let usedTf: Timeframe = cachedItem?.timeframe || targetTf;
        if (fav.id === stock.id && candles.length >= 20 && (!bars || candles.length >= bars.length)) {
          bars = candles;
          usedTf = timeframe || usedTf;
        }
        if (!bars || bars.length < 15) continue;
        cachedCount += 1;
        try {
          const scan = scanStockSignals(bars, entryFormula, exitFormula, 2);
          rows.push({ stock: fav, timeframe: usedTf, scan });
        } catch {
          // skip single ticker if warmup exceeds bars
        }
      }

      rows.sort((a, b) => {
        const rank = (s: StockSignalScanResult) =>
          s.signal === 'buy' ? 0 : s.signal === 'sell' ? 1 : 2;
        const diff = rank(a.scan) - rank(b.scan);
        if (diff !== 0) return diff;
        return a.scan.barsAgo - b.scan.barsAgo;
      });

      setScanRows(rows);
      setScanCachedCount(cachedCount);
      setScanElapsedMs(Math.max(1, Math.round(performance.now() - t0)));
    } catch (err: any) {
      setScanError(err?.message || 'Watchlist scan failed.');
    } finally {
      setScanLoading(false);
    }
  };

  const earningsYieldText =
    quote?.peRatio != null && Number.isFinite(quote.peRatio) && quote.peRatio > 0
      ? `${(100 / quote.peRatio).toFixed(2)}%`
      : '—';
  const has52W =
    quote?.fiftyTwoWeekHigh != null &&
    quote?.fiftyTwoWeekLow != null &&
    Number.isFinite(quote.fiftyTwoWeekHigh) &&
    Number.isFinite(quote.fiftyTwoWeekLow) &&
    quote.fiftyTwoWeekHigh > quote.fiftyTwoWeekLow &&
    Number.isFinite(quote.price) &&
    quote.price > 0;
  const pos52WPct = has52W
    ? Math.max(
        0,
        Math.min(
          100,
          ((quote!.price - quote!.fiftyTwoWeekLow!) /
            (quote!.fiftyTwoWeekHigh! - quote!.fiftyTwoWeekLow!)) *
            100
        )
      )
    : 0;
  const palette = getTrendPalette(colorScheme, resolvedMode);

  const biasColor = (b: SignalBias) =>
    b === 'buy' ? palette.up : b === 'sell' ? palette.down : palette.flat;
  const biasBg = (b: SignalBias) =>
    b === 'buy' ? palette.upBg : b === 'sell' ? palette.downBg : 'var(--glass-subtle)';

  // Needle angle from -90deg (Strong Sell) to +90deg (Strong Buy)
  const angle = report ? (report.score / 100) * 84 : 0;
  const ratingColor = !report
    ? palette.flat
    : report.score >= 18
    ? palette.up
    : report.score <= -18
    ? palette.down
    : palette.flat;

  return (
    <GlassCard
      elevated
      className="flex flex-col h-full w-full rounded-[22px] p-3.5 gap-3 overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-0.5 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Activity className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
          <h2 className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
            {t.quantAnalysis} · {stock.symbol}
          </h2>
        </div>
        <button type="button" onClick={onClose} title={t.close} className="liquid-pill w-7 h-7 p-0">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="flex items-center gap-1.5 px-0.5 shrink-0">
        <GlassPill
          size="xs"
          active={tab === 'overview'}
          onClick={() => setTab('overview')}
          className="flex-1 justify-center"
        >
          <BarChart3 className="w-3 h-3" />
          <span>{t.quantTabOverview}</span>
        </GlassPill>
        <GlassPill
          size="xs"
          active={tab === 'script'}
          onClick={() => setTab('script')}
          className="flex-1 justify-center"
        >
          <Code2 className="w-3 h-3" />
          <span>{t.quantTabScript}</span>
        </GlassPill>
      </div>

      {tab === 'overview' ? (
        !report ? (
          <div className="flex-1 flex items-center justify-center text-xs text-[var(--text-muted)] text-center px-4">
            {t.quantInsufficient}
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto pr-0.5 flex flex-col gap-3 min-h-0">
          {/* 1. Consensus Semicircular Gauge */}
          <div className="rounded-[16px] p-3 glass-tile flex flex-col items-center gap-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {t.quantConsensus}
            </div>

            <svg viewBox="0 0 180 96" className="w-[164px] h-[86px] overflow-visible">
              {/* Background arc segments */}
              <path
                d="M 16 86 A 74 74 0 0 1 64 17"
                fill="none"
                stroke={palette.down}
                strokeWidth="8"
                strokeLinecap="round"
                opacity="0.35"
              />
              <path
                d="M 70 15 A 74 74 0 0 1 110 15"
                fill="none"
                stroke={palette.flat}
                strokeWidth="8"
                strokeLinecap="round"
                opacity="0.35"
              />
              <path
                d="M 116 17 A 74 74 0 0 1 164 86"
                fill="none"
                stroke={palette.up}
                strokeWidth="8"
                strokeLinecap="round"
                opacity="0.35"
              />
              {/* Needle */}
              <g
                style={{
                  transform: `rotate(${angle}deg)`,
                  transformOrigin: '90px 86px',
                  transition: 'transform 0.52s cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <line
                  x1="90"
                  y1="86"
                  x2="90"
                  y2="28"
                  stroke={ratingColor}
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <circle cx="90" cy="86" r="5" fill={ratingColor} />
              </g>
            </svg>

            <div className="text-sm font-bold tracking-tight" style={{ color: ratingColor }}>
              {t.quantRatings[report.rating]}
            </div>

            <div className="flex items-center gap-2 text-[10.5px] font-num">
              <span style={{ color: palette.up }}>
                {t.quantBiases.buy} {report.buyCount}
              </span>
              <span className="text-[var(--text-muted)]">·</span>
              <span className="text-[var(--text-secondary)]">
                {t.quantBiases.neutral} {report.neutralCount}
              </span>
              <span className="text-[var(--text-muted)]">·</span>
              <span style={{ color: palette.down }}>
                {t.quantBiases.sell} {report.sellCount}
              </span>
            </div>
          </div>

          {/* 2. Risk & Volatility Metrics */}
          <div className="flex flex-col gap-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] px-0.5">
              {t.quantRiskMetrics}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div className="rounded-[12px] p-2.5 glass-tile">
                <div className="text-[10px] text-[var(--text-muted)] truncate">
                  {t.quantVolatility}
                </div>
                <div className="font-num text-xs font-bold text-[var(--text-primary)] mt-0.5">
                  {report.annualizedVolPct !== null ? `${report.annualizedVolPct.toFixed(1)}%` : '—'}
                </div>
              </div>
              <div className="rounded-[12px] p-2.5 glass-tile">
                <div className="text-[10px] text-[var(--text-muted)] truncate">
                  {t.quantMaxDrawdown}
                </div>
                <div
                  className="font-num text-xs font-bold mt-0.5"
                  style={{ color: palette.down }}
                >
                  -{report.maxDrawdownPct.toFixed(2)}%
                </div>
              </div>
              <div className="rounded-[12px] p-2.5 glass-tile">
                <div className="text-[10px] text-[var(--text-muted)] truncate">
                  {t.quantSharpeProxy}
                </div>
                <div className="font-num text-xs font-bold text-[var(--text-primary)] mt-0.5">
                  {report.returnVolRatio !== null ? report.returnVolRatio.toFixed(2) : '—'}
                </div>
              </div>
              <div className="rounded-[12px] p-2.5 glass-tile">
                <div className="text-[10px] text-[var(--text-muted)] truncate">
                  {t.quantWinRate}
                </div>
                <div className="font-num text-xs font-bold text-[var(--text-primary)] mt-0.5">
                  {report.winRatePct.toFixed(1)}%
                </div>
              </div>
            </div>
          </div>

          {/* 3. Classic Pivot Support & Resistance + 1-Click Plot on Chart */}
          <div className="rounded-[16px] p-3 glass-tile flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {t.quantPivots}
              </span>
              <GlassPill size="xs" active={showPivotsOnChart} onClick={onTogglePivots}>
                {showPivotsOnChart ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                <span>{showPivotsOnChart ? t.hidePivots : t.plotPivots}</span>
              </GlassPill>
            </div>
            <div className="grid grid-cols-5 gap-1 text-center font-num text-[10.5px]">
              {(
                [
                  { k: 'S2', v: report.pivots.s2, c: palette.down },
                  { k: 'S1', v: report.pivots.s1, c: palette.down },
                  { k: 'P', v: report.pivots.pivot, c: 'var(--text-primary)' },
                  { k: 'R1', v: report.pivots.r1, c: palette.up },
                  { k: 'R2', v: report.pivots.r2, c: palette.up },
                ] as const
              ).map((lv) => (
                <div key={lv.k} className="rounded-lg py-1 px-0.5 bg-[var(--glass-subtle)]">
                  <div className="text-[9px] text-[var(--text-muted)]">{lv.k}</div>
                  <div className="font-semibold truncate" style={{ color: lv.c }}>
                    {formatPlainPrice(lv.v)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3b. Valuation (Equities) or 24h Snapshot (Crypto) & 52-Week Range */}
          {quote && (() => {
            const isCrypto = isCryptoAsset(stock);
            return (
              <div className="rounded-[16px] p-3 glass-tile flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {isCrypto ? t.cryptoOverviewTitle : t.valuationTitle}
                  </div>
                  {onOpenNews && (
                    <button
                      type="button"
                      onClick={onOpenNews}
                      className="liquid-pill px-2 py-0.5 text-[10px] gap-1"
                    >
                      <Newspaper className="w-3 h-3" />
                      <span>{t.openNewsBtn}</span>
                    </button>
                  )}
                </div>

                {isCrypto ? (
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <div className="px-2.5 py-1.5 rounded-[10px] glass-tile flex items-center justify-between gap-1">
                      <span className="text-[var(--text-muted)] text-[10px]">{t.high}</span>
                      <span className="font-num font-semibold" style={{ color: palette.up }}>
                        {formatPlainPrice(quote.high)}
                      </span>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-[10px] glass-tile flex items-center justify-between gap-1">
                      <span className="text-[var(--text-muted)] text-[10px]">{t.low}</span>
                      <span className="font-num font-semibold" style={{ color: palette.down }}>
                        {formatPlainPrice(quote.low)}
                      </span>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-[10px] glass-tile flex items-center justify-between gap-1">
                      <span className="text-[var(--text-muted)] text-[10px]">{t.volume24h}</span>
                      <span className="font-num font-semibold text-[var(--text-primary)]">
                        {formatCompactNumber(quote.volume, language)}
                      </span>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-[10px] glass-tile flex items-center justify-between gap-1">
                      <span className="text-[var(--text-muted)] text-[10px]">{t.turnover24h}</span>
                      <span className="font-num font-semibold text-[var(--text-primary)]">
                        {formatCompactNumber(quote.amount, language)}
                      </span>
                    </div>
                    {quote.marketCap ? (
                      <div className="col-span-2 px-2.5 py-1.5 rounded-[10px] glass-tile flex items-center justify-between gap-1">
                        <span className="text-[var(--text-muted)] text-[10px]">{t.marketCap}</span>
                        <span className="font-num font-semibold text-[var(--text-primary)]">
                          {formatCompactNumber(quote.marketCap, language)}
                        </span>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <div className="px-2.5 py-1.5 rounded-[10px] glass-tile flex items-center justify-between gap-1">
                      <span className="text-[var(--text-muted)] text-[10px]">{t.peRatio}</span>
                      <span className="font-num font-semibold text-[var(--text-primary)]">
                        {quote.peRatio != null && Number.isFinite(quote.peRatio)
                          ? quote.peRatio.toFixed(2)
                          : '—'}
                      </span>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-[10px] glass-tile flex items-center justify-between gap-1">
                      <span className="text-[var(--text-muted)] text-[10px]">{t.earningsYieldLabel}</span>
                      <span className="font-num font-semibold text-[var(--text-primary)]">
                        {earningsYieldText}
                      </span>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-[10px] glass-tile flex items-center justify-between gap-1">
                      <span className="text-[var(--text-muted)] text-[10px]">{t.pbRatio}</span>
                      <span className="font-num font-semibold text-[var(--text-primary)]">
                        {quote.pbRatio != null && Number.isFinite(quote.pbRatio)
                          ? quote.pbRatio.toFixed(2)
                          : '—'}
                      </span>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-[10px] glass-tile flex items-center justify-between gap-1">
                      <span className="text-[var(--text-muted)] text-[10px]">{t.marketCap}</span>
                      <span className="font-num font-semibold text-[var(--text-primary)]">
                        {formatCompactNumber(quote.marketCap, language)}
                      </span>
                    </div>
                    <div className="col-span-2 px-2.5 py-1.5 rounded-[10px] glass-tile flex items-center justify-between gap-1">
                      <span className="text-[var(--text-muted)] text-[10px]">{t.turnover}</span>
                      <span className="font-num font-semibold text-[var(--text-primary)]">
                        {quote.turnoverRate != null && Number.isFinite(quote.turnoverRate)
                          ? `${quote.turnoverRate.toFixed(2)}%`
                          : '—'}
                      </span>
                    </div>
                  </div>
                )}

                {has52W && (
                  <div className="flex flex-col gap-1 pt-0.5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-[var(--text-muted)]">{t.range52WPosLabel}</span>
                      <span className="font-num font-semibold text-[var(--text-primary)]">
                        {pos52WPct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-black/15 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pos52WPct}%`,
                          backgroundColor: 'var(--accent)',
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between font-num text-[9.5px] text-[var(--text-muted)]">
                      <span>{formatPlainPrice(quote!.fiftyTwoWeekLow)}</span>
                      <span>{formatPlainPrice(quote!.fiftyTwoWeekHigh)}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* 3c. AI Technical Diagnosis Card */}
          <div className="rounded-[16px] p-3 glass-tile flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] truncate">
                  {t.aiStockDiagnosis}
                </span>
              </div>
              <GlassPill
                size="xs"
                active={!aiDiagResult && !aiDiagLoading}
                onClick={handleRunAiDiagnosis}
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
                    : t.aiStockDiagnosis}
                </span>
              </GlassPill>
            </div>

            <div className="flex items-center gap-1 text-[9.5px] text-[var(--text-muted)]">
              <ShieldCheck className="w-3 h-3 text-emerald-500 shrink-0" />
              <span className="truncate">{t.aiSanitizedBadge}</span>
            </div>

            {aiDiagError && (
              <div className="flex flex-col gap-1.5 p-2 rounded-[10px] bg-red-500/10 text-red-500 text-[10.5px]">
                <span className="break-words">{aiDiagError}</span>
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="self-start inline-flex items-center gap-1 px-2 py-0.5 rounded-full glass-tile text-[var(--text-primary)] text-[10px] font-medium cursor-pointer"
                  >
                    <Settings2 className="w-3 h-3" />
                    <span>{t.aiConfigurePrompt}</span>
                  </button>
                )}
              </div>
            )}

            {aiDiagResult && (
              <div className="flex flex-col gap-1.5">
                <div className="text-[11px] leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap break-words rounded-[10px] p-2.5 bg-[var(--glass-subtle)]">
                  {aiDiagResult.content}
                </div>
                <div className="flex items-center justify-between text-[9.5px] text-[var(--text-muted)] font-num">
                  <span>{aiDiagResult.model}</span>
                  <span>{new Date(aiDiagResult.generatedAt).toLocaleTimeString()}</span>
                </div>
              </div>
            )}
          </div>

          {/* 4. Individual Indicator Signals */}
          <div className="flex flex-col gap-1">
            {report.signals.map((sig) => (
              <div
                key={sig.id}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[11px] glass-tile text-[11px]"
              >
                <span className="font-medium text-[var(--text-secondary)] truncate">{sig.name}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-num text-[var(--text-primary)]">{sig.valueText}</span>
                  <span
                    className="px-1.5 py-0.5 rounded-full text-[9.5px] font-semibold min-w-[44px] text-center"
                    style={{ color: biasColor(sig.bias), backgroundColor: biasBg(sig.bias) }}
                  >
                    {t.quantBiases[sig.bias]}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
        )
      ) : (
        <div className="flex-1 overflow-y-auto pr-0.5 flex flex-col gap-3 min-h-0">
          {/* Natural Language -> AST Strategy Generator */}
          <div className="rounded-[16px] p-3 glass-tile flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <Sparkles className="w-3 h-3 text-[var(--accent)]" />
                <span>{t.aiFormulaTitle}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const cleaned = t.aiFormulaPlaceholder
                    .replace(/^(?:e\.g\.|例如[:：]|如[:：]|例[:：]|예[:：]|z\.B\.|ex\.|ej\.|напр\.)\s*/i, '')
                    .replace(/\.\.\.$/, '')
                    .trim();
                  setNlPrompt(cleaned);
                  setNlError(null);
                }}
                className="liquid-pill px-2 py-0.5 text-[9.5px] shrink-0"
              >
                {t.aiFormulaExample}
              </button>
            </div>

            <textarea
              rows={2}
              value={nlPrompt}
              onChange={(e) => {
                setNlPrompt(e.target.value);
                setNlError(null);
              }}
              placeholder={t.aiFormulaPlaceholder}
              className="w-full px-2.5 py-1.5 rounded-[10px] glass-tile bg-transparent text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] resize-none focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />

            <div className="flex items-center justify-between gap-2">
              <GlassPill
                size="xs"
                active
                onClick={handleGenerateFormula}
                disabled={nlLoading || !nlPrompt.trim()}
              >
                {nlLoading ? (
                  <RefreshCw className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                <span>{nlLoading ? t.aiFormulaGenerating : t.aiFormulaGenerate}</span>
              </GlassPill>
            </div>

            {nlExplanation && (
              <div className="text-[10.5px] leading-snug px-2.5 py-1.5 rounded-[10px] bg-[var(--accent-soft)] text-[var(--text-primary)]">
                {nlExplanation}
              </div>
            )}

            {nlError && (
              <div className="flex flex-col gap-1.5 p-2 rounded-[10px] bg-red-500/10 text-red-500 text-[10.5px]">
                <span className="break-words">{nlError}</span>
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="self-start inline-flex items-center gap-1 px-2 py-0.5 rounded-full glass-tile text-[var(--text-primary)] text-[10px] font-medium cursor-pointer"
                  >
                    <Settings2 className="w-3 h-3" />
                    <span>{t.aiConfigurePrompt}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Custom Formula Indicator Overlay */}
          <div className="rounded-[16px] p-3 glass-tile flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {t.formulaTitle}
              </div>
              {activeCustomFormula && (
                <button
                  type="button"
                  onClick={handleClearFormula}
                  className="liquid-pill px-2 py-0.5 text-[10px] gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>{t.clearFormulaBtn}</span>
                </button>
              )}
            </div>

            <input
              type="text"
              value={formulaInput}
              onChange={(e) => {
                setFormulaInput(e.target.value);
                setFormulaError(null);
              }}
              placeholder={t.formulaPlaceholder}
              spellCheck={false}
              className="w-full px-2.5 py-1.5 rounded-[10px] glass-tile bg-transparent font-num text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleApplyFormula}
                className="liquid-pill liquid-pill-active px-2.5 py-1 text-[10.5px] gap-1"
              >
                <Play className="w-3 h-3" />
                <span>{t.plotFormulaBtn}</span>
              </button>
              <span className="font-num text-[9.5px] text-[var(--text-muted)] truncate">
                SMA · EMA · RSI · ATR · REF
              </span>
            </div>

            {formulaError && (
              <div className="text-[10.5px] px-2 py-1 rounded-lg bg-red-500/10 text-red-500 font-num break-words">
                {formulaError}
              </div>
            )}
          </div>

          {/* Strategy Backtest Studio */}
          <div className="rounded-[16px] p-3 glass-tile flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {t.backtestTitle}
              </div>
              {backtestResult && onToggleSignalsOnChart && (
                <GlassPill
                  size="xs"
                  active={showSignalsOnChart}
                  onClick={() => onToggleSignalsOnChart(!showSignalsOnChart)}
                >
                  {showSignalsOnChart ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  <span>
                    {showSignalsOnChart ? t.showMarkersOnChart : t.hideMarkersOnChart}
                  </span>
                </GlassPill>
              )}
            </div>

            {/* Presets */}
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => handleSelectPreset('ma_cross')}
                className="liquid-pill px-2 py-0.5 text-[10px]"
              >
                {t.presetMaCross}
              </button>
              <button
                type="button"
                onClick={() => handleSelectPreset('rsi_reversion')}
                className="liquid-pill px-2 py-0.5 text-[10px]"
              >
                {t.presetRsiMean}
              </button>
              <button
                type="button"
                onClick={() => handleSelectPreset('breakout')}
                className="liquid-pill px-2 py-0.5 text-[10px]"
              >
                {t.presetBreakout}
              </button>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-medium text-[var(--text-muted)]">
                {t.entryRuleLabel}
              </label>
              <input
                type="text"
                value={entryFormula}
                onChange={(e) => {
                  setEntryFormula(e.target.value);
                  setBacktestError(null);
                }}
                spellCheck={false}
                className="w-full px-2.5 py-1.5 rounded-[10px] glass-tile bg-transparent font-num text-[11px] text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-medium text-[var(--text-muted)]">
                {t.exitRuleLabel}
              </label>
              <input
                type="text"
                value={exitFormula}
                onChange={(e) => {
                  setExitFormula(e.target.value);
                  setBacktestError(null);
                }}
                spellCheck={false}
                className="w-full px-2.5 py-1.5 rounded-[10px] glass-tile bg-transparent font-num text-[11px] text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              />
            </div>

            <button
              type="button"
              onClick={handleRunBacktest}
              className="liquid-pill liquid-pill-active px-3 py-1.5 text-[11px] font-semibold justify-center gap-1.5"
            >
              <Play className="w-3 h-3" />
              <span>{t.runBacktestBtn}</span>
            </button>

            {backtestError && (
              <div className="text-[10.5px] px-2 py-1 rounded-lg bg-red-500/10 text-red-500 font-num break-words">
                {backtestError}
              </div>
            )}

            {backtestResult && (
              <div className="flex flex-col gap-2 pt-1">
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <div className="px-2.5 py-1.5 rounded-[10px] glass-tile flex flex-col gap-0.5">
                    <span className="text-[9.5px] text-[var(--text-muted)]">{t.btTotalReturn}</span>
                    <span
                      className="font-num font-semibold"
                      style={{
                        color:
                          backtestResult.totalReturnPct >= 0 ? palette.up : palette.down,
                      }}
                    >
                      {backtestResult.totalReturnPct >= 0 ? '+' : ''}
                      {backtestResult.totalReturnPct.toFixed(2)}%
                    </span>
                  </div>
                  <div className="px-2.5 py-1.5 rounded-[10px] glass-tile flex flex-col gap-0.5">
                    <span className="text-[9.5px] text-[var(--text-muted)]">{t.btBuyHold}</span>
                    <span className="font-num font-semibold text-[var(--text-primary)]">
                      {backtestResult.buyHoldReturnPct >= 0 ? '+' : ''}
                      {backtestResult.buyHoldReturnPct.toFixed(2)}%
                    </span>
                  </div>
                  <div className="px-2.5 py-1.5 rounded-[10px] glass-tile flex flex-col gap-0.5">
                    <span className="text-[9.5px] text-[var(--text-muted)]">{t.btAlpha}</span>
                    <span
                      className="font-num font-semibold"
                      style={{
                        color:
                          backtestResult.excessAlphaPct >= 0 ? palette.up : palette.down,
                      }}
                    >
                      {backtestResult.excessAlphaPct >= 0 ? '+' : ''}
                      {backtestResult.excessAlphaPct.toFixed(2)}%
                    </span>
                  </div>
                  <div className="px-2.5 py-1.5 rounded-[10px] glass-tile flex flex-col gap-0.5">
                    <span className="text-[9.5px] text-[var(--text-muted)]">{t.quantMaxDrawdown}</span>
                    <span className="font-num font-semibold text-[var(--text-primary)]">
                      -{backtestResult.maxDrawdownPct.toFixed(2)}%
                    </span>
                  </div>
                  <div className="px-2.5 py-1.5 rounded-[10px] glass-tile flex flex-col gap-0.5">
                    <span className="text-[9.5px] text-[var(--text-muted)]">{t.btWinRate}</span>
                    <span className="font-num font-semibold text-[var(--text-primary)]">
                      {backtestResult.winRatePct.toFixed(1)}% ({t.btTrades}: {backtestResult.tradeCount})
                    </span>
                  </div>
                  <div className="px-2.5 py-1.5 rounded-[10px] glass-tile flex flex-col gap-0.5">
                    <span className="text-[9.5px] text-[var(--text-muted)]">{t.btProfitFactor}</span>
                    <span className="font-num font-semibold text-[var(--text-primary)]">
                      {backtestResult.profitFactor != null
                        ? backtestResult.profitFactor.toFixed(2)
                        : '∞'}
                    </span>
                  </div>
                  <div className="col-span-2 px-2.5 py-1.5 rounded-[10px] glass-tile flex items-center justify-between gap-2">
                    <span className="text-[9.5px] text-[var(--text-muted)]">{t.avgHoldingDays}</span>
                    <span className="font-num font-semibold text-[var(--text-primary)]">
                      {backtestResult.avgHoldingDays.toFixed(1)}d · {backtestResult.avgHoldingBars.toFixed(1)} bars
                    </span>
                  </div>
                </div>

                {/* Strategy vs Buy & Hold Equity Comparison SVG */}
                {backtestResult.equityCurve.length >= 2 && (() => {
                  const stratPts = backtestResult.equityCurve;
                  const bhPts = backtestResult.buyHoldCurve;
                  const allVals = [...stratPts.map((p) => p.value), ...bhPts.map((p) => p.value), 0];
                  const minV = Math.min(...allVals);
                  const maxV = Math.max(...allVals);
                  const span = Math.max(1e-3, maxV - minV);
                  const W = 260;
                  const H = 84;
                  const padY = 8;
                  const toY = (v: number) =>
                    H - padY - ((v - minV) / span) * (H - padY * 2);
                  const toX = (i: number, n: number) =>
                    n <= 1 ? 0 : (i / (n - 1)) * W;
                  const stratPath = stratPts
                    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i, stratPts.length).toFixed(1)} ${toY(p.value).toFixed(1)}`)
                    .join(' ');
                  const bhPath = bhPts
                    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i, bhPts.length).toFixed(1)} ${toY(p.value).toFixed(1)}`)
                    .join(' ');
                  const zeroY = toY(0);
                  const stratColor =
                    backtestResult.totalReturnPct >= 0 ? palette.up : palette.down;

                  return (
                    <div className="rounded-[12px] p-2.5 bg-[var(--glass-subtle)] flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-[9.5px]">
                        <div className="flex items-center gap-2.5">
                          <span className="inline-flex items-center gap-1 text-[var(--text-primary)] font-medium">
                            <span
                              className="w-2.5 h-[2px] rounded-full inline-block"
                              style={{ backgroundColor: stratColor }}
                            />
                            {t.strategyCurveLabel}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                            <span className="w-2.5 border-t border-dashed border-amber-400 inline-block" />
                            {t.buyHoldCurveLabel}
                          </span>
                        </div>
                        <span className="font-num text-[var(--text-muted)]">
                          {minV.toFixed(1)}% .. {maxV >= 0 ? '+' : ''}
                          {maxV.toFixed(1)}%
                        </span>
                      </div>
                      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[84px] overflow-visible">
                        <line
                          x1="0"
                          y1={zeroY}
                          x2={W}
                          y2={zeroY}
                          stroke="currentColor"
                          strokeOpacity="0.16"
                          strokeDasharray="2 3"
                          strokeWidth="1"
                        />
                        {bhPath && (
                          <path
                            d={bhPath}
                            fill="none"
                            stroke="#f59e0b"
                            strokeOpacity="0.82"
                            strokeWidth="1.4"
                            strokeDasharray="3 2.5"
                          />
                        )}
                        <path
                          d={stratPath}
                          fill="none"
                          stroke={stratColor}
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                  );
                })()}
              </div>
            )}

            <p className="text-[10px] leading-snug text-[var(--text-muted)]">
              {t.btZeroLookaheadHint}
            </p>
          </div>

          {/* Watchlist Batch Strategy Screener (Local Cached Candles) */}
          <div className="rounded-[16px] p-3 glass-tile flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <Radar className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>{t.watchlistScanTitle}</span>
              </div>
              {scanElapsedMs !== null && (
                <span className="font-num text-[9.5px] text-[var(--text-muted)]">
                  {scanCachedCount}/{favorites.length} {t.watchlistScanCoverage} · {scanElapsedMs}ms
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <GlassPill
                size="xs"
                active
                onClick={handleScanWatchlist}
                disabled={scanLoading || favorites.length === 0}
              >
                {scanLoading ? (
                  <RefreshCw className="w-3 h-3 animate-spin" />
                ) : (
                  <Radar className="w-3 h-3" />
                )}
                <span>{scanLoading ? t.watchlistScanning : t.watchlistScanBtn}</span>
              </GlassPill>

              {scanRows.length > 0 && (
                <div className="flex items-center gap-0.5 p-0.5 rounded-full glass-tile text-[9.5px]">
                  {(
                    [
                      { id: 'all', label: `${t.scanFilterAll} (${scanRows.length})` },
                      {
                        id: 'buy',
                        label: `${t.scanFilterBuy} (${scanRows.filter((r) => r.scan.signal === 'buy').length})`,
                      },
                      {
                        id: 'sell',
                        label: `${t.scanFilterSell} (${scanRows.filter((r) => r.scan.signal === 'sell').length})`,
                      },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setScanFilter(f.id)}
                      className={`px-1.5 py-0.5 rounded-full cursor-pointer transition-colors ${
                        scanFilter === f.id
                          ? 'liquid-pill-active text-[var(--text-primary)] font-semibold'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {scanError && (
              <div className="text-[10.5px] px-2 py-1 rounded-lg bg-red-500/10 text-red-500">
                {scanError}
              </div>
            )}

            {scanElapsedMs !== null && scanRows.length === 0 && !scanError && (
              <div className="text-[10.5px] text-[var(--text-muted)] px-1 py-2">
                {t.watchlistScanEmpty}
              </div>
            )}

            {scanRows.length > 0 && (
              <div className="flex flex-col gap-1 max-h-[210px] overflow-y-auto pr-0.5">
                {scanRows
                  .filter((r) => scanFilter === 'all' || r.scan.signal === scanFilter)
                  .map((r) => {
                    const sigColor =
                      r.scan.signal === 'buy'
                        ? palette.up
                        : r.scan.signal === 'sell'
                        ? palette.down
                        : palette.flat;
                    const sigBg =
                      r.scan.signal === 'buy'
                        ? palette.upBg
                        : r.scan.signal === 'sell'
                        ? palette.downBg
                        : 'var(--glass-subtle)';
                    const sigLabel =
                      r.scan.signal === 'buy'
                        ? t.signalBuy
                        : r.scan.signal === 'sell'
                        ? t.signalSell
                        : t.signalNone;
                    return (
                      <button
                        key={r.stock.id}
                        type="button"
                        onClick={() => onSelectStock?.(r.stock)}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[10px] glass-tile hover:bg-[var(--glass-bg-hover)] text-left cursor-pointer transition-colors"
                      >
                        <div className="min-w-0 flex flex-col">
                          <div className="flex items-center gap-1.5">
                            <span className="font-num text-[11px] font-semibold text-[var(--text-primary)]">
                              {r.stock.symbol}
                            </span>
                            <span className="text-[9.5px] text-[var(--text-muted)]">
                              {t.timeframes[r.timeframe] || r.timeframe}
                            </span>
                          </div>
                          <span className="text-[10px] text-[var(--text-muted)] truncate">
                            {r.stock.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 font-num">
                          <div className="text-right">
                            <div className="text-[10.5px] font-semibold text-[var(--text-primary)]">
                              {formatPlainPrice(r.scan.lastClose)}
                            </div>
                            <div
                              className="text-[9.5px]"
                              style={{
                                color: r.scan.lastChangePct >= 0 ? palette.up : palette.down,
                              }}
                            >
                              {r.scan.lastChangePct >= 0 ? '+' : ''}
                              {r.scan.lastChangePct.toFixed(2)}%
                            </div>
                          </div>
                          <span
                            className="px-1.5 py-0.5 rounded-full text-[9.5px] font-semibold min-w-[44px] text-center"
                            style={{ color: sigColor, backgroundColor: sigBg }}
                          >
                            {sigLabel}
                            {r.scan.barsAgo === 1 ? ' -1' : ''}
                          </span>
                        </div>
                      </button>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      )}
    </GlassCard>
  );
};

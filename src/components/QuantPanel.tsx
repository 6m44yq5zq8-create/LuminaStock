import React, { useEffect, useState } from 'react';
import { Activity, BarChart3, Code2, Eye, EyeOff, Newspaper, Play, Trash2, X } from 'lucide-react';
import type {
  CandlePoint,
  ColorScheme,
  LanguageCode,
  ResolvedAppearance,
  StockIdentifier,
  StockQuote,
  Timeframe,
} from '../../shared/types';
import type { FullTranslationDict } from '../i18n/extra';
import { formatCompactNumber, formatPlainPrice, getTrendPalette } from '../utils/format';
import type { QuantReport, SignalBias } from '../utils/quant';
import {
  STRATEGY_PRESETS,
  evaluateFormulaSeries,
  runStrategyBacktest,
  type BacktestResult,
} from '../utils/customScript';
import { GlassCard, GlassPill } from './LiquidGlass';

interface QuantPanelProps {
  stock: StockIdentifier;
  timeframe?: Timeframe;
  report: QuantReport | null;
  quote?: StockQuote | null;
  candles?: CandlePoint[];
  language?: LanguageCode;
  showPivotsOnChart: boolean;
  activeCustomFormula?: string | null;
  colorScheme: ColorScheme;
  resolvedMode: ResolvedAppearance;
  t: FullTranslationDict;
  onTogglePivots: () => void;
  onApplyCustomOverlay?: (formula: string | null) => void;
  onOpenNews?: () => void;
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
  colorScheme,
  resolvedMode,
  t,
  onTogglePivots,
  onApplyCustomOverlay,
  onOpenNews,
  onClose,
}) => {
  const [tab, setTab] = useState<'overview' | 'script'>('overview');
  const [formulaInput, setFormulaInput] = useState<string>(activeCustomFormula || 'EMA(CLOSE, 21)');
  const [formulaError, setFormulaError] = useState<string | null>(null);
  const [entryFormula, setEntryFormula] = useState<string>(STRATEGY_PRESETS[0].entryFormula);
  const [exitFormula, setExitFormula] = useState<string>(STRATEGY_PRESETS[0].exitFormula);
  const [backtestResult, setBacktestResult] = useState<BacktestResult | null>(null);
  const [backtestError, setBacktestError] = useState<string | null>(null);

  useEffect(() => {
    setBacktestResult(null);
    setBacktestError(null);
    setFormulaError(null);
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

  const handleRunBacktest = () => {
    const res = runStrategyBacktest({
      candles,
      entryFormula,
      exitFormula,
      commissionBps: 5,
    });
    if (!res.ok) {
      setBacktestError(res.error);
      setBacktestResult(null);
      return;
    }
    setBacktestError(null);
    setBacktestResult(res);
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

          {/* 3b. Valuation & 52-Week Range Snapshot */}
          {quote && (
            <div className="rounded-[16px] p-3 glass-tile flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {t.valuationTitle}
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
          )}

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
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {t.backtestTitle}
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
              <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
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
              </div>
            )}

            <p className="text-[10px] leading-snug text-[var(--text-muted)]">
              {t.btZeroLookaheadHint}
            </p>
          </div>
        </div>
      )}
    </GlassCard>
  );
};

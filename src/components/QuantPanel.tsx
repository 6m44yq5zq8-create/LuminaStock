import React from 'react';
import { Activity, Eye, EyeOff, X } from 'lucide-react';
import type { ColorScheme, ResolvedAppearance, StockIdentifier } from '../../shared/types';
import type { FullTranslationDict } from '../i18n/extra';
import { formatPlainPrice, getTrendPalette } from '../utils/format';
import type { QuantReport, SignalBias } from '../utils/quant';
import { GlassCard, GlassPill } from './LiquidGlass';

interface QuantPanelProps {
  stock: StockIdentifier;
  report: QuantReport | null;
  showPivotsOnChart: boolean;
  colorScheme: ColorScheme;
  resolvedMode: ResolvedAppearance;
  t: FullTranslationDict;
  onTogglePivots: () => void;
  onClose: () => void;
}

export const QuantPanel: React.FC<QuantPanelProps> = ({
  stock,
  report,
  showPivotsOnChart,
  colorScheme,
  resolvedMode,
  t,
  onTogglePivots,
  onClose,
}) => {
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

      {!report ? (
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
      )}
    </GlassCard>
  );
};

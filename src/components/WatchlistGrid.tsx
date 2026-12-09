import React, { useMemo } from 'react';
import { ArrowLeft, Briefcase, PieChart, Pin, Star, Trash2 } from 'lucide-react';
import { isCryptoAsset } from '../../shared/cryptoUtils';
import type {
  ColorScheme,
  FavoriteStock,
  LanguageCode,
  PortfolioCurrency,
  ResolvedAppearance,
  StockIdentifier,
  StockPosition,
  StockQuote,
} from '../../shared/types';
import type { FullTranslationDict } from '../i18n/extra';
import {
  formatCompactNumber,
  formatPrice,
  formatQuantity,
  formatSigned,
  formatSignedPrice,
  getTrendPalette,
} from '../utils/format';
import { aggregateStockPosition } from '../utils/portfolioAnalytics';
import { GlassCard, GlassPill } from './LiquidGlass';
import { Sparkline } from './Sparkline';

const CURRENCIES: PortfolioCurrency[] = ['USD', 'CNY', 'EUR', 'JPY', 'HKD', 'GBP'];

interface WatchlistGridProps {
  favorites: FavoriteStock[];
  quotes: Record<string, StockQuote>;
  positions: Record<string, StockPosition>;
  fxRates: Record<string, number>;
  baseCurrency: PortfolioCurrency;
  privacyMode: boolean;
  colorScheme: ColorScheme;
  resolvedMode: ResolvedAppearance;
  language: LanguageCode;
  containerWidth?: number;
  t: FullTranslationDict;
  onBaseCurrencyChange: (curr: PortfolioCurrency) => void;
  onSelectStock: (stock: StockIdentifier) => void;
  onRemoveFavorite: (id: string) => void;
  onTogglePin: (id: string) => void;
  onOpenPortfolioXray: () => void;
  onBackToChart: () => void;
}

export const WatchlistGrid: React.FC<WatchlistGridProps> = ({
  favorites,
  quotes,
  positions,
  fxRates,
  baseCurrency,
  privacyMode,
  colorScheme,
  resolvedMode,
  language,
  containerWidth,
  t,
  onBaseCurrencyChange,
  onSelectStock,
  onRemoveFavorite,
  onTogglePin,
  onOpenPortfolioXray,
  onBackToChart,
}) => {
  const palette = useMemo(() => getTrendPalette(colorScheme, resolvedMode), [colorScheme, resolvedMode]);
  const w = containerWidth ?? 1000;
  const gridColsClass = w >= 960 ? 'grid-cols-3' : w >= 560 ? 'grid-cols-2' : 'grid-cols-1';

  // Unified multi-currency portfolio valuation converted via live FX rates into baseCurrency
  const unifiedPortfolio = useMemo(() => {
    const targetRate = fxRates[baseCurrency] || 1;
    let totalValue = 0;
    let totalCost = 0;
    let todayPnl = 0;
    let count = 0;

    for (const pos of Object.values(positions)) {
      if (!pos || pos.shares <= 0 || pos.avgCost <= 0) continue;
      const q = quotes[pos.stockId];
      const price = q && Number.isFinite(q.price) && q.price > 0 ? q.price : pos.avgCost;
      const srcCurr = q?.currency || pos.stockSnapshot?.currency || 'USD';
      const srcRate = fxRates[srcCurr] || 1;
      const fxFactor = targetRate / srcRate;

      totalValue += pos.shares * price * fxFactor;
      totalCost += pos.shares * pos.avgCost * fxFactor;
      todayPnl += q ? pos.shares * q.change * fxFactor : 0;
      count++;
    }

    if (count === 0) return null;
    const totalPnl = totalValue - totalCost;
    const totalPnlPct = totalCost > 0 ? (totalPnl / totalCost) * 100 : 0;
    return { totalValue, totalPnl, totalPnlPct, todayPnl, count };
  }, [positions, quotes, fxRates, baseCurrency]);

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden animate-view-in">
      <GlassCard elevated className="rounded-[22px] px-4 py-3 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2.5">
            <h1 className="text-[15px] font-semibold text-[var(--text-primary)]">
              {t.watchlistOverview}
            </h1>
            <span className="text-xs text-[var(--text-muted)]">
              {favorites.length} {t.itemsCount}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <GlassPill size="xs" onClick={onOpenPortfolioXray}>
              <PieChart className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>{t.portfolioXray}</span>
            </GlassPill>
            <GlassPill onClick={onBackToChart} active>
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t.backToChart}</span>
            </GlassPill>
          </div>
        </div>

        {unifiedPortfolio && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-glass-divider">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-secondary)]">
                <Briefcase className="w-3.5 h-3.5 text-[var(--accent)]" />
                {t.portfolioSummary}
              </span>
              <span className="font-num text-base font-bold text-[var(--text-primary)]">
                {privacyMode ? '••••••••' : formatPrice(unifiedPortfolio.totalValue, baseCurrency)}
              </span>
              <span
                className="font-num font-semibold"
                style={{ color: unifiedPortfolio.totalPnl >= 0 ? palette.up : palette.down }}
              >
                {privacyMode ? '••••' : formatSigned(unifiedPortfolio.totalPnl)} (
                {formatSigned(unifiedPortfolio.totalPnlPct, '%')})
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                {t.todayPnl}:{' '}
                <b
                  className="font-num"
                  style={{ color: unifiedPortfolio.todayPnl >= 0 ? palette.up : palette.down }}
                >
                  {privacyMode ? '••••' : formatSigned(unifiedPortfolio.todayPnl)}
                </b>
              </span>
            </div>

            {/* Live FX Base Currency Selector */}
            <div className="flex items-center gap-1 p-0.5 rounded-full glass-tile">
              {CURRENCIES.map((curr) => (
                <button
                  key={curr}
                  type="button"
                  onClick={() => onBaseCurrencyChange(curr)}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-num font-semibold cursor-pointer transition-colors ${
                    baseCurrency === curr
                      ? 'liquid-pill-active text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {curr}
                </button>
              ))}
            </div>
          </div>
        )}
      </GlassCard>

      <div className="flex-1 overflow-y-auto pr-1">
        {favorites.length === 0 ? (
          <GlassCard className="rounded-[22px] p-12 text-center flex flex-col items-center gap-3">
            <Star className="w-9 h-9 text-[var(--text-muted)] opacity-40" />
            <div className="text-sm font-semibold">{t.watchlistEmptyTitle}</div>
            <div className="text-xs text-[var(--text-secondary)] max-w-sm">
              {t.watchlistEmptyDesc}
            </div>
          </GlassCard>
        ) : (
          <div className={`grid ${gridColsClass} gap-3 pb-4`}>
            {favorites.map((fav) => {
              const q = quotes[fav.id];
              const pos = aggregateStockPosition(positions, fav.id);
              const isUp = (q?.change ?? 0) >= 0;
              const trendColor = q ? (isUp ? palette.up : palette.down) : palette.flat;

              const rangePct =
                q && q.high > q.low
                  ? Math.min(100, Math.max(0, ((q.price - q.low) / (q.high - q.low)) * 100))
                  : 50;

              const posPnl =
                pos && pos.shares > 0 && pos.avgCost > 0 && q
                  ? (q.price - pos.avgCost) * pos.shares
                  : null;
              const posPnlPct =
                pos && pos.shares > 0 && pos.avgCost > 0 && q
                  ? ((q.price - pos.avgCost) / pos.avgCost) * 100
                  : null;

              const isCrypto = isCryptoAsset(fav);

              return (
                <GlassCard
                  key={fav.id}
                  interactive
                  elevated
                  onClick={() => onSelectStock(fav)}
                  className="rounded-[20px] p-4 cursor-pointer flex flex-col gap-3 hover:-translate-y-0.5"
                >
                  <div className="flex items-start justify-between gap-2 relative z-10">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-num font-bold text-[15px] text-[var(--text-primary)]">
                          {fav.symbol}
                        </span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md glass-tile text-[var(--text-secondary)]">
                          {isCrypto ? t.assetFilterCrypto : t.markets[fav.market]}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                        {fav.name}
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onTogglePin(fav.id);
                        }}
                        className={`p-1.5 rounded-full cursor-pointer transition-colors ${
                          fav.pinned
                            ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'text-[var(--text-muted)] hover:bg-[var(--glass-subtle)]'
                        }`}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveFavorite(fav.id);
                        }}
                        className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-end justify-between gap-3 relative z-10">
                    <div>
                      <div className="font-num text-[22px] font-bold tracking-tight text-[var(--text-primary)]">
                        {q ? formatPrice(q.price, q.currency) : '—'}
                      </div>
                      <div
                        className="inline-flex items-center gap-1.5 font-num text-xs font-semibold px-2 py-0.5 rounded-full mt-1"
                        style={{
                          color: trendColor,
                          backgroundColor: q ? (isUp ? palette.upBg : palette.downBg) : 'transparent',
                        }}
                      >
                        <span>{q ? formatSignedPrice(q.change) : '—'}</span>
                        <span>({q ? formatSigned(q.changePercent, '%') : '—'})</span>
                      </div>
                    </div>

                    <Sparkline data={q?.sparkline} color={trendColor} width={96} height={38} />
                  </div>

                  {posPnl !== null && posPnlPct !== null && pos && (
                    <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl glass-tile text-[11px] relative z-10">
                      <span className="text-[var(--text-secondary)]">
                        <Briefcase className="w-3 h-3 inline mr-1 text-[var(--accent)]" />
                        {privacyMode
                          ? '••••'
                          : `${formatQuantity(pos.shares, isCrypto)} @ ${formatPrice(pos.avgCost, q?.currency)}`}
                      </span>
                      <span
                        className="font-num font-semibold"
                        style={{ color: posPnl >= 0 ? palette.up : palette.down }}
                      >
                        {privacyMode ? '' : `${formatSigned(posPnl)} `}({formatSigned(posPnlPct, '%')})
                      </span>
                    </div>
                  )}

                  <div className="pt-2.5 border-t border-glass-divider flex flex-col gap-1.5 relative z-10">
                    <div className="flex items-center justify-between text-[10px] font-num text-[var(--text-muted)]">
                      <span>L {q ? formatPrice(q.low, q.currency) : '—'}</span>
                      <span>H {q ? formatPrice(q.high, q.currency) : '—'}</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full glass-tile overflow-hidden relative">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${rangePct}%`,
                          background: trendColor,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)] mt-0.5">
                      <span>
                        {t.volume}:{' '}
                        <b className="font-num font-semibold text-[var(--text-primary)]">
                          {formatCompactNumber(q?.volume, language)}
                        </b>
                      </span>
                      <span className="text-[10px] text-[var(--text-muted)] uppercase">
                        {fav.exchange}
                      </span>
                    </div>
                  </div>
                </GlassCard>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

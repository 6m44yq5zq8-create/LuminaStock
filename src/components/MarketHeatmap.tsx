import React, { useMemo, useState } from 'react';
import { ArrowLeft, Grid3X3 } from 'lucide-react';
import { isCryptoAsset } from '../../shared/cryptoUtils';
import type {
  ColorScheme,
  FavoriteStock,
  ResolvedAppearance,
  StockIdentifier,
  StockQuote,
} from '../../shared/types';
import type { FullTranslationDict } from '../i18n/extra';
import { formatPlainPrice, formatSigned } from '../utils/format';
import { GlassCard, GlassPill } from './LiquidGlass';

interface MarketHeatmapProps {
  favorites: FavoriteStock[];
  popularStocks: StockIdentifier[];
  quotes: Record<string, StockQuote>;
  fxRates: Record<string, number>;
  colorScheme: ColorScheme;
  resolvedMode: ResolvedAppearance;
  t: FullTranslationDict;
  onSelectStock: (stock: StockIdentifier) => void;
  onBackToChart: () => void;
}

function getHeatTileColors(
  pct: number,
  colorScheme: ColorScheme,
  mode: ResolvedAppearance
): { bg: string; border: string; text: string } {
  const intensity = Math.min(1, Math.abs(pct) / 4.5); // saturates around ±4.5%
  const isPositive = pct >= 0;
  const useRed = (colorScheme === 'cn' && isPositive) || (colorScheme === 'us' && !isPositive);

  if (Math.abs(pct) < 0.04) {
    return {
      bg: mode === 'light' ? 'rgba(148, 163, 184, 0.18)' : 'rgba(148, 163, 184, 0.12)',
      border: mode === 'light' ? 'rgba(100, 116, 139, 0.22)' : 'rgba(148, 163, 184, 0.20)',
      text: mode === 'light' ? '#1e293b' : '#f1f5f9',
    };
  }

  const alpha = mode === 'light' ? 0.16 + intensity * 0.62 : 0.20 + intensity * 0.62;
  if (useRed) {
    return {
      bg: `rgba(220, 38, 38, ${alpha.toFixed(2)})`,
      border: `rgba(239, 68, 68, ${(0.28 + intensity * 0.4).toFixed(2)})`,
      text: intensity > 0.42 || mode === 'dark' ? '#ffffff' : '#7f1d1d',
    };
  }
  return {
    bg: `rgba(22, 163, 74, ${alpha.toFixed(2)})`,
    border: `rgba(34, 197, 94, ${(0.28 + intensity * 0.4).toFixed(2)})`,
    text: intensity > 0.42 || mode === 'dark' ? '#ffffff' : '#14532d',
  };
}

export const MarketHeatmap: React.FC<MarketHeatmapProps> = ({
  favorites,
  popularStocks,
  quotes,
  fxRates,
  colorScheme,
  resolvedMode,
  t,
  onSelectStock,
  onBackToChart,
}) => {
  const [assetFilter, setAssetFilter] = useState<'all' | 'equities' | 'crypto'>('all');

  const items = useMemo(() => {
    const map = new Map<string, StockIdentifier>();
    for (const f of favorites) map.set(f.id, f);
    for (const p of popularStocks) {
      if (!map.has(p.id)) map.set(p.id, p);
    }

    const sorted = [...map.values()]
      .filter((s) => {
        const crypto = isCryptoAsset(s);
        if (assetFilter === 'crypto') return crypto;
        if (assetFilter === 'equities') return !crypto && s.assetType !== 'COMMODITY';
        return true;
      })
      .map((s) => {
        const q = quotes[s.id];
        if (!q) return null;
        const curr = q.currency || s.currency || 'USD';
        const rate = fxRates[curr] || 1;
        const rawWeight =
          q.marketCap && q.marketCap > 0
            ? q.marketCap
            : q.amount && q.amount > 0
            ? q.amount
            : (q.volume || 0) * (q.price || 0);
        const mcapUsd = rawWeight > 0 ? rawWeight / rate : 0;
        return { stock: s, quote: q, mcapUsd };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort(
        (a, b) =>
          b.mcapUsd - a.mcapUsd || Math.abs(b.quote.changePercent) - Math.abs(a.quote.changePercent)
      );

    return sorted.map((entry, idx) => {
      // Proportional visual hierarchy: top 2 mega-caps 2x2, next 3 large-caps 2x1, others 1x1
      const colSpan = idx < 5 ? 2 : 1;
      const rowSpan = idx < 2 ? 2 : 1;
      return { ...entry, colSpan, rowSpan };
    });
  }, [favorites, popularStocks, quotes, fxRates, assetFilter]);

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden animate-view-in">
      <GlassCard elevated className="rounded-[22px] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Grid3X3 className="w-4 h-4 text-[var(--accent)]" />
            <h1 className="text-[15px] font-semibold text-[var(--text-primary)]">{t.heatmap}</h1>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5 m-0">
            {t.heatmapSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 p-0.5 rounded-full glass-tile text-[11px]">
            {(
              [
                { id: 'all', label: t.assetFilterAll },
                { id: 'equities', label: t.assetFilterEquities },
                { id: 'crypto', label: t.assetFilterCrypto },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAssetFilter(opt.id)}
                className={`px-2.5 py-1 rounded-full font-medium cursor-pointer transition-colors ${
                  assetFilter === opt.id
                    ? 'liquid-pill-active text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <GlassPill onClick={onBackToChart} active>
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t.backToChart}</span>
          </GlassPill>
        </div>
      </GlassCard>

      <GlassCard
        elevated
        className="flex-1 min-h-0 rounded-[22px] p-3.5 overflow-y-auto"
      >
        <div
          className="grid gap-2 h-full min-h-[420px]"
          style={{
            gridTemplateColumns: 'repeat(auto-fill, minmax(136px, 1fr))',
            gridAutoRows: 'minmax(92px, 1fr)',
            gridAutoFlow: 'dense',
          }}
        >
          {items.map(({ stock, quote, colSpan, rowSpan }) => {
            const pct = quote.changePercent ?? 0;
            const style = getHeatTileColors(pct, colorScheme, resolvedMode);
            const isLarge = colSpan === 2 && rowSpan === 2;
            const isWide = colSpan === 2;
            const isCrypto = isCryptoAsset(stock);

            return (
              <button
                key={stock.id}
                type="button"
                onClick={() => onSelectStock(stock)}
                style={{
                  backgroundColor: style.bg,
                  borderColor: style.border,
                  color: style.text,
                  gridColumn: `span ${colSpan}`,
                  gridRow: `span ${rowSpan}`,
                }}
                className="rounded-[16px] border p-3 flex flex-col justify-between text-left cursor-pointer transition-transform hover:scale-[1.012] active:scale-[0.99] backdrop-blur-md shadow-sm"
              >
                <div className="flex items-start justify-between gap-1 w-full">
                  <div className="min-w-0">
                    <div
                      className={`font-num font-bold tracking-tight truncate ${
                        isLarge ? 'text-xl' : isWide ? 'text-base' : 'text-[13px]'
                      }`}
                    >
                      {stock.symbol}
                    </div>
                    <div className="text-[11px] opacity-80 truncate">{stock.name}</div>
                  </div>
                  <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-black/15 text-current shrink-0">
                    {isCrypto ? t.assetFilterCrypto : t.markets[stock.market]}
                  </span>
                </div>

                <div className="mt-2">
                  <div className="font-num text-xs opacity-90">{formatPlainPrice(quote.price)}</div>
                  <div
                    className={`font-num font-bold tracking-tight ${
                      isLarge ? 'text-2xl' : isWide ? 'text-lg' : 'text-sm'
                    }`}
                  >
                    {formatSigned(pct, '%')}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </GlassCard>
    </div>
  );
};

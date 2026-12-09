import React, { useEffect, useMemo, useState } from 'react';
import { isCryptoAsset } from '../../shared/cryptoUtils';
import type {
  ColorScheme,
  ResolvedAppearance,
  StockIdentifier,
  StockQuote,
} from '../../shared/types';
import type { FullTranslationDict } from '../i18n/extra';
import { formatPlainPrice, formatSigned, getTrendPalette } from '../utils/format';
import { getMarketSessionStatus } from '../utils/marketHours';

interface MarketTickerBarProps {
  indices: StockQuote[];
  colorScheme: ColorScheme;
  resolvedMode: ResolvedAppearance;
  compactVertical?: boolean;
  t: FullTranslationDict;
  onSelectIndex: (stock: StockIdentifier) => void;
}

export const MarketTickerBar: React.FC<MarketTickerBarProps> = ({
  indices,
  colorScheme,
  resolvedMode,
  compactVertical = false,
  t,
  onSelectIndex,
}) => {
  const [clockTick, setClockTick] = useState(() => Date.now());
  const palette = useMemo(
    () => getTrendPalette(colorScheme, resolvedMode),
    [colorScheme, resolvedMode]
  );

  useEffect(() => {
    const timer = setInterval(() => setClockTick(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  if (indices.length === 0) return null;

  const now = new Date(clockTick);

  return (
    <div className={`px-3 sm:px-4 shrink-0 z-20 ${compactVertical ? 'pb-0.5' : 'pb-1'}`}>
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
        {indices.map((idx) => {
          const isUp = idx.change >= 0;
          const color = isUp ? palette.up : palette.down;
          const label = (idx.i18nKey && t.indices[idx.i18nKey]) || idx.name;
          const session = getMarketSessionStatus(
            idx.market,
            now,
            isCryptoAsset(idx) ? 'CRYPTO' : idx.assetType
          );
          return (
            <button
              key={idx.id}
              type="button"
              onClick={() => onSelectIndex(idx)}
              title={`${label} · ${
                session.is24x7
                  ? t.market24x7
                  : session.isOpen
                  ? t.marketOpen
                  : t.marketClosed
              } (${session.localTime})`}
              className={`liquid-glass rounded-full flex items-center gap-1.5 shrink-0 hover:bg-[var(--glass-bg-hover)] hover:-translate-y-[1px] cursor-pointer transition-all duration-150 ${
                compactVertical ? 'px-2 py-0.5 text-[10.5px]' : 'px-2.5 py-1 text-[11px]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  session.isOpen ? 'bg-emerald-500 animate-pulse-live' : 'bg-slate-400/50'
                }`}
              />
              <span className="font-medium text-[var(--text-secondary)]">{label}</span>
              <span className="font-num font-semibold text-[var(--text-primary)]">
                {formatPlainPrice(idx.price)}
              </span>
              <span
                className="font-num font-semibold px-1.5 py-[1px] rounded-full text-[10px]"
                style={{
                  color,
                  backgroundColor: isUp ? palette.upBg : palette.downBg,
                }}
              >
                {formatSigned(idx.changePercent, '%')}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

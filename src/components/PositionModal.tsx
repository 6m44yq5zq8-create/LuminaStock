import React, { useEffect, useState } from 'react';
import { Briefcase, Trash2, X } from 'lucide-react';
import type {
  ColorScheme,
  ResolvedAppearance,
  StockIdentifier,
  StockPosition,
  StockQuote,
} from '../../shared/types';
import type { FullTranslationDict } from '../i18n/extra';
import { formatPrice, formatSigned, getTrendPalette } from '../utils/format';
import { AnimatedModal } from './LiquidGlass';

interface PositionModalProps {
  open: boolean;
  stock: StockIdentifier;
  quote: StockQuote | null;
  position?: StockPosition;
  colorScheme: ColorScheme;
  resolvedMode: ResolvedAppearance;
  t: FullTranslationDict;
  onSave: (shares: number, avgCost: number, accountName?: string) => void;
  onClear: () => void;
  onClose: () => void;
}

export const PositionModal: React.FC<PositionModalProps> = ({
  open,
  stock,
  quote,
  position,
  colorScheme,
  resolvedMode,
  t,
  onSave,
  onClear,
  onClose,
}) => {
  const [shares, setShares] = useState('');
  const [avgCost, setAvgCost] = useState('');
  const [accountName, setAccountName] = useState('');

  useEffect(() => {
    if (open) {
      setShares(position?.shares ? String(position.shares) : '');
      setAvgCost(
        position?.avgCost
          ? String(position.avgCost)
          : quote?.price
          ? String(Number(quote.price.toFixed(2)))
          : ''
      );
      setAccountName(position?.accountName || '');
    }
  }, [open, position, quote?.price]);

  const palette = getTrendPalette(colorScheme, resolvedMode);
  const numShares = Number(shares);
  const numCost = Number(avgCost);
  const validPreview = Number.isFinite(numShares) && numShares > 0 && Number.isFinite(numCost) && numCost > 0;
  const price = quote?.price ?? 0;
  const marketValue = validPreview && price > 0 ? numShares * price : 0;
  const costValue = validPreview ? numShares * numCost : 0;
  const totalPnl = marketValue - costValue;
  const totalPnlPct = costValue > 0 ? (totalPnl / costValue) * 100 : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validPreview) return;
    onSave(numShares, numCost, accountName.trim() || undefined);
    onClose();
  };

  return (
    <AnimatedModal
      open={open}
      onClose={onClose}
      menuId="modal-position"
      cardClassName="w-full max-w-[420px] rounded-[24px] p-5 flex flex-col gap-4"
    >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {t.position} · <span className="font-num">{stock.symbol}</span>
            </h2>
          </div>
          <button type="button" onClick={onClose} className="liquid-pill w-8 h-8 p-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[var(--text-secondary)]">{t.shares}</span>
              <input
                type="number"
                step="any"
                min="0"
                value={shares}
                onChange={(e) => setShares(e.target.value)}
                placeholder="100"
                className="px-3 py-2 rounded-xl glass-tile bg-transparent outline-none text-xs font-num text-[var(--text-primary)] focus:border-[var(--accent-border)]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[var(--text-secondary)]">{t.avgCost}</span>
              <input
                type="number"
                step="any"
                min="0"
                value={avgCost}
                onChange={(e) => setAvgCost(e.target.value)}
                placeholder="0.00"
                className="px-3 py-2 rounded-xl glass-tile bg-transparent outline-none text-xs font-num text-[var(--text-primary)] focus:border-[var(--accent-border)]"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">{t.accountLabel}</span>
            <input
              type="text"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder={t.accountPlaceholder}
              className="px-3 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-border)]"
            />
          </label>

          {validPreview && price > 0 && (
            <div className="rounded-[14px] p-3 glass-tile grid grid-cols-2 gap-2 text-xs">
              <div>
                <div className="text-[10px] text-[var(--text-muted)]">{t.marketValue}</div>
                <div className="font-num font-semibold text-[var(--text-primary)] mt-0.5">
                  {formatPrice(marketValue, quote?.currency)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[var(--text-muted)]">{t.totalPnl}</div>
                <div
                  className="font-num font-semibold mt-0.5"
                  style={{ color: totalPnl >= 0 ? palette.up : palette.down }}
                >
                  {formatSigned(totalPnl)} ({formatSigned(totalPnlPct, '%')})
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            {position && position.shares > 0 ? (
              <button
                type="button"
                onClick={() => {
                  onClear();
                  onClose();
                }}
                className="liquid-pill px-3 py-1.5 text-xs text-red-500 rounded-xl"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t.clearPosition}</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="liquid-pill px-3.5 py-1.5 text-xs rounded-xl"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={!validPreview}
                className="liquid-pill liquid-pill-active px-4 py-1.5 text-xs font-semibold rounded-xl disabled:opacity-45"
              >
                {t.savePosition}
              </button>
            </div>
          </div>
        </form>
    </AnimatedModal>
  );
};

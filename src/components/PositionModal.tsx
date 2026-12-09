import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Briefcase, Plus, Trash2, X } from 'lucide-react';
import { getAdaptivePriceDecimals, isCryptoAsset } from '../../shared/cryptoUtils';
import type {
  ColorScheme,
  ResolvedAppearance,
  StockIdentifier,
  StockPosition,
  StockQuote,
} from '../../shared/types';
import type { FullTranslationDict } from '../i18n/extra';
import { formatPrice, formatSigned, getTrendPalette } from '../utils/format';
import { normalizeAccountName } from '../utils/portfolioAnalytics';
import { AnimatedModal } from './LiquidGlass';

interface PositionModalProps {
  open: boolean;
  stock: StockIdentifier;
  quote: StockQuote | null;
  position?: StockPosition;
  positionsForStock?: Array<{ key: string; position: StockPosition }>;
  colorScheme: ColorScheme;
  resolvedMode: ResolvedAppearance;
  t: FullTranslationDict;
  onSave: (
    shares: number,
    avgCost: number,
    accountName?: string,
    editingKey?: string
  ) => void;
  onClear: (positionKey?: string) => void;
  onClose: () => void;
}

export const PositionModal: React.FC<PositionModalProps> = ({
  open,
  stock,
  quote,
  position,
  positionsForStock,
  colorScheme,
  resolvedMode,
  t,
  onSave,
  onClear,
  onClose,
}) => {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [shares, setShares] = useState('');
  const [avgCost, setAvgCost] = useState('');
  const [accountName, setAccountName] = useState('');
  const isCrypto = isCryptoAsset(stock);

  const entries = useMemo(() => {
    if (positionsForStock && positionsForStock.length > 0) return positionsForStock;
    if (position && position.shares > 0) return [{ key: position.stockId, position }];
    return [];
  }, [positionsForStock, position]);

  const wasOpenRef = useRef(false);
  const lastStockIdRef = useRef(stock.id);

  useEffect(() => {
    const justOpened = open && (!wasOpenRef.current || lastStockIdRef.current !== stock.id);
    wasOpenRef.current = open;
    lastStockIdRef.current = stock.id;

    if (!justOpened) return;

    if (entries.length > 0) {
      const first = entries[0];
      setSelectedKey(first.key);
      setShares(String(first.position.shares));
      setAvgCost(String(first.position.avgCost));
      setAccountName(first.position.accountName || '');
    } else {
      setSelectedKey(null);
      setShares('');
      setAvgCost(
        quote?.price
          ? String(Number(quote.price.toFixed(getAdaptivePriceDecimals(quote.price))))
          : ''
      );
      setAccountName('');
    }
  }, [open, stock.id, entries, quote?.price]);

  const handleSelectEntry = (key: string, pos: StockPosition) => {
    setSelectedKey(key);
    setShares(String(pos.shares));
    setAvgCost(String(pos.avgCost));
    setAccountName(pos.accountName || '');
  };

  const handleStartNewAccount = () => {
    setSelectedKey(null);
    setShares('');
    setAvgCost(
      quote?.price
        ? String(Number(quote.price.toFixed(getAdaptivePriceDecimals(quote.price))))
        : ''
    );
    setAccountName('');
  };

  const activeEntry = selectedKey ? entries.find((e) => e.key === selectedKey) : undefined;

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
    onSave(numShares, numCost, accountName.trim() || undefined, selectedKey ?? undefined);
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

        {entries.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {entries.map(({ key, position: entryPos }) => (
              <button
                key={key}
                type="button"
                onClick={() => handleSelectEntry(key, entryPos)}
                className={`liquid-pill px-2.5 py-1 text-[11px] font-medium ${
                  selectedKey === key ? 'liquid-pill-active text-[var(--text-primary)]' : ''
                }`}
              >
                <span>{normalizeAccountName(entryPos.accountName)}</span>
                <span className="font-num text-[10px] opacity-75">({entryPos.shares})</span>
              </button>
            ))}
            <button
              type="button"
              onClick={handleStartNewAccount}
              title="+"
              className={`liquid-pill px-2 py-1 text-[11px] font-medium ${
                selectedKey === null ? 'liquid-pill-active text-[var(--text-primary)]' : ''
              }`}
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                {isCrypto ? t.quantityLabel : t.shares}
              </span>
              <input
                type="number"
                step="any"
                min="0"
                value={shares}
                onChange={(e) => setShares(e.target.value)}
                placeholder={isCrypto ? '0.5' : '100'}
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
            {activeEntry && activeEntry.position.shares > 0 ? (
              <button
                type="button"
                onClick={() => {
                  onClear(activeEntry.key);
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

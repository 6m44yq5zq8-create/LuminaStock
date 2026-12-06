import React, { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import type { PriceAlert, StockIdentifier, StockQuote } from '../../shared/types';
import type { FullTranslationDict } from '../i18n/extra';
import { formatPrice } from '../utils/format';
import { AnimatedModal, GlassPill } from './LiquidGlass';

interface AlertsModalProps {
  open: boolean;
  currentStock: StockIdentifier;
  currentQuote: StockQuote | null;
  alerts: PriceAlert[];
  quotes: Record<string, StockQuote>;
  t: FullTranslationDict;
  onCreateAlert: (alert: Omit<PriceAlert, 'id' | 'createdAt' | 'triggered'>) => void;
  onDeleteAlert: (id: string) => void;
  onRearmAlert: (id: string) => void;
  onToggleAlert: (id: string) => void;
  onClose: () => void;
}

export const AlertsModal: React.FC<AlertsModalProps> = ({
  open,
  currentStock,
  currentQuote,
  alerts,
  quotes,
  t,
  onCreateAlert,
  onDeleteAlert,
  onRearmAlert,
  onToggleAlert,
  onClose,
}) => {
  const [condition, setCondition] = useState<'above' | 'below'>('above');
  const [targetInput, setTargetInput] = useState('');

  useEffect(() => {
    if (open && currentQuote?.price) {
      const suggested =
        condition === 'above'
          ? (currentQuote.price * 1.03).toFixed(2)
          : (currentQuote.price * 0.97).toFixed(2);
      setTargetInput(suggested);
    }
  }, [open, currentStock.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(targetInput);
    if (!Number.isFinite(num) || num <= 0) return;
    onCreateAlert({
      stockId: currentStock.id,
      symbol: currentStock.symbol,
      name: currentQuote?.name || currentStock.name,
      currency: currentQuote?.currency || currentStock.currency,
      stockSnapshot: currentStock,
      condition,
      targetPrice: num,
      enabled: true,
    });
  };

  return (
    <AnimatedModal
      open={open}
      onClose={onClose}
      menuId="modal-alerts"
      cardClassName="w-full max-w-[520px] max-h-[82vh] flex flex-col rounded-[24px] p-5 gap-4"
    >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.alerts}</h2>
          </div>
          <button type="button" onClick={onClose} className="liquid-pill w-8 h-8 p-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Add Alert Form for Active Stock */}
        <form onSubmit={handleSubmit} className="rounded-[18px] p-3.5 glass-tile flex flex-col gap-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--text-primary)]">
              <span className="font-num">{currentStock.symbol}</span> · {currentQuote?.name || currentStock.name}
            </span>
            {currentQuote && (
              <span className="font-num text-[var(--text-secondary)]">
                {formatPrice(currentQuote.price, currentQuote.currency)}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <GlassPill
              size="xs"
              active={condition === 'above'}
              onClick={() => {
                setCondition('above');
                if (currentQuote?.price) setTargetInput((currentQuote.price * 1.03).toFixed(2));
              }}
              className="py-1.5 rounded-xl"
            >
              ≥ {t.alertAbove}
            </GlassPill>
            <GlassPill
              size="xs"
              active={condition === 'below'}
              onClick={() => {
                setCondition('below');
                if (currentQuote?.price) setTargetInput((currentQuote.price * 0.97).toFixed(2));
              }}
              className="py-1.5 rounded-xl"
            >
              ≤ {t.alertBelow}
            </GlassPill>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="number"
              step="any"
              min="0.0001"
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              placeholder={t.targetPrice}
              className="flex-1 px-3 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs font-num text-[var(--text-primary)] focus:border-[var(--accent-border)]"
            />
            <button
              type="submit"
              className="liquid-pill liquid-pill-active px-3.5 py-1.5 text-xs font-medium rounded-xl"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.addAlert}</span>
            </button>
          </div>
        </form>

        {/* Alert List */}
        <div className="flex-1 overflow-y-auto flex flex-col gap-1.5 min-h-[120px] pr-0.5">
          {alerts.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--text-muted)]">{t.noAlerts}</div>
          ) : (
            alerts.map((al) => {
              const live = quotes[al.stockId];
              return (
                <div
                  key={al.id}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-[14px] glass-tile ${
                    !al.enabled ? 'opacity-55' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-num font-semibold text-xs text-[var(--text-primary)]">
                        {al.symbol}
                      </span>
                      <span className="font-num text-xs font-medium text-amber-500">
                        {al.condition === 'above' ? '≥' : '≤'}{' '}
                        {formatPrice(al.targetPrice, al.currency)}
                      </span>
                      {al.triggered ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          {t.alertTriggered}
                        </span>
                      ) : (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full glass-tile text-[var(--text-muted)]">
                          {t.alertActive}
                        </span>
                      )}
                    </div>
                    <div className="text-[10.5px] text-[var(--text-muted)] truncate mt-0.5">
                      {al.name}
                      {live ? ` · ${formatPrice(live.price, live.currency)}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {al.triggered ? (
                      <button
                        type="button"
                        onClick={() => onRearmAlert(al.id)}
                        title={t.alertReset}
                        className="p-1.5 rounded-full hover:bg-[var(--glass-subtle)] text-[var(--text-secondary)] cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onToggleAlert(al.id)}
                        className="px-2 py-1 rounded-full text-[10px] glass-tile text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {al.enabled ? 'ON' : 'OFF'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteAlert(al.id)}
                      title={t.delete}
                      className="p-1.5 rounded-full hover:bg-red-500/12 text-[var(--text-muted)] hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
    </AnimatedModal>
  );
};

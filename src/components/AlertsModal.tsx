import React, { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Moon, Plus, Repeat, RotateCcw, Trash2, X } from 'lucide-react';
import { getAdaptivePriceDecimals } from '../../shared/cryptoUtils';
import type {
  PriceAlert,
  PriceAlertCondition,
  PriceAlertRepeatMode,
  StockIdentifier,
  StockQuote,
} from '../../shared/types';
import {
  formatAlertConditionSummary,
  isAlertSilencedToday,
  isPercentAlertCondition,
} from '../../shared/alertUtils';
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

const PCT_PRESETS = [3, 5, 8];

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
  const [condition, setCondition] = useState<PriceAlertCondition>('above');
  const [repeatMode, setRepeatMode] = useState<PriceAlertRepeatMode>('once');
  const [targetInput, setTargetInput] = useState('');

  const isPctMode = isPercentAlertCondition(condition);

  useEffect(() => {
    if (open) {
      if (isPercentAlertCondition(condition)) {
        setTargetInput('5');
      } else if (currentQuote?.price) {
        const decimals = getAdaptivePriceDecimals(currentQuote.price);
        const suggested =
          condition === 'above'
            ? (currentQuote.price * 1.03).toFixed(decimals)
            : (currentQuote.price * 0.97).toFixed(decimals);
        setTargetInput(suggested);
      }
    }
  }, [open, currentStock.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSelectCondition = (nextCond: PriceAlertCondition) => {
    setCondition(nextCond);
    if (isPercentAlertCondition(nextCond)) {
      if (!isPercentAlertCondition(condition) || !targetInput || Number(targetInput) > 50) {
        setTargetInput('5');
      }
    } else if (currentQuote?.price) {
      const decimals = getAdaptivePriceDecimals(currentQuote.price);
      setTargetInput(
        (nextCond === 'above' ? currentQuote.price * 1.03 : currentQuote.price * 0.97).toFixed(
          decimals
        )
      );
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(targetInput);
    if (!Number.isFinite(num) || num <= 0) return;
    if (isPctMode) {
      const pct = Math.min(200, Math.abs(num));
      onCreateAlert({
        stockId: currentStock.id,
        symbol: currentStock.symbol,
        name: currentQuote?.name || currentStock.name,
        currency: currentQuote?.currency || currentStock.currency,
        stockSnapshot: currentStock,
        condition,
        targetPrice: pct,
        targetChangePct: pct,
        repeatMode,
        enabled: true,
      });
      return;
    }

    onCreateAlert({
      stockId: currentStock.id,
      symbol: currentStock.symbol,
      name: currentQuote?.name || currentStock.name,
      currency: currentQuote?.currency || currentStock.currency,
      stockSnapshot: currentStock,
      condition,
      targetPrice: num,
      repeatMode,
      enabled: true,
    });
  };

  return (
    <AnimatedModal
      open={open}
      onClose={onClose}
      menuId="modal-alerts"
      cardClassName="w-full max-w-[540px] max-h-[84vh] flex flex-col rounded-[24px] p-5 gap-4"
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
            <span className="font-num">{currentStock.symbol}</span> ·{' '}
            {currentQuote?.name || currentStock.name}
          </span>
          {currentQuote && (
            <span className="font-num text-[var(--text-secondary)]">
              {formatPrice(currentQuote.price, currentQuote.currency)}{' '}
              <span className="opacity-75">
                ({currentQuote.changePercent >= 0 ? '+' : ''}
                {currentQuote.changePercent.toFixed(2)}%)
              </span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <GlassPill
            size="xs"
            active={condition === 'above'}
            onClick={() => handleSelectCondition('above')}
            className="py-1.5 rounded-xl"
          >
            ≥ {t.alertAbove}
          </GlassPill>
          <GlassPill
            size="xs"
            active={condition === 'below'}
            onClick={() => handleSelectCondition('below')}
            className="py-1.5 rounded-xl"
          >
            ≤ {t.alertBelow}
          </GlassPill>
          <GlassPill
            size="xs"
            active={condition === 'changePctUp'}
            onClick={() => handleSelectCondition('changePctUp')}
            className="py-1.5 rounded-xl"
          >
            ↑ {t.alertPctUp}
          </GlassPill>
          <GlassPill
            size="xs"
            active={condition === 'changePctDown'}
            onClick={() => handleSelectCondition('changePctDown')}
            className="py-1.5 rounded-xl"
          >
            ↓ {t.alertPctDown}
          </GlassPill>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-[10.5px] text-[var(--text-muted)]">{t.repeatModeLabel}:</span>
            <GlassPill
              size="xs"
              active={repeatMode === 'once'}
              onClick={() => setRepeatMode('once')}
            >
              <span>{t.repeatOnce}</span>
            </GlassPill>
            <GlassPill
              size="xs"
              active={repeatMode === 'daily'}
              onClick={() => setRepeatMode('daily')}
            >
              <Repeat className="w-3 h-3" />
              <span>{t.repeatDaily}</span>
            </GlassPill>
          </div>

          {isPctMode && (
            <div className="flex items-center gap-1">
              {PCT_PRESETS.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setTargetInput(String(pct))}
                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-num cursor-pointer transition-colors ${
                    Number(targetInput) === pct
                      ? 'liquid-pill-active text-[var(--text-primary)] font-semibold'
                      : 'glass-tile text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 flex items-center">
            <input
              type="number"
              step="any"
              min="0.00000001"
              max={isPctMode ? 200 : undefined}
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              placeholder={isPctMode ? t.targetPctLabel : t.targetPrice}
              className="w-full px-3 py-1.5 rounded-xl glass-tile bg-transparent outline-none text-xs font-num text-[var(--text-primary)] focus:border-[var(--accent-border)]"
            />
            {isPctMode && (
              <span className="absolute right-3 text-xs font-num text-[var(--text-muted)] pointer-events-none">
                %
              </span>
            )}
          </div>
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
            const silencedToday = isAlertSilencedToday(al);
            const condSummary = formatAlertConditionSummary(al, (v) =>
              formatPrice(v, al.currency)
            );
            return (
              <div
                key={al.id}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-[14px] glass-tile ${
                  !al.enabled ? 'opacity-55' : ''
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-num font-semibold text-xs text-[var(--text-primary)]">
                      {al.symbol}
                    </span>
                    <span className="font-num text-xs font-medium text-amber-500">
                      {condSummary}
                    </span>
                    {silencedToday ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-500">
                        <Moon className="w-2.5 h-2.5" />
                        {t.alertSilencedToday}
                      </span>
                    ) : al.triggered ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        {t.alertTriggered}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full glass-tile text-[var(--text-muted)]">
                        {al.repeatMode === 'daily' && <Repeat className="w-2.5 h-2.5" />}
                        {al.repeatMode === 'daily' ? t.alertDailyArmed : t.alertActive}
                      </span>
                    )}
                  </div>
                  <div className="text-[10.5px] text-[var(--text-muted)] truncate mt-0.5">
                    {al.name}
                    {live ? ` · ${formatPrice(live.price, live.currency)}` : ''}
                    {live && Number.isFinite(live.changePercent)
                      ? ` (${live.changePercent >= 0 ? '+' : ''}${live.changePercent.toFixed(2)}%)`
                      : ''}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {al.triggered || silencedToday ? (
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

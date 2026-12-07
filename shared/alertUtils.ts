import type { PriceAlert, StockQuote } from './types';

export function getLocalDateKey(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isPercentAlertCondition(condition: PriceAlert['condition']): boolean {
  return condition === 'changePctUp' || condition === 'changePctDown';
}

export function getAlertThresholdValue(alert: PriceAlert): number {
  if (isPercentAlertCondition(alert.condition)) {
    const pct = alert.targetChangePct ?? alert.targetPrice;
    return Number.isFinite(pct) ? Math.abs(pct) : 0;
  }
  return Number.isFinite(alert.targetPrice) ? alert.targetPrice : 0;
}

export function isAlertSilencedToday(alert: PriceAlert, nowMs = Date.now()): boolean {
  return alert.repeatMode === 'daily' && alert.lastTriggeredDate === getLocalDateKey(nowMs);
}

export function isAlertArmed(alert: PriceAlert, nowMs = Date.now()): boolean {
  if (!alert.enabled) return false;
  if (alert.repeatMode === 'daily') {
    return !isAlertSilencedToday(alert, nowMs);
  }
  return !alert.triggered;
}

export function evaluatePriceAlert(
  alert: PriceAlert,
  quote: Pick<StockQuote, 'price' | 'changePercent'> | null | undefined,
  nowMs = Date.now()
): { hit: boolean; updatedAlert: PriceAlert } {
  if (!isAlertArmed(alert, nowMs) || !quote || !Number.isFinite(quote.price) || quote.price <= 0) {
    return { hit: false, updatedAlert: alert };
  }

  let hit = false;
  if (alert.condition === 'above') {
    hit = quote.price >= alert.targetPrice;
  } else if (alert.condition === 'below') {
    hit = quote.price <= alert.targetPrice;
  } else if (alert.condition === 'changePctUp') {
    const thresholdPct = getAlertThresholdValue(alert);
    hit = Number.isFinite(quote.changePercent) && quote.changePercent >= thresholdPct;
  } else if (alert.condition === 'changePctDown') {
    const thresholdPct = getAlertThresholdValue(alert);
    hit = Number.isFinite(quote.changePercent) && quote.changePercent <= -thresholdPct;
  }

  if (!hit) {
    return { hit: false, updatedAlert: alert };
  }

  if (alert.repeatMode === 'daily') {
    return {
      hit: true,
      updatedAlert: {
        ...alert,
        triggered: false,
        triggeredAt: nowMs,
        lastTriggeredDate: getLocalDateKey(nowMs),
      },
    };
  }

  return {
    hit: true,
    updatedAlert: {
      ...alert,
      triggered: true,
      triggeredAt: nowMs,
    },
  };
}

export function formatAlertConditionSummary(
  alert: PriceAlert,
  formatCurrencyPrice: (price: number) => string
): string {
  const val = getAlertThresholdValue(alert);
  switch (alert.condition) {
    case 'above':
      return `≥ ${formatCurrencyPrice(val)}`;
    case 'below':
      return `≤ ${formatCurrencyPrice(val)}`;
    case 'changePctUp':
      return `≥ +${val.toFixed(2)}%`;
    case 'changePctDown':
      return `≤ -${val.toFixed(2)}%`;
  }
}

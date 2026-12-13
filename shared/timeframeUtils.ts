import type {
  CandlePoint,
  ChartPeriod,
  ChartViewportPreset,
  IntradayDepth,
  Timeframe,
} from './types';

export const CHART_PERIODS: ChartPeriod[] = [
  '1D',
  '5D',
  '15m',
  '1H',
  'DAY',
  'WEEK',
  'MONTH',
];

export const SPLIT_PANE_PERIODS: ChartPeriod[] = [
  '1D',
  '5D',
  'DAY',
  'WEEK',
  'MONTH',
];

export const VIEWPORT_PRESETS: ChartViewportPreset[] = ['3M', '1Y', 'ALL'];

export const INTRADAY_DEPTHS: IntradayDepth[] = ['standard', 'extended', 'max'];

export function normalizeIntradayDepth(depth?: unknown): IntradayDepth {
  return depth === 'extended' || depth === 'max' ? depth : 'standard';
}

export function isDepthScopedIntradayTimeframe(tf: Timeframe | string): boolean {
  return tf === '15m' || tf === '1H';
}

export function isMultiDayIntradayTimeframe(tf: Timeframe | string): boolean {
  return tf === '5D' || tf === '15m' || tf === '1H';
}

/**
 * Formats time-scale tick marks for multi-day intraday charts (5D / 15m / 1H).
 * Matches lightweight-charts TickMarkType enum values:
 *   0 = Year, 1 = Month, 2 = DayOfMonth, 3 = Time, 4 = TimeWithSeconds
 * Uses UTC getters because LuminaStock shifts candle timestamps to exchange local wall-clock (or UTC for crypto).
 */
export function formatMultiDayIntradayTickMark(
  timeSec: number,
  tickMarkType: number
): string {
  const d = new Date(timeSec * 1000);
  const y = d.getUTCFullYear();
  const mo = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  if (tickMarkType === 0) return `${y}/${mo}`;
  if (tickMarkType === 1 || tickMarkType === 2) return `${mo}/${day}`;
  return `${hh}:${mm}`;
}

export function isHistoricalKlinePeriod(tf: Timeframe | string): boolean {
  return tf === 'DAY' || tf === 'WEEK' || tf === 'MONTH';
}

export function normalizeChartPeriod(tf?: string | null): {
  period: ChartPeriod;
  legacyViewport?: ChartViewportPreset;
} {
  if (
    tf === '1D' ||
    tf === '5D' ||
    tf === '15m' ||
    tf === '1H' ||
    tf === 'DAY' ||
    tf === 'WEEK' ||
    tf === 'MONTH'
  ) {
    return { period: tf };
  }
  if (tf === '1M' || tf === '3M' || tf === '6M' || tf === 'YTD') {
    return { period: 'DAY', legacyViewport: '3M' };
  }
  if (tf === '1Y') {
    return { period: 'DAY', legacyViewport: '1Y' };
  }
  if (tf === '5Y') {
    return { period: 'WEEK', legacyViewport: 'ALL' };
  }
  if (tf === 'MAX') {
    return { period: 'MONTH', legacyViewport: 'ALL' };
  }
  return { period: 'DAY' };
}

export function computeInitialLogicalRange(
  candlesLength: number,
  timeframe: Timeframe,
  rightPaddingBars = 5
): { from: number; to: number } | null {
  if (!Number.isFinite(candlesLength) || candlesLength <= 0) return null;
  let defaultBars: number | null = null;
  if (timeframe === 'DAY') defaultBars = 110;
  else if (timeframe === 'WEEK') defaultBars = 104;
  else if (timeframe === 'MONTH') defaultBars = 84;
  else if (timeframe === '15m') defaultBars = 140;
  else if (timeframe === '1H') defaultBars = 120;

  if (defaultBars === null || candlesLength <= defaultBars) {
    return null;
  }
  return {
    from: candlesLength - defaultBars,
    to: candlesLength - 1 + rightPaddingBars,
  };
}

export function computeViewportLogicalRangeForPreset(
  candles: ReadonlyArray<Pick<CandlePoint, 'time'>>,
  preset: ChartViewportPreset,
  rightPaddingBars = 5
): { from: number; to: number } | null {
  if (!Array.isArray(candles) || candles.length === 0) return null;
  if (preset === 'ALL') return null;

  const lookbackSec = (preset === '3M' ? 92 : 366) * 86400;
  const lastTime = candles[candles.length - 1].time;
  const targetStart = lastTime - lookbackSec;

  let startIdx = candles.length - 1;
  for (let i = 0; i < candles.length; i++) {
    if (candles[i].time >= targetStart) {
      startIdx = i;
      break;
    }
  }

  const minWindow = Math.min(candles.length, 10);
  const from = Math.min(startIdx, Math.max(0, candles.length - minWindow));
  return {
    from,
    to: candles.length - 1 + rightPaddingBars,
  };
}

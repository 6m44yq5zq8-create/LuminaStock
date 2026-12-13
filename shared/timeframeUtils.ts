import type {
  CandlePoint,
  ChartPeriod,
  ChartViewportPreset,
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

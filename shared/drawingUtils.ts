import { roundAdaptivePrice } from './cryptoUtils';
import type {
  CandlePoint,
  ChartDrawing,
  CustomPriceLine,
  TrendlineDrawing,
} from './types';

export interface RangeMeasureStats {
  startTime: number;
  endTime: number;
  barCount: number;
  startPrice: number;
  endPrice: number;
  priceChange: number;
  changePercent: number;
  highPrice: number;
  lowPrice: number;
  amplitudePercent: number;
  totalVolume: number;
}

export function isTrendlineDrawing(drawing: ChartDrawing): drawing is TrendlineDrawing {
  return drawing.type === 'trendline';
}

export function isHorizontalDrawing(drawing: ChartDrawing): drawing is CustomPriceLine {
  return drawing.type !== 'trendline';
}

export function normalizeDrawingsMap(raw: unknown): Record<string, ChartDrawing[]> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }

  const out: Record<string, ChartDrawing[]> = {};
  for (const [stockId, rawList] of Object.entries(raw as Record<string, unknown>)) {
    if (!stockId || !Array.isArray(rawList)) continue;
    const validList: ChartDrawing[] = [];

    for (let i = 0; i < rawList.length; i++) {
      const item = rawList[i] as Record<string, unknown> | null;
      if (!item || typeof item !== 'object') continue;

      if (item.type === 'trendline') {
        const start = item.start as Record<string, unknown> | undefined;
        const end = item.end as Record<string, unknown> | undefined;
        if (!start || !end) continue;
        const sTime = Number(start.time);
        const sPrice = Number(start.price);
        const eTime = Number(end.time);
        const ePrice = Number(end.price);
        if (
          !Number.isFinite(sTime) ||
          !Number.isFinite(sPrice) ||
          sPrice <= 0 ||
          !Number.isFinite(eTime) ||
          !Number.isFinite(ePrice) ||
          ePrice <= 0
        ) {
          continue;
        }
        const tl: TrendlineDrawing = {
          id:
            typeof item.id === 'string' && item.id.trim()
              ? item.id
              : `tl_${Date.now()}_${i}`,
          stockId:
            typeof item.stockId === 'string' && item.stockId.trim() ? item.stockId : stockId,
          type: 'trendline',
          start: { time: sTime, price: sPrice },
          end: { time: eTime, price: ePrice },
          color:
            typeof item.color === 'string' && item.color.trim() ? item.color : '#0ea5e9',
          ...(typeof item.label === 'string' && item.label.trim() ? { label: item.label } : {}),
          createdAt:
            typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
              ? item.createdAt
              : Date.now(),
        };
        validList.push(tl);
      } else {
        const price = Number(item.price);
        if (!Number.isFinite(price) || price <= 0) continue;
        const hl: CustomPriceLine = {
          id:
            typeof item.id === 'string' && item.id.trim()
              ? item.id
              : `ln_${Date.now()}_${i}`,
          stockId:
            typeof item.stockId === 'string' && item.stockId.trim() ? item.stockId : stockId,
          ...(item.type === 'horizontal' ? { type: 'horizontal' as const } : {}),
          price,
          ...(typeof item.label === 'string' && item.label.trim() ? { label: item.label } : {}),
          color:
            typeof item.color === 'string' && item.color.trim() ? item.color : '#8b5cf6',
          createdAt:
            typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
              ? item.createdAt
              : Date.now(),
        };
        validList.push(hl);
      }
    }

    if (validList.length > 0) {
      out[stockId] = validList;
    }
  }

  return out;
}

export function computeRangeMeasureStats(
  candles: ReadonlyArray<CandlePoint>,
  startTime: number,
  endTime: number
): RangeMeasureStats | null {
  if (
    !Array.isArray(candles) ||
    candles.length === 0 ||
    !Number.isFinite(startTime) ||
    !Number.isFinite(endTime)
  ) {
    return null;
  }

  const from = Math.min(startTime, endTime);
  const to = Math.max(startTime, endTime);
  const slice = candles.filter((c) => c.time >= from && c.time <= to);
  if (slice.length === 0) return null;

  const first = slice[0];
  const last = slice[slice.length - 1];
  const rawStartPrice = first.open > 0 ? first.open : first.close;
  const rawEndPrice = last.close;
  const startPrice = roundAdaptivePrice(rawStartPrice, 4, 10);
  const endPrice = roundAdaptivePrice(rawEndPrice, 4, 10);
  const priceChange = roundAdaptivePrice(rawEndPrice - rawStartPrice, 4, 10);
  const changePercent =
    rawStartPrice > 0
      ? Number((((rawEndPrice - rawStartPrice) / rawStartPrice) * 100).toFixed(2))
      : 0;

  let rawHigh = -Infinity;
  let rawLow = Infinity;
  let rawVol = 0;

  for (const c of slice) {
    const h = Number.isFinite(c.high) && c.high > 0 ? c.high : Math.max(c.open, c.close);
    const l = Number.isFinite(c.low) && c.low > 0 ? c.low : Math.min(c.open, c.close);
    if (h > rawHigh) rawHigh = h;
    if (l < rawLow) rawLow = l;
    if (Number.isFinite(c.volume) && c.volume > 0) {
      rawVol += c.volume;
    }
  }

  const highPrice = roundAdaptivePrice(Number.isFinite(rawHigh) ? rawHigh : rawEndPrice, 4, 10);
  const lowPrice = roundAdaptivePrice(Number.isFinite(rawLow) ? rawLow : rawEndPrice, 4, 10);
  const amplitudePercent =
    rawLow > 0
      ? Number((((rawHigh - rawLow) / rawLow) * 100).toFixed(2))
      : rawStartPrice > 0
      ? Number((((rawHigh - rawLow) / rawStartPrice) * 100).toFixed(2))
      : 0;

  const totalVolume =
    rawVol <= 0 ? 0 : rawVol < 100 ? Number(rawVol.toFixed(4)) : Math.round(rawVol);

  return {
    startTime: first.time,
    endTime: last.time,
    barCount: slice.length,
    startPrice,
    endPrice,
    priceChange,
    changePercent,
    highPrice,
    lowPrice,
    amplitudePercent,
    totalVolume,
  };
}

export function findLogicalIndexForTime(
  candles: ReadonlyArray<Pick<CandlePoint, 'time'>>,
  targetTime: number
): number | null {
  const n = candles.length;
  if (n === 0 || !Number.isFinite(targetTime)) return null;
  if (n === 1) return 0;

  const firstTime = candles[0].time;
  const lastTime = candles[n - 1].time;

  if (targetTime <= firstTime) {
    const step = candles[1].time - firstTime;
    if (targetTime === firstTime) return 0;
    const safeStep = step > 0 ? step : 86400;
    return (targetTime - firstTime) / safeStep;
  }

  if (targetTime >= lastTime) {
    if (targetTime === lastTime) return n - 1;
    const step = lastTime - candles[n - 2].time;
    const safeStep = step > 0 ? step : 86400;
    return n - 1 + (targetTime - lastTime) / safeStep;
  }

  let lo = 0;
  let hi = n - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const t = candles[mid].time;
    if (t === targetTime) return mid;
    if (t < targetTime) lo = mid + 1;
    else hi = mid - 1;
  }

  // hi is the greatest index with candles[hi].time < targetTime
  const leftIdx = Math.max(0, Math.min(n - 2, hi));
  const t0 = candles[leftIdx].time;
  const t1 = candles[leftIdx + 1].time;
  const span = t1 - t0;
  if (span <= 0) return leftIdx;
  return leftIdx + (targetTime - t0) / span;
}

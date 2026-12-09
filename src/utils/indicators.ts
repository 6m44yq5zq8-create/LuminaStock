import { roundAdaptivePrice } from '../../shared/cryptoUtils';
import type { CandlePoint } from '../../shared/types';

export interface LinePoint {
  time: number;
  value: number;
}

export interface MacdPoint {
  time: number;
  macd: number;
  signal: number;
  histogram: number;
}

export interface KdjPoint {
  time: number;
  k: number;
  d: number;
  j: number;
}

export interface BollPoint {
  time: number;
  upper: number;
  middle: number;
  lower: number;
}

/**
 * Transform OHLC candles into Heikin-Ashi candles
 */
export function computeHeikinAshi(candles: CandlePoint[]): CandlePoint[] {
  if (candles.length === 0) return [];
  const result: CandlePoint[] = [];

  for (let i = 0; i < candles.length; i++) {
    const cur = candles[i];
    const haClose = (cur.open + cur.high + cur.low + cur.close) / 4;
    const haOpen =
      i === 0 ? (cur.open + cur.close) / 2 : (result[i - 1].open + result[i - 1].close) / 2;
    const haHigh = Math.max(cur.high, haOpen, haClose);
    const haLow = Math.min(cur.low, haOpen, haClose);

    result.push({
      time: cur.time,
      open: roundAdaptivePrice(haOpen, 4),
      high: roundAdaptivePrice(haHigh, 4),
      low: roundAdaptivePrice(haLow, 4),
      close: roundAdaptivePrice(haClose, 4),
      volume: cur.volume,
    });
  }

  return result;
}

/** Simple Moving Average */
export function computeSMA(candles: CandlePoint[], period: number): LinePoint[] {
  const result: LinePoint[] = [];
  if (candles.length < period) return result;
  let sum = 0;
  for (let i = 0; i < candles.length; i++) {
    sum += candles[i].close;
    if (i >= period) {
      sum -= candles[i - period].close;
    }
    if (i >= period - 1) {
      result.push({
        time: candles[i].time,
        value: roundAdaptivePrice(sum / period, 4),
      });
    }
  }
  return result;
}

/** Exponential Moving Average */
export function computeEMA(candles: CandlePoint[], period: number): LinePoint[] {
  const result: LinePoint[] = [];
  if (candles.length === 0) return result;
  const k = 2 / (period + 1);
  let ema = candles[0].close;
  for (let i = 0; i < candles.length; i++) {
    if (i === 0) {
      ema = candles[0].close;
    } else {
      ema = candles[i].close * k + ema * (1 - k);
    }
    if (i >= period - 1 || candles.length < period) {
      result.push({
        time: candles[i].time,
        value: roundAdaptivePrice(ema, 4),
      });
    }
  }
  return result;
}

/** Bollinger Bands (20, 2) */
export function computeBollingerBands(
  candles: CandlePoint[],
  period = 20,
  stdDevMultiplier = 2
): BollPoint[] {
  const result: BollPoint[] = [];
  if (candles.length < period) return result;

  for (let i = period - 1; i < candles.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      sum += candles[j].close;
    }
    const mean = sum / period;
    let sqDiffSum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const diff = candles[j].close - mean;
      sqDiffSum += diff * diff;
    }
    const stdDev = Math.sqrt(sqDiffSum / period);
    result.push({
      time: candles[i].time,
      upper: roundAdaptivePrice(mean + stdDevMultiplier * stdDev, 4),
      middle: roundAdaptivePrice(mean, 4),
      lower: roundAdaptivePrice(mean - stdDevMultiplier * stdDev, 4),
    });
  }
  return result;
}

/** VWAP (or precomputed avg price for intraday) */
export function computeVWAP(candles: CandlePoint[]): LinePoint[] {
  const result: LinePoint[] = [];
  let cumPV = 0;
  let cumVol = 0;

  for (const c of candles) {
    if (typeof c.avg === 'number' && Number.isFinite(c.avg) && c.avg > 0) {
      result.push({ time: c.time, value: roundAdaptivePrice(c.avg, 4) });
      continue;
    }
    const typical = (c.high + c.low + c.close) / 3;
    const vol = c.volume && c.volume > 0 ? c.volume : 1;
    cumPV += typical * vol;
    cumVol += vol;
    result.push({
      time: c.time,
      value: roundAdaptivePrice(cumPV / cumVol, 4),
    });
  }
  return result;
}

/** MACD (12, 26, 9) */
export function computeMACD(
  candles: CandlePoint[],
  fast = 12,
  slow = 26,
  signalPeriod = 9
): MacdPoint[] {
  if (candles.length < slow) return [];
  const kFast = 2 / (fast + 1);
  const kSlow = 2 / (slow + 1);
  const kSig = 2 / (signalPeriod + 1);

  let emaFast = candles[0].close;
  let emaSlow = candles[0].close;
  let signal = 0;
  const result: MacdPoint[] = [];

  for (let i = 0; i < candles.length; i++) {
    const close = candles[i].close;
    emaFast = i === 0 ? close : close * kFast + emaFast * (1 - kFast);
    emaSlow = i === 0 ? close : close * kSlow + emaSlow * (1 - kSlow);
    const macd = emaFast - emaSlow;
    signal = i === 0 ? macd : macd * kSig + signal * (1 - kSig);
    const histogram = (macd - signal) * 2;
    if (i >= slow - 1) {
      result.push({
        time: candles[i].time,
        macd: roundAdaptivePrice(macd, 4, 10),
        signal: roundAdaptivePrice(signal, 4, 10),
        histogram: roundAdaptivePrice(histogram, 4, 10),
      });
    }
  }
  return result;
}

/** RSI (14) */
export function computeRSI(candles: CandlePoint[], period = 14): LinePoint[] {
  if (candles.length <= period) return [];
  const result: LinePoint[] = [];
  let avgGain = 0;
  let avgLoss = 0;

  for (let i = 1; i <= period; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    if (diff >= 0) avgGain += diff;
    else avgLoss += -diff;
  }
  avgGain /= period;
  avgLoss /= period;

  const firstRsi =
    avgGain === 0 && avgLoss === 0 ? 50 : avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  result.push({ time: candles[period].time, value: Number(firstRsi.toFixed(2)) });

  for (let i = period + 1; i < candles.length; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    const rsi =
      avgGain === 0 && avgLoss === 0 ? 50 : avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    result.push({ time: candles[i].time, value: Number(rsi.toFixed(2)) });
  }
  return result;
}

/** KDJ (9, 3, 3) */
export function computeKDJ(candles: CandlePoint[], period = 9): KdjPoint[] {
  if (candles.length < period) return [];
  const result: KdjPoint[] = [];
  let prevK = 50;
  let prevD = 50;

  for (let i = period - 1; i < candles.length; i++) {
    let highest = -Infinity;
    let lowest = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      if (candles[j].high > highest) highest = candles[j].high;
      if (candles[j].low < lowest) lowest = candles[j].low;
    }
    const rsv = highest === lowest ? 50 : ((candles[i].close - lowest) / (highest - lowest)) * 100;
    const k = (2 / 3) * prevK + (1 / 3) * rsv;
    const d = (2 / 3) * prevD + (1 / 3) * k;
    const j = 3 * k - 2 * d;
    prevK = k;
    prevD = d;
    result.push({
      time: candles[i].time,
      k: Number(k.toFixed(2)),
      d: Number(d.toFixed(2)),
      j: Number(j.toFixed(2)),
    });
  }
  return result;
}

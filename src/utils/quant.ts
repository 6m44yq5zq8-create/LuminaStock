import { getAdaptivePriceDecimals, roundAdaptivePrice } from '../../shared/cryptoUtils';
import type { CandlePoint } from '../../shared/types';
import {
  computeBollingerBands,
  computeEMA,
  computeKDJ,
  computeMACD,
  computeRSI,
  computeSMA,
} from './indicators';

export type SignalBias = 'buy' | 'neutral' | 'sell';
export type ConsensusRating = 'strong_sell' | 'sell' | 'neutral' | 'buy' | 'strong_buy';

export interface IndicatorSignalItem {
  id: string;
  name: string;
  valueText: string;
  bias: SignalBias;
}

export interface PivotLevels {
  r2: number;
  r1: number;
  pivot: number;
  s1: number;
  s2: number;
}

export interface QuantReport {
  score: number; // -100 to +100
  rating: ConsensusRating;
  buyCount: number;
  neutralCount: number;
  sellCount: number;
  signals: IndicatorSignalItem[];
  annualizedVolPct: number | null;
  maxDrawdownPct: number;
  winRatePct: number;
  returnVolRatio: number | null;
  volumeRatio: number | null;
  pivots: PivotLevels;
}

export function estimatePeriodsPerYear(
  candles: CandlePoint[],
  isIntraday: boolean,
  isCrypto = false
): number {
  const daysPerYear = isCrypto ? 365 : 252;
  const hoursPerDay = isCrypto ? 24 : 6.5;
  const fallback = isIntraday ? daysPerYear * (isCrypto ? 24 : 12) : daysPerYear;
  if (candles.length < 2) return fallback;

  const deltas: number[] = [];
  const scaleToSec = candles[0].time > 1e11 ? 0.001 : 1;
  for (let i = 1; i < candles.length; i++) {
    const dt = (candles[i].time - candles[i - 1].time) * scaleToSec;
    if (Number.isFinite(dt) && dt > 0) deltas.push(dt);
  }
  if (deltas.length === 0) return fallback;

  deltas.sort((a, b) => a - b);
  const mid = Math.floor(deltas.length / 2);
  const medianDtSec =
    deltas.length % 2 === 1 ? deltas[mid] : (deltas[mid - 1] + deltas[mid]) / 2;

  if (!Number.isFinite(medianDtSec) || medianDtSec <= 0) return fallback;
  if (medianDtSec >= 20 * 86400) return 12;
  if (medianDtSec >= 4 * 86400) return 52;
  if (!isIntraday || medianDtSec >= 18 * 3600) return daysPerYear;

  const tradingSecondsPerDay = hoursPerDay * 3600;
  const barsPerDay = Math.max(1, Math.min(480, tradingSecondsPerDay / medianDtSec));
  return Math.round(daysPerYear * barsPerDay);
}

export function computeQuantReport(
  candles: CandlePoint[],
  isIntraday: boolean,
  isCrypto = false
): QuantReport | null {
  if (candles.length < 15) return null;

  const latest = candles[candles.length - 1];
  const signals: IndicatorSignalItem[] = [];

  // 1. MA5 vs MA20
  const ma5 = computeSMA(candles, 5);
  const ma20 = computeSMA(candles, 20);
  if (ma5.length > 0 && ma20.length > 0) {
    const v5 = ma5[ma5.length - 1].value;
    const v20 = ma20[ma20.length - 1].value;
    if (v20 > 0) {
      const diffPct = ((v5 - v20) / v20) * 100;
      const bias: SignalBias = diffPct > 0.35 ? 'buy' : diffPct < -0.35 ? 'sell' : 'neutral';
      signals.push({
        id: 'ma5_20',
        name: 'MA 5 / 20',
        valueText: `${diffPct >= 0 ? '+' : ''}${diffPct.toFixed(2)}%`,
        bias,
      });
    }
  }

  // 2. Price vs MA60 (or MA20 fallback if fewer than 60 bars)
  const ma60 = computeSMA(candles, Math.min(60, candles.length));
  if (ma60.length > 0) {
    const ref = ma60[ma60.length - 1].value;
    if (ref > 0) {
      const diffPct = ((latest.close - ref) / ref) * 100;
      const bias: SignalBias = diffPct > 0.5 ? 'buy' : diffPct < -0.5 ? 'sell' : 'neutral';
      signals.push({
        id: 'ma_trend',
        name: candles.length >= 60 ? 'Price / MA60' : `Price / MA${candles.length}`,
        valueText: `${diffPct >= 0 ? '+' : ''}${diffPct.toFixed(2)}%`,
        bias,
      });
    }
  }

  // 3. EMA12 vs EMA26
  const ema12 = computeEMA(candles, 12);
  const ema26 = computeEMA(candles, 26);
  if (ema12.length > 0 && ema26.length > 0) {
    const e12 = ema12[ema12.length - 1].value;
    const e26 = ema26[ema26.length - 1].value;
    if (e26 > 0) {
      const diffPct = ((e12 - e26) / e26) * 100;
      const bias: SignalBias = diffPct > 0.25 ? 'buy' : diffPct < -0.25 ? 'sell' : 'neutral';
      signals.push({
        id: 'ema_12_26',
        name: 'EMA 12 / 26',
        valueText: `${diffPct >= 0 ? '+' : ''}${diffPct.toFixed(2)}%`,
        bias,
      });
    }
  }

  // 4. RSI (14)
  const rsi = computeRSI(candles, 14);
  if (rsi.length > 0) {
    const val = rsi[rsi.length - 1].value;
    // Oversold (<35) = contrarian buy, Overbought (>70) = sell, healthy bullish 52..68 = buy
    const bias: SignalBias =
      val < 32 ? 'buy' : val > 72 ? 'sell' : val >= 55 ? 'buy' : val <= 44 ? 'sell' : 'neutral';
    signals.push({
      id: 'rsi14',
      name: 'RSI (14)',
      valueText: val.toFixed(1),
      bias,
    });
  }

  // 5. MACD (12, 26, 9)
  const macd = computeMACD(candles);
  if (macd.length > 0) {
    const m = macd[macd.length - 1];
    const bias: SignalBias =
      m.histogram > 0 && m.macd > m.signal
        ? 'buy'
        : m.histogram < 0 && m.macd < m.signal
        ? 'sell'
        : 'neutral';
    const histAbs = Math.abs(m.histogram);
    const histDec = histAbs > 0 && histAbs < 0.05 ? getAdaptivePriceDecimals(histAbs * 10) : 2;
    const histStr = m.histogram.toFixed(Math.min(8, Math.max(2, histDec)));
    signals.push({
      id: 'macd',
      name: 'MACD (12,26,9)',
      valueText: m.histogram >= 0 ? `+${histStr}` : histStr,
      bias,
    });
  }

  // 6. KDJ (9, 3, 3)
  const kdj = computeKDJ(candles, 9);
  if (kdj.length > 0) {
    const k = kdj[kdj.length - 1];
    const bias: SignalBias =
      k.j < 20 || (k.k > k.d && k.k < 80)
        ? 'buy'
        : k.j > 85 || (k.k < k.d && k.k > 20)
        ? 'sell'
        : 'neutral';
    signals.push({
      id: 'kdj',
      name: 'KDJ (9,3,3)',
      valueText: `K ${k.k.toFixed(0)} / D ${k.d.toFixed(0)}`,
      bias,
    });
  }

  // 7. Bollinger %B
  const boll = computeBollingerBands(candles, 20, 2);
  if (boll.length > 0) {
    const b = boll[boll.length - 1];
    const width = b.upper - b.lower;
    const pctB = width > 0 ? ((latest.close - b.lower) / width) * 100 : 50;
    const bias: SignalBias = pctB < 20 ? 'buy' : pctB > 85 ? 'sell' : 'neutral';
    signals.push({
      id: 'boll_b',
      name: 'BOLL %B',
      valueText: `${pctB.toFixed(0)}%`,
      bias,
    });
  }

  // 8. Volume Surge Ratio (Latest vs 20-bar avg)
  const recentVols = candles.slice(-21, -1).map((c) => c.volume).filter((v) => v > 0);
  let volumeRatio: number | null = null;
  if (recentVols.length >= 5 && latest.volume > 0) {
    const avgVol = recentVols.reduce((a, b) => a + b, 0) / recentVols.length;
    if (avgVol > 0) {
      volumeRatio = latest.volume / avgVol;
      const upBar = latest.close >= latest.open;
      const bias: SignalBias =
        volumeRatio >= 1.35 ? (upBar ? 'buy' : 'sell') : 'neutral';
      signals.push({
        id: 'vol_ratio',
        name: 'Vol / Avg20',
        valueText: `${volumeRatio.toFixed(2)}x`,
        bias,
      });
    }
  }

  const buyCount = signals.filter((s) => s.bias === 'buy').length;
  const sellCount = signals.filter((s) => s.bias === 'sell').length;
  const neutralCount = signals.length - buyCount - sellCount;
  const score = signals.length > 0 ? Math.round(((buyCount - sellCount) / signals.length) * 100) : 0;

  let rating: ConsensusRating = 'neutral';
  if (score >= 55) rating = 'strong_buy';
  else if (score >= 18) rating = 'buy';
  else if (score <= -55) rating = 'strong_sell';
  else if (score <= -18) rating = 'sell';

  // Quantitative Risk & Performance Metrics
  let peak = candles[0].high;
  let maxDrawdown = 0;
  let upBars = 0;
  const logReturns: number[] = [];

  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    if (c.close >= c.open) upBars++;
    if (c.high > peak) peak = c.high;
    if (peak > 0) {
      const dd = (peak - c.low) / peak;
      if (dd > maxDrawdown) maxDrawdown = dd;
    }
    if (i > 0 && candles[i - 1].close > 0 && c.close > 0) {
      logReturns.push(Math.log(c.close / candles[i - 1].close));
    }
  }

  let annualizedVolPct: number | null = null;
  let returnVolRatio: number | null = null;
  if (logReturns.length >= 5) {
    const mean = logReturns.reduce((a, b) => a + b, 0) / logReturns.length;
    const variance =
      logReturns.reduce((acc, r) => acc + (r - mean) * (r - mean), 0) / (logReturns.length - 1);
    const std = Math.sqrt(variance);
    const periodsPerYear = estimatePeriodsPerYear(candles, isIntraday, isCrypto);
    annualizedVolPct = std * Math.sqrt(periodsPerYear) * 100;
    if (std > 1e-9) {
      returnVolRatio = (mean / std) * Math.sqrt(periodsPerYear);
    }
  }

  // Classic Pivot Support & Resistance computed from recent 20-bar range + latest bar blend
  const recentWindow = candles.slice(-20);
  const h = Math.max(...recentWindow.map((c) => c.high));
  const l = Math.min(...recentWindow.map((c) => c.low));
  const c = latest.close;
  const pivotDec = getAdaptivePriceDecimals(c);
  const pivot = (h + l + c) / 3;
  const r1 = 2 * pivot - l;
  const s1 = 2 * pivot - h;
  const r2 = pivot + (h - l);
  const s2 = Math.max(0, pivot - (h - l));

  return {
    score,
    rating,
    buyCount,
    neutralCount,
    sellCount,
    signals,
    annualizedVolPct,
    maxDrawdownPct: maxDrawdown * 100,
    winRatePct: (upBars / candles.length) * 100,
    returnVolRatio,
    volumeRatio,
    pivots: {
      r2: roundAdaptivePrice(r2, pivotDec),
      r1: roundAdaptivePrice(r1, pivotDec),
      pivot: roundAdaptivePrice(pivot, pivotDec),
      s1: roundAdaptivePrice(s1, pivotDec),
      s2: roundAdaptivePrice(s2, pivotDec),
    },
  };
}

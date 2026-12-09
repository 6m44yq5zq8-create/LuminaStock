import { isCryptoAsset } from '../../shared/cryptoUtils';
import type {
  CandlePoint,
  MarketCode,
  PortfolioCurrency,
  StockIdentifier,
  StockPosition,
  StockQuote,
} from '../../shared/types';
import { normalizeBrokerSymbol } from '../../shared/symbolNormalizer';

export interface HoldingAnalyticsRow {
  rowKey: string;
  stock: StockIdentifier;
  position: StockPosition;
  accountName: string;
  price: number;
  prevClose: number;
  currency: string;
  fxFactor: number;
  marketValueBase: number;
  costValueBase: number;
  totalPnlBase: number;
  totalPnlPct: number;
  todayPnlBase: number;
  weightPct: number;
}

export interface AllocationSlice {
  key: string;
  label: string;
  valueBase: number;
  weightPct: number;
  color: string;
  stock?: StockIdentifier;
}

export interface PortfolioSummary {
  rows: HoldingAnalyticsRow[];
  accounts: string[];
  totalValueBase: number;
  totalCostBase: number;
  totalPnlBase: number;
  totalPnlPct: number;
  todayPnlBase: number;
  hhiIndex: number;
  concentrationRating: 'low' | 'moderate' | 'high';
  top3WeightPct: number;
  byHolding: AllocationSlice[];
  byMarket: AllocationSlice[];
  byCurrency: AllocationSlice[];
}

export interface EquityCurvePoint {
  time: number;
  value: number;
}

export interface EquityCurveResult {
  portfolioSeries: EquityCurvePoint[];
  benchmarkSeries: EquityCurvePoint[];
  portfolioReturnPct: number | null;
  benchmarkReturnPct: number | null;
  alphaPct: number | null;
  annualizedVolPct: number | null;
  maxDrawdownPct: number;
  returnVolRatio: number | null;
}

export interface CorrelationMatrixResult {
  symbols: string[];
  stockIds: string[];
  matrix: Array<Array<number | null>>;
  avgPairwiseCorr: number | null;
}

export interface RebalanceRow {
  row: HoldingAnalyticsRow;
  targetWeightPct: number;
  targetValueBase: number;
  deltaValueBase: number;
  deltaShares: number;
  action: 'buy' | 'sell' | 'hold';
}

const SLICE_PALETTE = [
  '#0071e3',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#6366f1',
  '#f97316',
  '#14b8a6',
  '#64748b',
];

function getFxFactor(
  fromCurrency: string,
  baseCurrency: PortfolioCurrency,
  fxRates: Record<string, number>
): number {
  const fromRate = fxRates[fromCurrency] || 1;
  const toRate = fxRates[baseCurrency] || 1;
  return toRate / fromRate;
}

function resolveStockMeta(
  stockId: string,
  position: StockPosition,
  stocksMap: Map<string, StockIdentifier>,
  quote?: StockQuote
): StockIdentifier {
  if (quote) return quote;
  const known = stocksMap.get(stockId);
  if (known) return known;
  if (position.stockSnapshot) return position.stockSnapshot;
  const colonIdx = stockId.indexOf(':');
  const hintMarket = colonIdx > 0 ? (stockId.slice(0, colonIdx) as MarketCode) : undefined;
  const rawSym = colonIdx > 0 ? stockId.slice(colonIdx + 1) : stockId;
  return normalizeBrokerSymbol(rawSym, hintMarket);
}

export function normalizeAccountName(accountName?: string): string {
  return accountName?.trim() || 'Manual';
}

export function makePositionKey(stockId: string, accountName?: string): string {
  const norm = normalizeAccountName(accountName);
  if (norm.toLowerCase() === 'manual') return stockId;
  return `${norm}::${stockId}`;
}

export function aggregateStockPosition(
  positions: Record<string, StockPosition>,
  stockId: string
): StockPosition | undefined {
  const matches = Object.values(positions).filter(
    (p) =>
      p &&
      p.stockId === stockId &&
      Number.isFinite(p.shares) &&
      p.shares > 0 &&
      Number.isFinite(p.avgCost) &&
      p.avgCost > 0
  );
  if (matches.length === 0) return undefined;
  if (matches.length === 1) return matches[0];

  let totalShares = 0;
  let totalCost = 0;
  let maxUpdatedAt = 0;
  const accounts: string[] = [];
  let snapshot: StockIdentifier | undefined;

  for (const p of matches) {
    totalShares += p.shares;
    totalCost += p.shares * p.avgCost;
    if (p.updatedAt > maxUpdatedAt) maxUpdatedAt = p.updatedAt;
    const acct = normalizeAccountName(p.accountName);
    if (!accounts.includes(acct)) accounts.push(acct);
    if (!snapshot && p.stockSnapshot) snapshot = p.stockSnapshot;
  }

  return {
    stockId,
    shares: Number(totalShares.toFixed(8)),
    avgCost: Number((totalCost / totalShares).toFixed(8)),
    updatedAt: maxUpdatedAt,
    accountName: accounts.join(', '),
    source: matches[0].source,
    stockSnapshot: snapshot,
  };
}

export function applyImportedPositions(
  prev: Record<string, StockPosition>,
  importedPositions: StockPosition[],
  mode: 'merge' | 'replace',
  replaceAccountName?: string
): Record<string, StockPosition> {
  if (mode === 'replace' && importedPositions.length === 0) {
    return prev;
  }

  const next: Record<string, StockPosition> = {};
  const targetReplaceNorm = replaceAccountName
    ? normalizeAccountName(replaceAccountName).toLowerCase()
    : null;

  for (const [k, v] of Object.entries(prev)) {
    if (
      mode === 'replace' &&
      targetReplaceNorm &&
      normalizeAccountName(v.accountName).toLowerCase() === targetReplaceNorm
    ) {
      continue;
    }
    next[k] = v;
  }

  for (const pos of importedPositions) {
    const acct = normalizeAccountName(pos.accountName);
    const key = makePositionKey(pos.stockId, acct);

    // Migrate legacy single-key entry matching the same stock & account if present
    let cur = next[key];
    if (!cur && key !== pos.stockId && next[pos.stockId]) {
      if (normalizeAccountName(next[pos.stockId].accountName).toLowerCase() === acct.toLowerCase()) {
        cur = next[pos.stockId];
        delete next[pos.stockId];
      }
    }

    if (cur && mode === 'merge') {
      const totalShares = Number((cur.shares + pos.shares).toFixed(8));
      next[key] = {
        ...pos,
        accountName: acct,
        shares: totalShares,
        avgCost: Number(
          ((cur.shares * cur.avgCost + pos.shares * pos.avgCost) / totalShares).toFixed(8)
        ),
        updatedAt: Date.now(),
      };
    } else {
      next[key] = {
        ...pos,
        accountName: acct,
      };
    }
  }

  return next;
}

/**
 * Computes institutional portfolio KPIs, HHI concentration, and allocations in baseCurrency.
 */
export function computePortfolioSummary(
  positions: Record<string, StockPosition>,
  stocksMap: Map<string, StockIdentifier>,
  quotes: Record<string, StockQuote>,
  fxRates: Record<string, number>,
  baseCurrency: PortfolioCurrency,
  accountFilter = 'all'
): PortfolioSummary {
  const allValidEntries = Object.entries(positions).filter(
    ([, p]) =>
      p && Number.isFinite(p.shares) && p.shares > 0 && Number.isFinite(p.avgCost) && p.avgCost > 0
  );

  const accountsSet = new Set<string>();
  for (const [, p] of allValidEntries) {
    accountsSet.add(normalizeAccountName(p.accountName));
  }

  const filtered =
    accountFilter === 'all'
      ? allValidEntries
      : allValidEntries.filter(([, p]) => normalizeAccountName(p.accountName) === accountFilter);

  const preliminary: Omit<HoldingAnalyticsRow, 'weightPct'>[] = [];
  let totalValueBase = 0;
  let totalCostBase = 0;
  let todayPnlBase = 0;

  for (const [rowKey, pos] of filtered) {
    const q = quotes[pos.stockId];
    const stock = resolveStockMeta(pos.stockId, pos, stocksMap, q);
    const currency = q?.currency || stock.currency || 'USD';
    const fxFactor = getFxFactor(currency, baseCurrency, fxRates);

    const price = q && Number.isFinite(q.price) && q.price > 0 ? q.price : pos.avgCost;
    const prevClose = q && Number.isFinite(q.prevClose) && q.prevClose > 0 ? q.prevClose : price;
    const marketValueBase = pos.shares * price * fxFactor;
    const costValueBase = pos.shares * pos.avgCost * fxFactor;
    const totalPnlBase = marketValueBase - costValueBase;
    const totalPnlPct = costValueBase > 0 ? (totalPnlBase / costValueBase) * 100 : 0;
    const todayDeltaBase = q ? pos.shares * q.change * fxFactor : 0;

    totalValueBase += marketValueBase;
    totalCostBase += costValueBase;
    todayPnlBase += todayDeltaBase;

    preliminary.push({
      rowKey,
      stock,
      position: pos,
      accountName: normalizeAccountName(pos.accountName),
      price,
      prevClose,
      currency,
      fxFactor,
      marketValueBase,
      costValueBase,
      totalPnlBase,
      totalPnlPct,
      todayPnlBase: todayDeltaBase,
    });
  }

  preliminary.sort((a, b) => b.marketValueBase - a.marketValueBase);

  const rows: HoldingAnalyticsRow[] = preliminary.map((item) => ({
    ...item,
    weightPct: totalValueBase > 0 ? (item.marketValueBase / totalValueBase) * 100 : 0,
  }));

  const stockAggMap = new Map<
    string,
    { stock: StockIdentifier; valueBase: number; weightPct: number }
  >();
  for (const r of rows) {
    const existing = stockAggMap.get(r.stock.id);
    if (existing) {
      existing.valueBase += r.marketValueBase;
      existing.weightPct += r.weightPct;
    } else {
      stockAggMap.set(r.stock.id, {
        stock: r.stock,
        valueBase: r.marketValueBase,
        weightPct: r.weightPct,
      });
    }
  }
  const aggregatedStocks = [...stockAggMap.values()].sort((a, b) => b.valueBase - a.valueBase);

  // Herfindahl-Hirschman Index (0..10000) & Top-3 Concentration (aggregated per ticker)
  let hhiIndex = 0;
  let top3WeightPct = 0;
  aggregatedStocks.forEach((item, idx) => {
    hhiIndex += item.weightPct * item.weightPct;
    if (idx < 3) top3WeightPct += item.weightPct;
  });
  hhiIndex = Math.round(hhiIndex);
  const concentrationRating =
    hhiIndex >= 3200 ? 'high' : hhiIndex >= 1800 ? 'moderate' : 'low';

  const byHolding: AllocationSlice[] = aggregatedStocks.slice(0, 9).map((item, i) => ({
    key: item.stock.id,
    label: item.stock.symbol,
    valueBase: item.valueBase,
    weightPct: item.weightPct,
    color: SLICE_PALETTE[i % SLICE_PALETTE.length],
    stock: item.stock,
  }));
  if (aggregatedStocks.length > 9) {
    const restVal = aggregatedStocks.slice(9).reduce((acc, item) => acc + item.valueBase, 0);
    const restPct = aggregatedStocks.slice(9).reduce((acc, item) => acc + item.weightPct, 0);
    byHolding.push({
      key: 'others',
      label: 'Others',
      valueBase: restVal,
      weightPct: restPct,
      color: '#94a3b8',
    });
  }

  const marketAgg = new Map<string, number>();
  const currencyAgg = new Map<string, number>();
  for (const r of rows) {
    const mktKey = isCryptoAsset(r.stock)
      ? 'CRYPTO'
      : r.stock.assetType === 'COMMODITY' || r.stock.exchange === 'COMMODITY'
      ? 'COMMODITY'
      : r.stock.market;
    marketAgg.set(mktKey, (marketAgg.get(mktKey) || 0) + r.marketValueBase);
    const ccyLabel = r.currency === 'GBp' ? 'GBP' : r.currency;
    currencyAgg.set(ccyLabel, (currencyAgg.get(ccyLabel) || 0) + r.marketValueBase);
  }

  const toSlices = (m: Map<string, number>): AllocationSlice[] =>
    [...m.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([key, val], idx) => ({
        key,
        label: key,
        valueBase: val,
        weightPct: totalValueBase > 0 ? (val / totalValueBase) * 100 : 0,
        color: SLICE_PALETTE[idx % SLICE_PALETTE.length],
      }));

  const totalPnlBase = totalValueBase - totalCostBase;
  const totalPnlPct = totalCostBase > 0 ? (totalPnlBase / totalCostBase) * 100 : 0;

  return {
    rows,
    accounts: [...accountsSet].sort(),
    totalValueBase,
    totalCostBase,
    totalPnlBase,
    totalPnlPct,
    todayPnlBase,
    hhiIndex,
    concentrationRating,
    top3WeightPct,
    byHolding,
    byMarket: toSlices(marketAgg),
    byCurrency: toSlices(currencyAgg),
  };
}

function toUtcDateKey(tsSec: number): string {
  const d = new Date(tsSec * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function buildDailyCloseMap(candles: CandlePoint[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const c of candles) {
    if (Number.isFinite(c.close) && c.close > 0) {
      map.set(toUtcDateKey(c.time), c.close);
    }
  }
  return map;
}

/**
 * Aligns daily global exchange candles by UTC calendar date (forward-filling cross-market holidays)
 * to compute portfolio cumulative % return vs benchmark, Alpha, Volatility, and Max Drawdown.
 */
export function computeEquityCurveAndRisk(
  rows: HoldingAnalyticsRow[],
  candlesByStockId: Record<string, CandlePoint[]>,
  benchmarkCandles: CandlePoint[],
  fxRates: Record<string, number>,
  baseCurrency: PortfolioCurrency
): EquityCurveResult {
  const activeHoldings = rows.filter((r) => (candlesByStockId[r.stock.id]?.length || 0) >= 2);
  if (activeHoldings.length === 0) {
    return {
      portfolioSeries: [],
      benchmarkSeries: [],
      portfolioReturnPct: null,
      benchmarkReturnPct: null,
      alphaPct: null,
      annualizedVolPct: null,
      maxDrawdownPct: 0,
      returnVolRatio: null,
    };
  }

  const holdingMaps = activeHoldings.map((h) => ({
    holding: h,
    fxFactor: getFxFactor(h.currency, baseCurrency, fxRates),
    daily: buildDailyCloseMap(candlesByStockId[h.stock.id]),
  }));

  const benchMap = buildDailyCloseMap(benchmarkCandles);
  const dateSet = new Set<string>();
  const benchTimeByDate = new Map<string, number>();

  if (benchmarkCandles.length >= 2) {
    for (const c of benchmarkCandles) {
      const k = toUtcDateKey(c.time);
      dateSet.add(k);
      benchTimeByDate.set(k, c.time);
    }
  } else {
    for (const h of holdingMaps) {
      for (const c of candlesByStockId[h.holding.stock.id]) {
        const k = toUtcDateKey(c.time);
        dateSet.add(k);
        if (!benchTimeByDate.has(k)) benchTimeByDate.set(k, c.time);
      }
    }
  }

  const sortedDates = [...dateSet].sort();
  if (sortedDates.length < 2) {
    return {
      portfolioSeries: [],
      benchmarkSeries: [],
      portfolioReturnPct: null,
      benchmarkReturnPct: null,
      alphaPct: null,
      annualizedVolPct: null,
      maxDrawdownPct: 0,
      returnVolRatio: null,
    };
  }

  // Forward-fill last known price per holding across global market holidays;
  // backfill initial value from first available bar so start-of-period comparisons remain clean.
  const firstKnownPrice = holdingMaps.map((hm) => {
    const src = candlesByStockId[hm.holding.stock.id];
    return src[0]?.close || hm.holding.price;
  });
  const lastPrice = [...firstKnownPrice];
  let lastBench = benchmarkCandles[0]?.close || 0;

  const equityValues: Array<{ time: number; portVal: number; benchVal: number }> = [];

  for (const dateKey of sortedDates) {
    let totalPortVal = 0;
    holdingMaps.forEach((hm, idx) => {
      const px = hm.daily.get(dateKey);
      if (px !== undefined && px > 0) lastPrice[idx] = px;
      totalPortVal += hm.holding.position.shares * lastPrice[idx] * hm.fxFactor;
    });

    const bpx = benchMap.get(dateKey);
    if (bpx !== undefined && bpx > 0) lastBench = bpx;

    const timeSec =
      benchTimeByDate.get(dateKey) ?? Math.floor(Date.parse(`${dateKey}T00:00:00Z`) / 1000);
    if (totalPortVal > 0) {
      equityValues.push({ time: timeSec, portVal: totalPortVal, benchVal: lastBench });
    }
  }

  if (equityValues.length < 2) {
    return {
      portfolioSeries: [],
      benchmarkSeries: [],
      portfolioReturnPct: null,
      benchmarkReturnPct: null,
      alphaPct: null,
      annualizedVolPct: null,
      maxDrawdownPct: 0,
      returnVolRatio: null,
    };
  }

  const startPort = equityValues[0].portVal;
  const startBench = equityValues[0].benchVal;

  const portfolioSeries: EquityCurvePoint[] = [];
  const benchmarkSeries: EquityCurvePoint[] = [];
  const dailyReturns: number[] = [];

  let peak = equityValues[0].portVal;
  let maxDd = 0;

  for (let i = 0; i < equityValues.length; i++) {
    const pt = equityValues[i];
    const portPct = ((pt.portVal - startPort) / startPort) * 100;
    portfolioSeries.push({ time: pt.time, value: Number(portPct.toFixed(2)) });

    if (startBench > 0 && pt.benchVal > 0) {
      const bPct = ((pt.benchVal - startBench) / startBench) * 100;
      benchmarkSeries.push({ time: pt.time, value: Number(bPct.toFixed(2)) });
    }

    if (pt.portVal > peak) peak = pt.portVal;
    const dd = peak > 0 ? ((peak - pt.portVal) / peak) * 100 : 0;
    if (dd > maxDd) maxDd = dd;

    if (i > 0 && equityValues[i - 1].portVal > 0) {
      dailyReturns.push((pt.portVal - equityValues[i - 1].portVal) / equityValues[i - 1].portVal);
    }
  }

  const isAllCrypto = activeHoldings.length > 0 && activeHoldings.every((h) => isCryptoAsset(h.stock));
  const annualDays = isAllCrypto ? 365 : 252;

  let annualizedVolPct: number | null = null;
  let returnVolRatio: number | null = null;
  if (dailyReturns.length >= 10) {
    const mean = dailyReturns.reduce((a, b) => a + b, 0) / dailyReturns.length;
    const variance =
      dailyReturns.reduce((acc, r) => acc + (r - mean) * (r - mean), 0) /
      (dailyReturns.length - 1);
    const annVol = Math.sqrt(variance) * Math.sqrt(annualDays);
    annualizedVolPct = Number((annVol * 100).toFixed(2));
    if (annVol > 0) {
      returnVolRatio = Number(((mean * annualDays) / annVol).toFixed(2));
    }
  }

  const portfolioReturnPct = portfolioSeries[portfolioSeries.length - 1]?.value ?? null;
  const benchmarkReturnPct =
    benchmarkSeries.length > 0 ? benchmarkSeries[benchmarkSeries.length - 1].value : null;
  const alphaPct =
    portfolioReturnPct !== null && benchmarkReturnPct !== null
      ? Number((portfolioReturnPct - benchmarkReturnPct).toFixed(2))
      : null;

  return {
    portfolioSeries,
    benchmarkSeries,
    portfolioReturnPct,
    benchmarkReturnPct,
    alphaPct,
    annualizedVolPct,
    maxDrawdownPct: Number(maxDd.toFixed(2)),
    returnVolRatio,
  };
}

/**
 * Pairwise Pearson correlation matrix over overlapping daily returns for top holdings.
 */
export function computeCorrelationMatrix(
  rows: HoldingAnalyticsRow[],
  candlesByStockId: Record<string, CandlePoint[]>,
  maxAssets = 8
): CorrelationMatrixResult {
  const seenStockIds = new Set<string>();
  const topRows: HoldingAnalyticsRow[] = [];
  for (const r of rows) {
    if (seenStockIds.has(r.stock.id)) continue;
    if ((candlesByStockId[r.stock.id]?.length || 0) < 12) continue;
    seenStockIds.add(r.stock.id);
    topRows.push(r);
    if (topRows.length >= maxAssets) break;
  }

  const returnMaps = topRows.map((r) => {
    const src = candlesByStockId[r.stock.id] || [];
    const m = new Map<string, number>();
    for (let i = 1; i < src.length; i++) {
      if (src[i - 1].close > 0 && src[i].close > 0) {
        m.set(toUtcDateKey(src[i].time), (src[i].close - src[i - 1].close) / src[i - 1].close);
      }
    }
    return m;
  });

  const n = topRows.length;
  const matrix: Array<Array<number | null>> = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => null)
  );

  let corrSum = 0;
  let corrPairs = 0;

  for (let i = 0; i < n; i++) {
    matrix[i][i] = 1;
    for (let j = i + 1; j < n; j++) {
      const mapA = returnMaps[i];
      const mapB = returnMaps[j];
      const xs: number[] = [];
      const ys: number[] = [];
      for (const [k, vx] of mapA.entries()) {
        const vy = mapB.get(k);
        if (vy !== undefined) {
          xs.push(vx);
          ys.push(vy);
        }
      }
      if (xs.length < 10) {
        matrix[i][j] = null;
        matrix[j][i] = null;
        continue;
      }
      const len = xs.length;
      const mx = xs.reduce((a, b) => a + b, 0) / len;
      const my = ys.reduce((a, b) => a + b, 0) / len;
      let num = 0;
      let dx2 = 0;
      let dy2 = 0;
      for (let k = 0; k < len; k++) {
        const dx = xs[k] - mx;
        const dy = ys[k] - my;
        num += dx * dy;
        dx2 += dx * dx;
        dy2 += dy * dy;
      }
      const denom = Math.sqrt(dx2 * dy2);
      const r = denom > 0 ? Number(Math.max(-1, Math.min(1, num / denom)).toFixed(2)) : 0;
      matrix[i][j] = r;
      matrix[j][i] = r;
      corrSum += r;
      corrPairs++;
    }
  }

  return {
    symbols: topRows.map((r) => r.stock.symbol),
    stockIds: topRows.map((r) => r.stock.id),
    matrix,
    avgPairwiseCorr: corrPairs > 0 ? Number((corrSum / corrPairs).toFixed(2)) : null,
  };
}

/**
 * Computes target rebalance deltas & Buy/Sell share orders per holding.
 */
export function computeRebalancePlan(
  rows: HoldingAnalyticsRow[],
  targetWeightsPct: Record<string, number>
): RebalanceRow[] {
  const totalValue = rows.reduce((acc, r) => acc + r.marketValueBase, 0);
  if (totalValue <= 0) return [];

  return rows.map((row) => {
    const targetPct = Math.max(
      0,
      targetWeightsPct[row.rowKey] ?? targetWeightsPct[row.stock.id] ?? row.weightPct
    );
    const targetValueBase = (totalValue * targetPct) / 100;
    const deltaValueBase = targetValueBase - row.marketValueBase;
    const sharePriceBase = row.price * row.fxFactor;
    const rawDeltaShares = sharePriceBase > 0 ? deltaValueBase / sharePriceBase : 0;
    const isCrypto = isCryptoAsset(row.stock);
    let deltaShares: number;
    if (isCrypto) {
      const absDelta = Math.abs(rawDeltaShares);
      const dec = absDelta < 0.01 ? 6 : absDelta < 1 ? 4 : absDelta < 100 ? 3 : 2;
      deltaShares = Number(rawDeltaShares.toFixed(dec));
    } else {
      deltaShares = Math.round(rawDeltaShares);
    }
    const driftRatio = Math.abs(deltaValueBase) / totalValue;
    const action: 'buy' | 'sell' | 'hold' =
      driftRatio <= 0.005 || deltaShares === 0
        ? 'hold'
        : deltaValueBase > 0
        ? 'buy'
        : 'sell';

    return {
      row,
      targetWeightPct: targetPct,
      targetValueBase,
      deltaValueBase,
      deltaShares,
      action,
    };
  });
}

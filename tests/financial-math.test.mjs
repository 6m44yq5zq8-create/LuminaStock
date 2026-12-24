import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const UTIL_DIR = path.join(
  process.env.LUMINASTOCK_TEST_BUILD || path.resolve('.tmp-test-build'),
  'utils'
);

const indicators = require(path.join(UTIL_DIR, 'indicators.cjs'));
const quant = require(path.join(UTIL_DIR, 'quant.cjs'));
const portfolio = require(path.join(UTIL_DIR, 'portfolioAnalytics.cjs'));
const statementParser = require(path.join(UTIL_DIR, 'statementParser.cjs'));
const customScript = require(path.join(UTIL_DIR, 'customScript.cjs'));
const alertUtils = require(path.join(UTIL_DIR, 'alertUtils.cjs'));
const format = require(path.join(UTIL_DIR, 'format.cjs'));
const portfolioReport = require(path.join(UTIL_DIR, 'portfolioReport.cjs'));
const marketHours = require(path.join(UTIL_DIR, 'marketHours.cjs'));
const cryptoUtils = require(path.join(UTIL_DIR, 'cryptoUtils.cjs'));
const timeframeUtils = require(path.join(UTIL_DIR, 'timeframeUtils.cjs'));
const drawingUtils = require(path.join(UTIL_DIR, 'drawingUtils.cjs'));

function makeCandles(closes, opts = {}) {
  const start = opts.startSec ?? 1700000000;
  const vol = opts.volume ?? 10000;
  return closes.map((close, idx) => ({
    time: start + idx * 86400,
    open: idx > 0 ? closes[idx - 1] : close,
    high: close * (opts.spread ?? 1.01),
    low: close * (2 - (opts.spread ?? 1.01)),
    close,
    volume: typeof vol === 'function' ? vol(idx) : vol,
  }));
}

test('indicators: computeRSI handles flat zero-change series gracefully as neutral 50', () => {
  const flatCandles = makeCandles(Array.from({ length: 30 }, () => 100), { spread: 1 });
  const rsi = indicators.computeRSI(flatCandles, 14);
  assert.ok(rsi.length > 0);
  for (const pt of rsi) {
    assert.equal(pt.value, 50);
    assert.ok(Number.isFinite(pt.value));
  }
});

test('indicators: SMA, EMA, and Bollinger Bands respect mathematical invariants', () => {
  const rising = makeCandles([10, 20, 30, 40, 50, 60, 70, 80]);
  const sma3 = indicators.computeSMA(rising, 3);
  assert.equal(sma3[0].value, 20);
  assert.equal(sma3[sma3.length - 1].value, 70);

  const ema3 = indicators.computeEMA(rising, 3);
  assert.equal(ema3[0].value, 22.5);
  assert.ok(ema3[ema3.length - 1].value > 65);

  const boll = indicators.computeBollingerBands(rising, 5, 2);
  for (const b of boll) {
    assert.ok(b.upper >= b.middle && b.middle >= b.lower);
  }
});

test('quant: computeQuantReport guards zero-volume / flat prices without NaN', () => {
  assert.equal(quant.computeQuantReport(makeCandles([10, 11, 12]), false), null);

  const zeroVolFlat = makeCandles(Array.from({ length: 40 }, () => 50), {
    volume: 0,
    spread: 1,
  });
  const report = quant.computeQuantReport(zeroVolFlat, false);
  assert.ok(report !== null);
  assert.ok(Number.isFinite(report.score));
  assert.ok(report.score >= -100 && report.score <= 100);
  assert.equal(report.annualizedVolPct, 0);
  assert.equal(report.maxDrawdownPct, 0);
});

test('portfolio: multi-currency valuation, HHI, and sparse cross-timezone carry-forward', () => {
  const aapl = {
    id: 'US:AAPL',
    symbol: 'AAPL',
    yahooSymbol: 'AAPL',
    name: 'Apple',
    market: 'US',
    exchange: 'NASDAQ',
    currency: 'USD',
  };
  const maotai = {
    id: 'SH:600519',
    symbol: '600519',
    yahooSymbol: '600519.SS',
    name: 'Kweichow Moutai',
    market: 'SH',
    exchange: 'SSE',
    currency: 'CNY',
  };

  const stocksMap = new Map([
    [aapl.id, aapl],
    [maotai.id, maotai],
  ]);

  const positions = {
    [aapl.id]: { stockId: aapl.id, shares: 10, avgCost: 180, updatedAt: 1 },
    [maotai.id]: { stockId: maotai.id, shares: 1, avgCost: 1400, updatedAt: 1 },
  };
  const quotes = {
    [aapl.id]: { ...aapl, price: 200, prevClose: 195, open: 196, high: 202, low: 195, change: 5, changePercent: 2.56, volume: 100, timestamp: 1, provider: 'yahoo' },
    [maotai.id]: { ...maotai, price: 1440, prevClose: 1440, open: 1440, high: 1450, low: 1430, change: 0, changePercent: 0, volume: 100, timestamp: 1, provider: 'eastmoney' },
  };
  const fxRates = { USD: 1, CNY: 7.2 };

  // AAPL value = $2000, Maotai value = 1440 CNY / 7.2 = $200 -> Total = $2200
  const summary = portfolio.computePortfolioSummary(positions, stocksMap, quotes, fxRates, 'USD');
  assert.ok(Math.abs(summary.totalValueBase - 2200) < 1e-6);
  // HHI = ((2000/2200)^2 + (200/2200)^2) * 10000 = 8347.1
  assert.ok(summary.hhiIndex > 8300 && summary.hhiIndex < 8400);
  assert.equal(summary.concentrationRating, 'high');

  // Sparse cross-TZ holiday test: Day 2 missing on US, Day 3 missing on CN
  const t1 = 1700000000;
  const t2 = t1 + 86400;
  const t3 = t2 + 86400;
  const candlesByStock = {
    [aapl.id]: [
      { time: t1, open: 100, high: 100, low: 100, close: 100, volume: 10 },
      { time: t3, open: 110, high: 110, low: 110, close: 110, volume: 10 },
    ],
    [maotai.id]: [
      { time: t1, open: 720, high: 720, low: 720, close: 720, volume: 10 },
      { time: t2, open: 720, high: 720, low: 720, close: 720, volume: 10 },
    ],
  };

  const curve = portfolio.computeEquityCurveAndRisk(
    summary.rows,
    candlesByStock,
    [],
    fxRates,
    'USD'
  );
  assert.equal(curve.portfolioSeries.length, 3);
  for (const pt of curve.portfolioSeries) {
    assert.ok(Number.isFinite(pt.value));
    assert.ok(pt.value > -5);
  }
});

test('statementParser: handles UTF-8 BOM, quoted commas, Chinese CSV & HTML brokerage exports', () => {
  const csv = [
    '\uFEFF证券代码,证券名称,持仓数量,成本价,账户',
    '600519.SH,贵州茅台,200,"1,500.50",招商证券',
    'AAPL,Apple Inc.,10,185.25,IBKR',
  ].join('\n');

  const parsedCsv = statementParser.parseBrokerStatement(csv);
  assert.equal(parsedCsv.rows.length, 2);
  assert.equal(parsedCsv.rows[0].shares, 200);
  assert.equal(parsedCsv.rows[0].avgCost, 1500.5);
  assert.equal(parsedCsv.rows[0].accountName, '招商证券');
  assert.equal(parsedCsv.rows[1].stock.symbol, 'AAPL');

  const html = `
    <html><body><table>
      <tr><th>Ticker</th><th>Shares</th><th>Avg Cost</th></tr>
      <tr><td>MSFT</td><td>15</td><td>410.00</td></tr>
    </table></body></html>
  `;
  const parsedHtml = statementParser.parseBrokerStatement(html, 'TestAcct');
  assert.equal(parsedHtml.rows.length, 1);
  assert.equal(parsedHtml.rows[0].stock.symbol, 'MSFT');
  assert.equal(parsedHtml.rows[0].shares, 15);
  assert.equal(parsedHtml.rows[0].accountName, 'TestAcct');
});

test('customScript: AST formula evaluation, unsafe token rejection & zero-lookahead backtest', () => {
  const prices = [
    100, 99, 98, 97, 96, 95, 94, 93, 92, 91, 90, 91, 93, 96, 100, 105, 110, 116, 122, 128,
    134, 130, 125, 120, 114,
  ];
  const candles = makeCandles(prices);

  const evalRes = customScript.evaluateFormulaSeries('EMA(CLOSE, 5) - SMA(CLOSE, 10)', candles);
  assert.equal(evalRes.ok, true);
  assert.ok(evalRes.points.length > 0);

  // Reject unsafe/unknown code cleanly without eval
  assert.equal(customScript.evaluateFormulaSeries('process.exit(1)', candles).ok, false);
  assert.equal(customScript.evaluateFormulaSeries('eval("1+1")', candles).ok, false);
  assert.equal(customScript.evaluateFormulaSeries('SMA(CLOSE)', candles).ok, false);

  const bt = customScript.runStrategyBacktest({
    candles,
    entryFormula: 'CROSS(MA(CLOSE, 5), MA(CLOSE, 15))',
    exitFormula: 'CROSS(MA(CLOSE, 15), MA(CLOSE, 5))',
    commissionBps: 5,
  });
  assert.equal(bt.ok, true);
  assert.ok(bt.equityCurve.length > 0 && bt.equityCurve.length <= candles.length);
  assert.ok(Number.isFinite(bt.totalReturnPct));
  assert.ok(Number.isFinite(bt.buyHoldReturnPct));
  assert.ok(bt.trades.length >= 1);
  // Zero-lookahead: first entry fill cannot occur at signal bar 0
  assert.ok(bt.trades[0].entryTime > candles[0].time);
});

test('customScript: ATR(period) computes Wilder True Range & RMA accurately', () => {
  // 15 daily bars with constant 4-point True Range (high - low = 4, closes equal previous close)
  const atrCandles = Array.from({ length: 16 }, (_, idx) => ({
    time: 1700000000 + idx * 86400,
    open: 100,
    high: 102,
    low: 98,
    close: 100,
    volume: 1000,
  }));

  const atr14 = customScript.evaluateFormulaSeries('ATR(14)', atrCandles);
  assert.equal(atr14.ok, true);
  assert.equal(atr14.points.length, 3); // indices 13, 14, 15
  assert.ok(Math.abs(atr14.points[0].value - 4) < 1e-9);
  assert.ok(Math.abs(atr14.points[atr14.points.length - 1].value - 4) < 1e-9);

  // Gap jump on bar 15: prevClose=100 -> low=105, high=110 => TR = max(5, 10, 5) = 10
  atrCandles.push({
    time: 1700000000 + 16 * 86400,
    open: 106,
    high: 110,
    low: 105,
    close: 108,
    volume: 1000,
  });
  const atr14Gap = customScript.evaluateFormulaSeries('ATR(14)', atrCandles);
  assert.equal(atr14Gap.ok, true);
  const expectedGap = (4 * 13 + 10) / 14;
  assert.equal(
    atr14Gap.points[atr14Gap.points.length - 1].value,
    Number(expectedGap.toFixed(4))
  );
  const rawAtr14 = customScript.evaluateFormulaRaw('ATR(14)', atrCandles);
  assert.ok(Math.abs(rawAtr14[rawAtr14.length - 1] - expectedGap) < 1e-9);

  // Period 1 ATR equals bar-by-bar True Range
  const atr1 = customScript.evaluateFormulaSeries('ATR(1)', atrCandles);
  assert.equal(atr1.ok, true);
  assert.equal(atr1.points.length, atrCandles.length);
  assert.ok(Math.abs(atr1.points[atr1.points.length - 1].value - 10) < 1e-9);
});

test('quant: estimatePeriodsPerYear infers dynamic annualization from bar intervals', () => {
  const makeSeries = (stepSec, count = 20) =>
    Array.from({ length: count }, (_, idx) => ({
      time: 1700000000 + idx * stepSec,
      open: 100,
      high: 101,
      low: 99,
      close: 100 + idx * 0.1,
      volume: 100,
    }));

  assert.equal(quant.estimatePeriodsPerYear(makeSeries(86400), false), 252);
  assert.equal(quant.estimatePeriodsPerYear(makeSeries(7 * 86400), false), 52);
  assert.equal(quant.estimatePeriodsPerYear(makeSeries(30 * 86400), false), 12);
  assert.equal(quant.estimatePeriodsPerYear(makeSeries(3600), true), Math.round(252 * 6.5));
  assert.equal(quant.estimatePeriodsPerYear(makeSeries(300), true), 252 * 78);
});

test('portfolio: multi-account positions, HHI aggregation, correlation dedup, and empty-replace guard', () => {
  const aapl = {
    id: 'US:AAPL',
    symbol: 'AAPL',
    yahooSymbol: 'AAPL',
    name: 'Apple',
    market: 'US',
    exchange: 'NASDAQ',
    currency: 'USD',
  };
  const msft = {
    id: 'US:MSFT',
    symbol: 'MSFT',
    yahooSymbol: 'MSFT',
    name: 'Microsoft',
    market: 'US',
    exchange: 'NASDAQ',
    currency: 'USD',
  };

  assert.equal(portfolio.makePositionKey(aapl.id, 'Manual'), aapl.id);
  assert.equal(portfolio.makePositionKey(aapl.id, 'IBKR'), `IBKR::${aapl.id}`);

  // Empty replace sync must preserve existing holdings
  const initial = {
    [aapl.id]: {
      stockId: aapl.id,
      shares: 10,
      avgCost: 150,
      updatedAt: 1,
      accountName: 'Manual',
      stockSnapshot: aapl,
    },
  };
  const preserved = portfolio.applyImportedPositions(initial, [], 'replace', 'Manual');
  assert.deepEqual(preserved, initial);

  // Merging IBKR lot for AAPL keeps Manual lot intact & supports separate accounts
  const afterIbkr = portfolio.applyImportedPositions(
    initial,
    [
      {
        stockId: aapl.id,
        shares: 20,
        avgCost: 180,
        updatedAt: 2,
        accountName: 'IBKR',
        stockSnapshot: aapl,
      },
      {
        stockId: msft.id,
        shares: 10,
        avgCost: 300,
        updatedAt: 2,
        accountName: 'IBKR',
        stockSnapshot: msft,
      },
    ],
    'replace',
    'IBKR'
  );
  assert.ok(afterIbkr[aapl.id]);
  assert.ok(afterIbkr[`IBKR::${aapl.id}`]);
  assert.ok(afterIbkr[`IBKR::${msft.id}`]);

  const aggAapl = portfolio.aggregateStockPosition(afterIbkr, aapl.id);
  assert.equal(aggAapl.shares, 30);
  assert.equal(aggAapl.avgCost, 170);

  const stocksMap = new Map([
    [aapl.id, aapl],
    [msft.id, msft],
  ]);
  const quotes = {
    [aapl.id]: { ...aapl, price: 100, prevClose: 100, open: 100, high: 101, low: 99, change: 0, changePercent: 0, volume: 100, timestamp: 1, provider: 'yahoo' },
    [msft.id]: { ...msft, price: 300, prevClose: 300, open: 300, high: 301, low: 299, change: 0, changePercent: 0, volume: 100, timestamp: 1, provider: 'yahoo' },
  };
  // AAPL across Manual+IBKR = 30 * 100 = $3000 (50%); MSFT = 10 * 300 = $3000 (50%) -> HHI = 5000
  const summary = portfolio.computePortfolioSummary(afterIbkr, stocksMap, quotes, { USD: 1 }, 'USD');
  assert.equal(summary.rows.length, 3);
  assert.equal(summary.hhiIndex, 5000);
  assert.equal(summary.byHolding.length, 2);

  // Correlation matrix must deduplicate multi-account rows of the same stock
  const sampleCandles = makeCandles(
    Array.from({ length: 16 }, (_, i) => 100 + i + (i % 3))
  );
  const corr = portfolio.computeCorrelationMatrix(summary.rows, {
    [aapl.id]: sampleCandles,
    [msft.id]: makeCandles(Array.from({ length: 16 }, (_, i) => 200 + i * 2)),
  });
  assert.deepEqual(corr.stockIds, [msft.id, aapl.id]);
  assert.equal(corr.matrix.length, 2);
});

test('statementParser: derives shares from Market Value + Avg Cost and separates multi-account rows', () => {
  const csv = [
    'Ticker,Market Value,Avg Cost,Account',
    'AAPL,3000,150,IBKR',
    'AAPL,2000,200,Schwab',
    'AAPL,1500,150,IBKR',
  ].join('\n');

  const parsed = statementParser.parseBrokerStatement(csv);
  assert.equal(parsed.rows.length, 2);
  assert.equal(parsed.rows[0].accountName, 'IBKR');
  assert.equal(parsed.rows[0].shares, 30);
  assert.equal(parsed.rows[1].accountName, 'Schwab');
  assert.equal(parsed.rows[1].shares, 10);
});

test('customScript v1.4: buyHoldCurve, avgHoldingDays, isOpen trade flag, validateFormulaSyntax & scanStockSignals', () => {
  const prices = [
    100, 99, 98, 97, 96, 95, 94, 93, 92, 91, 90, 91, 93, 96, 100, 105, 110, 116, 122, 128,
    134, 136, 138, 140,
  ];
  const candles = makeCandles(prices);

  const bt = customScript.runStrategyBacktest({
    candles,
    entryFormula: 'CROSS(MA(C, 3), MA(C, 8))',
    exitFormula: 'CROSS(MA(C, 8), MA(C, 3))',
  });
  assert.equal(bt.ok, true);
  assert.equal(bt.buyHoldCurve.length, bt.equityCurve.length);
  assert.equal(bt.buyHoldCurve[0].value, 0);
  assert.ok(bt.avgHoldingBars >= 1);
  assert.ok(bt.avgHoldingDays >= 1);
  // Upward ending trend leaves open MTM position tagged isOpen=true
  const lastTrade = bt.trades[bt.trades.length - 1];
  assert.equal(lastTrade.isOpen, true);

  // AST syntax validator
  assert.equal(customScript.validateFormulaSyntax('RSI(14) < 30 && C > SMA(C, 20)').ok, true);
  assert.equal(customScript.validateFormulaSyntax('').ok, false);
  assert.equal(customScript.validateFormulaSyntax('eval("x")').ok, false);

  // Watchlist signal scanner catches breakout on latest bar
  const breakoutBars = makeCandles([
    ...Array.from({ length: 22 }, (_, i) => 100 + (i % 2)),
    125,
  ]);
  const scan = customScript.scanStockSignals(
    breakoutBars,
    'C > REF(MAX(H, 10), 1)',
    'C < SMA(C, 10)',
    2
  );
  assert.equal(scan.signal, 'buy');
  assert.equal(scan.barsAgo, 0);
  assert.equal(scan.barCount, breakoutBars.length);
});

test('alertUtils v1.4: intraday % thresholds and daily silence auto-reset cycle', () => {
  const day1Morning = new Date(2026, 5, 10, 9, 45).getTime();
  const day1Afternoon = new Date(2026, 5, 10, 15, 0).getTime();
  const day2Morning = new Date(2026, 5, 11, 9, 31).getTime();

  const dailyPctAlert = {
    id: 'al_pct_1',
    stockId: 'US:NVDA',
    symbol: 'NVDA',
    name: 'NVIDIA',
    currency: 'USD',
    condition: 'changePctUp',
    targetPrice: 5,
    targetChangePct: 5,
    repeatMode: 'daily',
    enabled: true,
    triggered: false,
    createdAt: day1Morning - 3600_000,
  };

  assert.equal(alertUtils.isAlertArmed(dailyPctAlert, day1Morning), true);
  assert.equal(alertUtils.formatAlertConditionSummary(dailyPctAlert, (v) => `$${v.toFixed(2)}`), '≥ +5.00%');

  // Day 1 morning: +5.4% hits!
  const hit1 = alertUtils.evaluatePriceAlert(
    dailyPctAlert,
    { price: 130, changePercent: 5.4 },
    day1Morning
  );
  assert.equal(hit1.hit, true);
  assert.equal(hit1.updatedAlert.triggered, false);
  assert.equal(hit1.updatedAlert.lastTriggeredDate, alertUtils.getLocalDateKey(day1Morning));
  assert.equal(alertUtils.isAlertSilencedToday(hit1.updatedAlert, day1Afternoon), true);
  assert.equal(alertUtils.isAlertArmed(hit1.updatedAlert, day1Afternoon), false);

  // Day 1 afternoon: silenced, must NOT trigger again on same calendar date
  const hitSameDay = alertUtils.evaluatePriceAlert(
    hit1.updatedAlert,
    { price: 132, changePercent: 6.8 },
    day1Afternoon
  );
  assert.equal(hitSameDay.hit, false);

  // Day 2 morning: next local calendar date automatically re-arms the alert!
  assert.equal(alertUtils.isAlertSilencedToday(hit1.updatedAlert, day2Morning), false);
  assert.equal(alertUtils.isAlertArmed(hit1.updatedAlert, day2Morning), true);
  const hitDay2 = alertUtils.evaluatePriceAlert(
    hit1.updatedAlert,
    { price: 139, changePercent: 5.2 },
    day2Morning
  );
  assert.equal(hitDay2.hit, true);
  assert.equal(hitDay2.updatedAlert.lastTriggeredDate, alertUtils.getLocalDateKey(day2Morning));

  // Once-only downside % alert triggers permanently until re-armed
  const dropOnceAlert = {
    ...dailyPctAlert,
    id: 'al_pct_2',
    condition: 'changePctDown',
    repeatMode: 'once',
    lastTriggeredDate: undefined,
  };
  const dropMiss = alertUtils.evaluatePriceAlert(
    dropOnceAlert,
    { price: 100, changePercent: -2.5 },
    day1Morning
  );
  assert.equal(dropMiss.hit, false);
  const dropHit = alertUtils.evaluatePriceAlert(
    dropOnceAlert,
    { price: 95, changePercent: -5.5 },
    day1Morning
  );
  assert.equal(dropHit.hit, true);
  assert.equal(dropHit.updatedAlert.triggered, true);
  assert.equal(alertUtils.isAlertArmed(dropHit.updatedAlert, day2Morning), false);
});

test('format & portfolioReport v1.4: crypto micro decimals and Markdown/CSV privacy-aware export', () => {
  assert.equal(format.formatPrice(97500.4, 'USD'), '$97,500.40');
  assert.equal(format.formatPrice(0.2468, 'USD'), '$0.2468');
  assert.equal(format.formatPrice(0.00452, 'USD'), '$0.00452');
  assert.equal(format.formatPrice(0.000452, 'USD'), '$0.000452');
  assert.equal(format.formatPrice(15230, 'JPY'), '¥15,230');

  const btc = {
    id: 'GLOBAL:BTC-USD',
    symbol: 'BTC-USD',
    yahooSymbol: 'BTC-USD',
    name: 'Bitcoin (BTC/USD)',
    market: 'GLOBAL',
    exchange: 'CRYPTO',
    currency: 'USD',
    assetType: 'CRYPTO',
  };
  const posMap = {
    [btc.id]: {
      stockId: btc.id,
      shares: 1.5,
      avgCost: 60000,
      updatedAt: 1,
      accountName: 'Manual',
      stockSnapshot: btc,
    },
  };
  const stocksMap = new Map([[btc.id, btc]]);
  const quotes = {
    [btc.id]: {
      ...btc,
      price: 90000,
      prevClose: 88000,
      open: 88000,
      high: 91000,
      low: 87500,
      change: 2000,
      changePercent: 2.27,
      volume: 1000,
      timestamp: 1,
      provider: 'yahoo',
    },
  };
  const summary = portfolio.computePortfolioSummary(posMap, stocksMap, quotes, { USD: 1 }, 'USD');
  const eq = portfolio.computeEquityCurveAndRisk(summary.rows, {}, [], { USD: 1 }, 'USD');
  const corr = portfolio.computeCorrelationMatrix(summary.rows, {});

  const mdPublic = portfolioReport.buildPortfolioMarkdownReport({
    generatedAt: Date.UTC(2026, 11, 7),
    accountFilter: 'all',
    baseCurrency: 'USD',
    benchmarkLabel: 'S&P 500',
    curveRange: '3M',
    privacyMode: false,
    summary,
    equity: eq,
    correlations: corr,
    journal: [{ id: 'j1', stockId: btc.id, symbol: 'BTC-USD', action: 'buy', note: 'Core hold', createdAt: Date.UTC(2026, 11, 1) }],
    aiDiagnosis: 'Balanced exposure.',
  });
  assert.match(mdPublic, /# LuminaStock Portfolio Review \(2026-12-07\)/);
  assert.match(mdPublic, /\$135,000\.00/);
  assert.match(mdPublic, /Balanced exposure\./);

  const mdMasked = portfolioReport.buildPortfolioMarkdownReport({
    generatedAt: Date.UTC(2026, 11, 7),
    accountFilter: 'all',
    baseCurrency: 'USD',
    benchmarkLabel: 'S&P 500',
    curveRange: '3M',
    privacyMode: true,
    summary,
    equity: eq,
    correlations: corr,
    journal: [],
  });
  assert.equal(mdMasked.includes('$135,000.00'), false);
  assert.match(mdMasked, /••••/);

  const csvMasked = portfolioReport.buildPortfolioCsvReport({
    accountFilter: 'all',
    baseCurrency: 'USD',
    benchmarkLabel: 'S&P 500',
    curveRange: '3M',
    privacyMode: true,
    summary,
    equity: eq,
    correlations: corr,
    journal: [],
  });
  assert.match(csvMasked, /Symbol,Name,Market/);
  assert.match(csvMasked, /BTC-USD,Bitcoin \(BTC\/USD\),GLOBAL,Manual,USD,MASKED/);
});

test('cryptoUtils: pair parsing, ambiguous stock non-collisions, catalog search, and adaptive precision', () => {
  assert.deepEqual(cryptoUtils.parseCryptoPair('BTC-USD'), {
    base: 'BTC',
    quote: 'USD',
    canonicalSymbol: 'BTC-USD',
    currency: 'USD',
    isStableUsdQuote: true,
  });
  assert.equal(cryptoUtils.parseCryptoPair('btcusdt')?.canonicalSymbol, 'BTC-USD');
  assert.equal(cryptoUtils.parseCryptoPair('OKX:DOGE-USDT')?.canonicalSymbol, 'DOGE-USD');
  assert.equal(cryptoUtils.parseCryptoPair('BINANCE:SOLUSDT')?.canonicalSymbol, 'SOL-USD');
  assert.equal(cryptoUtils.parseCryptoPair('CRYPTO:SOL')?.canonicalSymbol, 'SOL-USD');
  assert.equal(cryptoUtils.parseCryptoPair('XBT')?.canonicalSymbol, 'BTC-USD');
  assert.equal(cryptoUtils.parseCryptoPair('PEPE')?.canonicalSymbol, 'PEPE-USD');

  // Ambiguous bare equity tickers MUST NOT be treated as crypto without quote or crypto prefix
  for (const ticker of ['SOL', 'LINK', 'OP', 'ADA', 'UNI', 'AAPL', '600519.SS', 'GC=F', '^GSPC']) {
    assert.equal(cryptoUtils.parseCryptoPair(ticker), null, `Expected ${ticker} not to mis-parse`);
  }

  const pepe = cryptoUtils.buildCryptoIdentifier('PEPE', 'USDT');
  assert.equal(pepe.id, 'GLOBAL:PEPE-USD');
  assert.equal(pepe.market, 'GLOBAL');
  assert.equal(pepe.exchange, 'CRYPTO');
  assert.equal(pepe.assetType, 'CRYPTO');
  assert.equal(pepe.currency, 'USD');
  assert.equal(cryptoUtils.toBinanceSymbol(pepe), 'PEPEUSDT');
  assert.equal(cryptoUtils.toOkxInstId(pepe), 'PEPE-USDT');

  const usdt = cryptoUtils.buildCryptoIdentifier('USDT', 'USD');
  assert.equal(cryptoUtils.toBinanceSymbol(usdt), null);
  assert.equal(cryptoUtils.toOkxInstId(usdt), null);

  const zhBtc = cryptoUtils.searchCryptoCatalog('比特币', 5);
  assert.equal(zhBtc[0]?.id, 'GLOBAL:BTC-USD');
  const zhDoge = cryptoUtils.searchCryptoCatalog('狗狗币', 5);
  assert.equal(zhDoge[0]?.id, 'GLOBAL:DOGE-USD');
  const nano = cryptoUtils.searchCryptoCatalog('nano', 5);
  assert.equal(nano[0]?.id, 'GLOBAL:XNO-USD');
  assert.equal(cryptoUtils.searchCryptoCatalog('XNO', 5)[0]?.id, 'GLOBAL:XNO-USD');
  assert.equal(cryptoUtils.parseCryptoPair('XNOUSDT')?.canonicalSymbol, 'XNO-USD');
  assert.equal(cryptoUtils.toBinanceSymbol(nano[0]), 'XNOUSDT');
  // XNO stays out of the bare-ticker set, like SOL: a bare XNO is not parsed as crypto
  assert.equal(cryptoUtils.parseCryptoPair('XNO'), null);
  const altPair = cryptoUtils.searchCryptoCatalog('RENDERUSDT', 5);
  assert.equal(altPair[0]?.id, 'GLOBAL:RENDER-USD');

  assert.equal(cryptoUtils.getAdaptivePriceDecimals(97500), 2);
  assert.equal(cryptoUtils.getAdaptivePriceDecimals(0.2468), 4);
  assert.equal(cryptoUtils.getAdaptivePriceDecimals(0.00452), 5);
  assert.equal(cryptoUtils.getAdaptivePriceDecimals(0.000452), 6);
  assert.equal(cryptoUtils.getAdaptivePriceDecimals(0.00001234), 8);
  assert.equal(cryptoUtils.roundAdaptivePrice(0.0000123456, 4, 8), 0.00001235);
  assert.deepEqual(cryptoUtils.getChartPriceFormat([0.000012, 0.000015]), {
    type: 'price',
    precision: 8,
    minMove: 0.00000001,
  });
});

test('crypto formatting, micro-cap indicators, fractional VWAP, and 365-day quant annualization', () => {
  assert.equal(format.formatPrice(0.00001234, 'USD'), '$0.00001234');
  assert.equal(format.formatPlainPrice(0.00001234), '0.00001234');
  assert.equal(format.formatSignedPrice(0.00001234), '+0.00001234');
  assert.equal(format.formatSignedPrice(-0.2468), '-0.2468');
  assert.equal(format.formatQuantity(0.025, true), '0.025');
  assert.equal(format.formatQuantity(12, false), '12');
  assert.equal(format.currencySymbol('USDT'), '$');
  assert.equal(format.currencySymbol('BTC'), '₿');
  assert.equal(format.currencySymbol('ETH'), 'Ξ');

  // Sub-penny PEPE-like series with fractional crypto volumes
  const microCloses = Array.from({ length: 45 }, (_, i) => 0.000011 + i * 0.00000015 + (i % 3) * 0.00000008);
  const microCandles = makeCandles(microCloses, { volume: 0.05 });

  const sma = indicators.computeSMA(microCandles, 5);
  assert.ok(sma.length > 0);
  assert.ok(sma[sma.length - 1].value > 0.00001 && sma[sma.length - 1].value < 0.0001);

  const boll = indicators.computeBollingerBands(microCandles, 20, 2);
  assert.ok(boll.length > 0);
  const lastBoll = boll[boll.length - 1];
  assert.ok(lastBoll.upper > lastBoll.middle && lastBoll.middle > lastBoll.lower);

  const macd = indicators.computeMACD(microCandles);
  assert.ok(macd.length > 0);
  assert.ok(Math.abs(macd[macd.length - 1].macd) > 0);

  const vwap = indicators.computeVWAP(microCandles);
  assert.equal(vwap.length, microCandles.length);
  assert.ok(vwap[vwap.length - 1].value > 0.00001);

  // Annualization: 365d/24h for crypto vs 252d for equities
  assert.equal(quant.estimatePeriodsPerYear(microCandles, false, false), 252);
  assert.equal(quant.estimatePeriodsPerYear(microCandles, false, true), 365);

  const hourlyCrypto = Array.from({ length: 30 }, (_, i) => ({
    time: 1700000000 + i * 3600,
    open: 90000 + i * 10,
    high: 90100 + i * 10,
    low: 89900 + i * 10,
    close: 90050 + i * 10,
    volume: 12.5,
  }));
  assert.equal(quant.estimatePeriodsPerYear(hourlyCrypto, true, true), 365 * 24);

  const report = quant.computeQuantReport(microCandles, false, true);
  assert.ok(report.pivots.pivot > 0 && report.pivots.pivot < 0.0001);
  assert.ok(report.pivots.r1 > report.pivots.pivot && report.pivots.pivot > report.pivots.s1);
  const macdSig = report.signals.find((s) => s.id === 'macd');
  assert.ok(macdSig && !macdSig.valueText.endsWith('0.00 / 0.00'));
});

test('marketHours: crypto stays 24/7 open in UTC while equity markets close on weekends', () => {
  const sundayUtc = new Date('2026-12-06T03:05:00Z');
  const cryptoSession = marketHours.getMarketSessionStatus('GLOBAL', sundayUtc, 'CRYPTO');
  assert.equal(cryptoSession.isOpen, true);
  assert.equal(cryptoSession.is24x7, true);
  assert.equal(cryptoSession.localTime, '03:05');

  const usSession = marketHours.getMarketSessionStatus('US', sundayUtc, 'EQUITY');
  assert.equal(usSession.isOpen, false);
  assert.notEqual(usSession.is24x7, true);
});

test('crypto CSV parsing, CRYPTO/COMMODITY allocation buckets, and fractional rebalancing', () => {
  const csv = [
    'Coin,Balance,AvgBuyPrice,Account',
    'BTC,0.25,65000,Binance',
    'PEPE,1500000,0.00001234,OKX',
  ].join('\n');
  const parsed = statementParser.parseBrokerStatement(csv);
  assert.equal(parsed.rows.length, 2);
  const btcRow = parsed.rows.find((p) => p.stock.symbol === 'BTC-USD');
  const pepeRow = parsed.rows.find((p) => p.stock.symbol === 'PEPE-USD');
  assert.ok(btcRow && pepeRow);
  assert.equal(btcRow.stock.assetType, 'CRYPTO');
  assert.equal(btcRow.shares, 0.25);
  assert.equal(btcRow.avgCost, 65000);
  assert.equal(pepeRow.shares, 1500000);
  assert.equal(pepeRow.avgCost, 0.00001234);

  const gold = {
    id: 'GLOBAL:GC=F',
    symbol: 'GC=F',
    yahooSymbol: 'GC=F',
    name: 'Gold Futures',
    market: 'GLOBAL',
    exchange: 'COMEX',
    currency: 'USD',
    assetType: 'COMMODITY',
  };
  const btc = cryptoUtils.buildCryptoIdentifier('BTC', 'USD');
  const aapl = {
    id: 'US:AAPL',
    symbol: 'AAPL',
    yahooSymbol: 'AAPL',
    name: 'Apple',
    market: 'US',
    exchange: 'NASDAQ',
    currency: 'USD',
    assetType: 'EQUITY',
  };
  const btcKey = portfolio.makePositionKey(btc.id, 'Binance');
  const goldKey = portfolio.makePositionKey(gold.id, 'IBKR');
  const aaplKey = portfolio.makePositionKey(aapl.id, 'IBKR');
  const posMap = {
    [btcKey]: { stockId: btc.id, shares: 0.1, avgCost: 80000, accountName: 'Binance' },
    [goldKey]: { stockId: gold.id, shares: 2, avgCost: 2400, accountName: 'IBKR' },
    [aaplKey]: { stockId: aapl.id, shares: 10, avgCost: 180, accountName: 'IBKR' },
  };
  const stockMap = new Map([
    [btc.id, btc],
    [gold.id, gold],
    [aapl.id, aapl],
  ]);
  const qMap = {
    [btc.id]: { ...btc, price: 90000, prevClose: 88000, open: 88000, high: 91000, low: 87000, change: 2000, changePercent: 2.27, volume: 1000, timestamp: 1, provider: 'binance' },
    [gold.id]: { ...gold, price: 2500, prevClose: 2480, open: 2480, high: 2510, low: 2470, change: 20, changePercent: 0.8, volume: 500, timestamp: 1, provider: 'yahoo' },
    [aapl.id]: { ...aapl, price: 200, prevClose: 198, open: 198, high: 201, low: 197, change: 2, changePercent: 1.0, volume: 1000, timestamp: 1, provider: 'yahoo' },
  };

  const summary = portfolio.computePortfolioSummary(posMap, stockMap, qMap, { USD: 1 }, 'USD');
  const marketKeys = summary.byMarket.map((m) => m.key);
  assert.ok(marketKeys.includes('CRYPTO'), 'Expected CRYPTO allocation bucket');
  assert.ok(marketKeys.includes('COMMODITY'), 'Expected COMMODITY allocation bucket');

  const plan = portfolio.computeRebalancePlan(summary.rows, {
    [btcKey]: 70,
    [goldKey]: 15,
    [aaplKey]: 15,
  });
  const btcRebal = plan.find((p) => p.row.stock.id === btc.id);
  assert.ok(btcRebal);
  assert.equal(btcRebal.action, 'buy');
  assert.ok(!Number.isInteger(btcRebal.deltaShares) && btcRebal.deltaShares > 0);
});

test('v1.4.4 timeframeUtils: period normalization, initial logical range, and viewport-only presets', () => {
  assert.deepEqual(timeframeUtils.normalizeChartPeriod('DAY'), { period: 'DAY' });
  assert.deepEqual(timeframeUtils.normalizeChartPeriod('WEEK'), { period: 'WEEK' });
  assert.deepEqual(timeframeUtils.normalizeChartPeriod('MONTH'), { period: 'MONTH' });
  assert.deepEqual(timeframeUtils.normalizeChartPeriod('15m'), { period: '15m' });
  assert.deepEqual(timeframeUtils.normalizeChartPeriod('3M'), {
    period: 'DAY',
    legacyViewport: '3M',
  });
  assert.deepEqual(timeframeUtils.normalizeChartPeriod('1Y'), {
    period: 'DAY',
    legacyViewport: '1Y',
  });
  assert.deepEqual(timeframeUtils.normalizeChartPeriod('5Y'), {
    period: 'WEEK',
    legacyViewport: 'ALL',
  });
  assert.deepEqual(timeframeUtils.normalizeChartPeriod('MAX'), {
    period: 'MONTH',
    legacyViewport: 'ALL',
  });
  assert.deepEqual(timeframeUtils.normalizeChartPeriod(undefined), { period: 'DAY' });

  assert.deepEqual(timeframeUtils.computeInitialLogicalRange(1200, 'DAY'), {
    from: 1090,
    to: 1204,
  });
  assert.deepEqual(timeframeUtils.computeInitialLogicalRange(520, 'WEEK'), {
    from: 416,
    to: 524,
  });
  assert.deepEqual(timeframeUtils.computeInitialLogicalRange(200, 'MONTH'), {
    from: 116,
    to: 204,
  });
  assert.equal(timeframeUtils.computeInitialLogicalRange(80, 'DAY'), null);
  assert.equal(timeframeUtils.computeInitialLogicalRange(240, '1D'), null);

  const dailyCandles = Array.from({ length: 600 }, (_, i) => ({
    time: 1650000000 + i * 86400,
  }));
  const r3m = timeframeUtils.computeViewportLogicalRangeForPreset(dailyCandles, '3M');
  const r1y = timeframeUtils.computeViewportLogicalRangeForPreset(dailyCandles, '1Y');
  const rAll = timeframeUtils.computeViewportLogicalRangeForPreset(dailyCandles, 'ALL');
  assert.ok(r3m && r1y);
  assert.equal(rAll, null);
  assert.ok(r3m.to - r3m.from < r1y.to - r1y.from);
  assert.ok(r3m.to - r3m.from >= 85 && r3m.to - r3m.from <= 110);
  assert.ok(r1y.to - r1y.from >= 360 && r1y.to - r1y.from <= 380);
});

test('v1.4.4 drawingUtils: range measurement statistics, micro-cap precision, and logical coordinate mapping', () => {
  const sampleBars = [
    { time: 1700000000, open: 100, high: 104, low: 98, close: 102, volume: 1000 },
    { time: 1700086400, open: 102, high: 112, low: 101, close: 110, volume: 2000 },
    { time: 1700172800, open: 110, high: 111, low: 95, close: 105, volume: 1500 },
    { time: 1700259200, open: 105, high: 120, low: 104, close: 118, volume: 2500 },
  ];

  const statsFwd = drawingUtils.computeRangeMeasureStats(
    sampleBars,
    sampleBars[1].time,
    sampleBars[3].time
  );
  const statsRev = drawingUtils.computeRangeMeasureStats(
    sampleBars,
    sampleBars[3].time,
    sampleBars[1].time
  );
  assert.ok(statsFwd && statsRev);
  assert.deepEqual(statsFwd, statsRev);
  assert.equal(statsFwd.barCount, 3);
  assert.equal(statsFwd.startPrice, 102);
  assert.equal(statsFwd.endPrice, 118);
  assert.equal(statsFwd.priceChange, 16);
  assert.equal(statsFwd.changePercent, 15.69);
  assert.equal(statsFwd.highPrice, 120);
  assert.equal(statsFwd.lowPrice, 95);
  assert.equal(statsFwd.amplitudePercent, 26.32);
  assert.equal(statsFwd.totalVolume, 6000);

  const singleBar = drawingUtils.computeRangeMeasureStats(
    sampleBars,
    sampleBars[0].time,
    sampleBars[0].time
  );
  assert.equal(singleBar?.barCount, 1);

  // Micro-cap PEPE crypto precision
  const pepeBars = [
    { time: 1730000000, open: 0.00001000, high: 0.00001080, low: 0.00000950, close: 0.00001050, volume: 12.25 },
    { time: 1730086400, open: 0.00001050, high: 0.00001250, low: 0.00001020, close: 0.00001234, volume: 25.5 },
  ];
  const pepeStats = drawingUtils.computeRangeMeasureStats(
    pepeBars,
    pepeBars[0].time,
    pepeBars[1].time
  );
  assert.ok(pepeStats);
  assert.equal(pepeStats.priceChange, 0.00000234);
  assert.equal(pepeStats.changePercent, 23.4);
  assert.equal(pepeStats.highPrice, 0.0000125);
  assert.equal(pepeStats.lowPrice, 0.0000095);
  assert.equal(pepeStats.amplitudePercent, 31.58);
  assert.equal(pepeStats.totalVolume, 37.75);

  // Logical coordinate interpolation & extrapolation
  assert.equal(drawingUtils.findLogicalIndexForTime(sampleBars, sampleBars[2].time), 2);
  assert.equal(
    drawingUtils.findLogicalIndexForTime(sampleBars, sampleBars[1].time + 43200),
    1.5
  );
  assert.equal(
    drawingUtils.findLogicalIndexForTime(sampleBars, sampleBars[0].time - 86400),
    -1
  );
  assert.equal(
    drawingUtils.findLogicalIndexForTime(sampleBars, sampleBars[3].time + 86400),
    4
  );
});

test('intradayDepth helpers: depth normalization, multi-day MM/DD tick mark formatting, and initial window for deep 15m/1H', () => {
  assert.equal(timeframeUtils.normalizeIntradayDepth(undefined), 'standard');
  assert.equal(timeframeUtils.normalizeIntradayDepth('bogus'), 'standard');
  assert.equal(timeframeUtils.normalizeIntradayDepth('standard'), 'standard');
  assert.equal(timeframeUtils.normalizeIntradayDepth('extended'), 'extended');
  assert.equal(timeframeUtils.normalizeIntradayDepth('max'), 'max');

  assert.equal(timeframeUtils.isDepthScopedIntradayTimeframe('15m'), true);
  assert.equal(timeframeUtils.isDepthScopedIntradayTimeframe('1H'), true);
  assert.equal(timeframeUtils.isDepthScopedIntradayTimeframe('1D'), false);
  assert.equal(timeframeUtils.isDepthScopedIntradayTimeframe('5D'), false);
  assert.equal(timeframeUtils.isDepthScopedIntradayTimeframe('DAY'), false);

  assert.equal(timeframeUtils.isMultiDayIntradayTimeframe('5D'), true);
  assert.equal(timeframeUtils.isMultiDayIntradayTimeframe('15m'), true);
  assert.equal(timeframeUtils.isMultiDayIntradayTimeframe('1H'), true);
  assert.equal(timeframeUtils.isMultiDayIntradayTimeframe('1D'), false);
  assert.equal(timeframeUtils.isMultiDayIntradayTimeframe('DAY'), false);

  // Deterministic UTC timestamp: 2026-03-09 14:30 UTC
  const ts = Math.floor(Date.UTC(2026, 2, 9, 14, 30) / 1000);
  assert.equal(timeframeUtils.formatMultiDayIntradayTickMark(ts, 0), '2026/03'); // Year
  assert.equal(timeframeUtils.formatMultiDayIntradayTickMark(ts, 1), '03/09'); // Month
  assert.equal(timeframeUtils.formatMultiDayIntradayTickMark(ts, 2), '03/09'); // DayOfMonth
  assert.equal(timeframeUtils.formatMultiDayIntradayTickMark(ts, 3), '14:30'); // Time
  assert.equal(timeframeUtils.formatMultiDayIntradayTickMark(ts, 4), '14:30'); // TimeWithSeconds

  // Deep extended/max 15m & 1H series should initialize to latest readable bars
  assert.deepEqual(timeframeUtils.computeInitialLogicalRange(800, '15m'), {
    from: 660,
    to: 804,
  });
  assert.deepEqual(timeframeUtils.computeInitialLogicalRange(600, '1H'), {
    from: 480,
    to: 604,
  });
  assert.equal(timeframeUtils.computeInitialLogicalRange(100, '15m'), null);
});



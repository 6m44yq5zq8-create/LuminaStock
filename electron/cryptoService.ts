import {
  buildCryptoIdentifier,
  parseCryptoPair,
  roundAdaptivePrice,
  searchCryptoCatalog,
  toBinanceSymbol,
  toOkxInstId,
} from '../shared/cryptoUtils';
import type {
  CandlePoint,
  IntradayDepth,
  StockChartResponse,
  StockIdentifier,
  StockQuote,
  Timeframe,
} from '../shared/types';
import { normalizeIntradayDepth } from '../shared/timeframeUtils';

const BINANCE_HOSTS = [
  'https://data-api.binance.vision',
  'https://api.binance.com',
  'https://api1.binance.com',
  'https://api3.binance.com',
];

const OKX_HOST = 'https://www.okx.com';

const CRYPTO_HEADERS: Record<string, string> = {
  'User-Agent': 'Mozilla/5.0 LuminaStock/1.4',
  Accept: 'application/json',
};

async function cryptoFetchJson<T>(url: string, timeoutMs = 5500): Promise<T> {
  const signal = AbortSignal.timeout(timeoutMs);
  let netFetch: ((input: string, init?: any) => Promise<Response>) | null = null;
  try {
    const electronMod = require('electron');
    if (electronMod?.net?.fetch) {
      netFetch = electronMod.net.fetch.bind(electronMod.net);
    }
  } catch {
    // Node.js / test environment
  }

  const res = netFetch
    ? await netFetch(url, { headers: CRYPTO_HEADERS, signal: signal as any })
    : await fetch(url, { headers: CRYPTO_HEADERS, signal });

  if (!res.ok) {
    const err = new Error(`HTTP ${res.status} for ${url}`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return (await res.json()) as T;
}

async function fetchBinanceJson<T>(path: string, timeoutMs = 5500): Promise<T> {
  let lastError: unknown;
  for (const host of BINANCE_HOSTS) {
    try {
      return await cryptoFetchJson<T>(`${host}${path}`, timeoutMs);
    } catch (err) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      if (status === 400 || status === 404) {
        // Bad symbol or unsupported pair won't succeed on mirror hosts
        throw err;
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Binance hosts failed');
}

function getDayOfYearUtc(now = new Date()): number {
  const start = Date.UTC(now.getUTCFullYear(), 0, 1);
  return Math.max(1, Math.floor((now.getTime() - start) / 86_400_000) + 1);
}

export function mapTimeframeToBinance(
  tf: Timeframe,
  intradayDepth: IntradayDepth = 'standard'
): {
  interval: string;
  limit: number;
  isIntraday: boolean;
  targetBars?: number;
} {
  const depth = normalizeIntradayDepth(intradayDepth);
  switch (tf) {
    case '1D':
      return { interval: '5m', limit: 288, isIntraday: true };
    case '5D':
      return { interval: '30m', limit: 240, isIntraday: true };
    case '15m':
      if (depth === 'max') {
        return { interval: '15m', limit: 1000, isIntraday: true, targetBars: 2000 };
      }
      if (depth === 'extended') {
        return { interval: '15m', limit: 1000, isIntraday: true };
      }
      return { interval: '15m', limit: 288, isIntraday: true };
    case '1H':
      if (depth === 'max') {
        return { interval: '1h', limit: 1000, isIntraday: true };
      }
      if (depth === 'extended') {
        return { interval: '1h', limit: 720, isIntraday: true };
      }
      return { interval: '1h', limit: 336, isIntraday: true };
    case 'DAY':
      return { interval: '1d', limit: 1000, isIntraday: false, targetBars: 1825 };
    case 'WEEK':
      return { interval: '1w', limit: 520, isIntraday: false };
    case 'MONTH':
      return { interval: '1M', limit: 300, isIntraday: false };
    case '1M':
      return { interval: '1d', limit: 35, isIntraday: false };
    case '3M':
      return { interval: '1d', limit: 95, isIntraday: false };
    case '6M':
      return { interval: '1d', limit: 185, isIntraday: false };
    case 'YTD':
      return { interval: '1d', limit: Math.min(366, getDayOfYearUtc() + 2), isIntraday: false };
    case '1Y':
      return { interval: '1d', limit: 366, isIntraday: false };
    case '5Y':
      return { interval: '1w', limit: 262, isIntraday: false };
    case 'MAX':
      return { interval: '1M', limit: 180, isIntraday: false };
  }
}

export function mapTimeframeToOkx(
  tf: Timeframe,
  intradayDepth: IntradayDepth = 'standard'
): {
  bar: string;
  limit: number;
  isIntraday: boolean;
  needsHistoryExtra?: number;
} {
  const depth = normalizeIntradayDepth(intradayDepth);
  switch (tf) {
    case '1D':
      return { bar: '5m', limit: 288, isIntraday: true };
    case '5D':
      return { bar: '30m', limit: 240, isIntraday: true };
    case '15m':
      if (depth === 'max') {
        return { bar: '15m', limit: 300, isIntraday: true, needsHistoryExtra: 1700 };
      }
      if (depth === 'extended') {
        return { bar: '15m', limit: 300, isIntraday: true, needsHistoryExtra: 700 };
      }
      return { bar: '15m', limit: 288, isIntraday: true };
    case '1H':
      if (depth === 'max') {
        return { bar: '1H', limit: 300, isIntraday: true, needsHistoryExtra: 700 };
      }
      if (depth === 'extended') {
        return { bar: '1H', limit: 300, isIntraday: true, needsHistoryExtra: 420 };
      }
      return { bar: '1H', limit: 300, isIntraday: true };
    case 'DAY':
      return { bar: '1Dutc', limit: 300, isIntraday: false, needsHistoryExtra: 800 };
    case 'WEEK':
      return { bar: '1Wutc', limit: 300, isIntraday: false, needsHistoryExtra: 220 };
    case 'MONTH':
      return { bar: '1Mutc', limit: 200, isIntraday: false };
    case '1M':
      return { bar: '1Dutc', limit: 35, isIntraday: false };
    case '3M':
      return { bar: '1Dutc', limit: 95, isIntraday: false };
    case '6M':
      return { bar: '1Dutc', limit: 185, isIntraday: false };
    case 'YTD': {
      const target = getDayOfYearUtc() + 2;
      return {
        bar: '1Dutc',
        limit: Math.min(300, target),
        isIntraday: false,
        needsHistoryExtra: target > 300 ? target - 300 : undefined,
      };
    }
    case '1Y':
      return { bar: '1Dutc', limit: 300, isIntraday: false, needsHistoryExtra: 70 };
    case '5Y':
      return { bar: '1Wutc', limit: 262, isIntraday: false };
    case 'MAX':
      return { bar: '1Mutc', limit: 180, isIntraday: false };
  }
}

function toOptNum(val: unknown): number | undefined {
  if (val === null || val === undefined || val === '') return undefined;
  const n = Number(val);
  return Number.isFinite(n) ? n : undefined;
}

function finalizeCryptoCandles(rows: CandlePoint[]): CandlePoint[] {
  const byTime = new Map<number, CandlePoint>();
  for (const row of rows) {
    byTime.set(row.time, row);
  }
  const deduped = Array.from(byTime.values());
  deduped.sort((a, b) => a.time - b.time);
  return deduped;
}

function normalizeCryptoVolume(rawVol: number | undefined): number {
  if (rawVol === undefined || !Number.isFinite(rawVol) || rawVol <= 0) return 0;
  return rawVol < 100 ? Number(rawVol.toFixed(4)) : Math.round(rawVol);
}

export function parseBinanceTicker24h(raw: any, stock: StockIdentifier): StockQuote | null {
  if (!raw || typeof raw !== 'object') return null;
  const rawPrice = toOptNum(raw.lastPrice);
  if (rawPrice === undefined || rawPrice <= 0) return null;

  const price = roundAdaptivePrice(rawPrice, 4);
  const rawOpen = toOptNum(raw.openPrice);
  const rawPrevClose = toOptNum(raw.prevClosePrice);
  const prevClose = roundAdaptivePrice(
    rawPrevClose && rawPrevClose > 0 ? rawPrevClose : rawOpen && rawOpen > 0 ? rawOpen : rawPrice,
    4
  );
  const open = roundAdaptivePrice(rawOpen && rawOpen > 0 ? rawOpen : prevClose, 4);
  const rawHigh = toOptNum(raw.highPrice);
  const rawLow = toOptNum(raw.lowPrice);
  const high = roundAdaptivePrice(rawHigh && rawHigh > 0 ? rawHigh : price, 4);
  const low = roundAdaptivePrice(rawLow && rawLow > 0 ? rawLow : price, 4);

  const rawChange = toOptNum(raw.priceChange);
  const change = roundAdaptivePrice(rawChange ?? price - prevClose, 4);
  const rawPct = toOptNum(raw.priceChangePercent);
  const changePercent =
    rawPct !== undefined
      ? Number(rawPct.toFixed(2))
      : prevClose > 0
      ? Number((((price - prevClose) / prevClose) * 100).toFixed(2))
      : 0;

  const volume = normalizeCryptoVolume(toOptNum(raw.volume));
  const amount = toOptNum(raw.quoteVolume);
  const closeTime = toOptNum(raw.closeTime);

  return {
    ...stock,
    market: 'GLOBAL',
    exchange: 'CRYPTO',
    assetType: 'CRYPTO',
    price,
    prevClose,
    open,
    high,
    low,
    change,
    changePercent,
    volume,
    ...(amount !== undefined && amount > 0 ? { amount } : {}),
    timestamp: closeTime && closeTime > 1e12 ? closeTime : Date.now(),
    provider: 'binance',
  };
}

export function parseBinanceKlines(rawRows: unknown, isIntraday: boolean): CandlePoint[] {
  if (!Array.isArray(rawRows)) return [];
  const candles: CandlePoint[] = [];

  for (const row of rawRows) {
    if (!Array.isArray(row) || row.length < 6) continue;
    const openTimeMs = Number(row[0]);
    const closeRaw = toOptNum(row[4]);
    if (!Number.isFinite(openTimeMs) || closeRaw === undefined || closeRaw <= 0) continue;

    const close = roundAdaptivePrice(closeRaw, 4);
    const open = roundAdaptivePrice(toOptNum(row[1]) ?? closeRaw, 4);
    const high = roundAdaptivePrice(toOptNum(row[2]) ?? closeRaw, 4);
    const low = roundAdaptivePrice(toOptNum(row[3]) ?? closeRaw, 4);
    const volume = normalizeCryptoVolume(toOptNum(row[5]));

    const timeSec = Math.floor(openTimeMs / 1000);
    const time = isIntraday ? timeSec : Math.floor(timeSec / 86400) * 86400;

    candles.push({
      time,
      open,
      high,
      low,
      close,
      volume,
    });
  }

  return finalizeCryptoCandles(candles);
}

export function parseOkxTicker(raw: any, stock: StockIdentifier): StockQuote | null {
  if (!raw || typeof raw !== 'object') return null;
  const rawPrice = toOptNum(raw.last);
  if (rawPrice === undefined || rawPrice <= 0) return null;

  const price = roundAdaptivePrice(rawPrice, 4);
  const rawOpen24 = toOptNum(raw.open24h);
  const prevClose = roundAdaptivePrice(rawOpen24 && rawOpen24 > 0 ? rawOpen24 : rawPrice, 4);
  const open = prevClose;
  const high = roundAdaptivePrice(toOptNum(raw.high24h) ?? rawPrice, 4);
  const low = roundAdaptivePrice(toOptNum(raw.low24h) ?? rawPrice, 4);

  const change = roundAdaptivePrice(price - prevClose, 4);
  const changePercent =
    prevClose > 0 ? Number((((price - prevClose) / prevClose) * 100).toFixed(2)) : 0;

  const volume = normalizeCryptoVolume(toOptNum(raw.vol24h));
  const amount = toOptNum(raw.volCcy24h);
  const ts = toOptNum(raw.ts);

  return {
    ...stock,
    market: 'GLOBAL',
    exchange: 'CRYPTO',
    assetType: 'CRYPTO',
    price,
    prevClose,
    open,
    high,
    low,
    change,
    changePercent,
    volume,
    ...(amount !== undefined && amount > 0 ? { amount } : {}),
    timestamp: ts && ts > 1e12 ? ts : Date.now(),
    provider: 'okx',
  };
}

export function parseOkxCandles(rawRows: unknown, isIntraday: boolean): CandlePoint[] {
  if (!Array.isArray(rawRows)) return [];
  const candles: CandlePoint[] = [];

  for (const row of rawRows) {
    if (!Array.isArray(row) || row.length < 6) continue;
    const tsMs = Number(row[0]);
    const closeRaw = toOptNum(row[4]);
    if (!Number.isFinite(tsMs) || closeRaw === undefined || closeRaw <= 0) continue;

    const close = roundAdaptivePrice(closeRaw, 4);
    const open = roundAdaptivePrice(toOptNum(row[1]) ?? closeRaw, 4);
    const high = roundAdaptivePrice(toOptNum(row[2]) ?? closeRaw, 4);
    const low = roundAdaptivePrice(toOptNum(row[3]) ?? closeRaw, 4);
    const volume = normalizeCryptoVolume(toOptNum(row[5]));

    const timeSec = Math.floor(tsMs / 1000);
    const time = isIntraday ? timeSec : Math.floor(timeSec / 86400) * 86400;

    candles.push({
      time,
      open,
      high,
      low,
      close,
      volume,
    });
  }

  return finalizeCryptoCandles(candles);
}

function buildFallbackQuoteFromCandles(
  stock: StockIdentifier,
  candles: CandlePoint[],
  provider: 'binance' | 'okx'
): StockQuote {
  const latest = candles[candles.length - 1];
  const prev = candles.length > 1 ? candles[candles.length - 2] : latest;
  const price = latest.close;
  const prevClose = prev.close;
  const change = roundAdaptivePrice(price - prevClose, 4);
  const changePercent =
    prevClose > 0 ? Number((((price - prevClose) / prevClose) * 100).toFixed(2)) : 0;
  return {
    ...stock,
    market: 'GLOBAL',
    exchange: 'CRYPTO',
    assetType: 'CRYPTO',
    price,
    prevClose,
    open: latest.open,
    high: latest.high,
    low: latest.low,
    change,
    changePercent,
    volume: latest.volume,
    timestamp: Date.now(),
    provider,
  };
}

export async function fetchBinanceQuote(stock: StockIdentifier): Promise<StockQuote> {
  const sym = toBinanceSymbol(stock);
  if (!sym) throw new Error(`Binance does not support ${stock.symbol}`);
  const raw = await fetchBinanceJson<any>(
    `/api/v3/ticker/24hr?symbol=${encodeURIComponent(sym)}`
  );
  const quote = parseBinanceTicker24h(raw, stock);
  if (!quote) throw new Error(`Binance returned empty quote for ${sym}`);
  return quote;
}

export async function fetchBinanceBatchQuotes(
  stocks: StockIdentifier[]
): Promise<Record<string, StockQuote>> {
  const result: Record<string, StockQuote> = {};
  const mapped = stocks
    .map((stock) => ({ stock, sym: toBinanceSymbol(stock) }))
    .filter((entry): entry is { stock: StockIdentifier; sym: string } => Boolean(entry.sym));
  if (mapped.length === 0) return result;

  // Deduplicate symbols so Binance rejects duplicate symbol params cleanly
  const bySymbol = new Map<string, StockIdentifier[]>();
  for (const { stock, sym } of mapped) {
    const arr = bySymbol.get(sym) || [];
    arr.push(stock);
    bySymbol.set(sym, arr);
  }

  const uniqueSymbols = Array.from(bySymbol.keys());
  const CHUNK_SIZE = 60;

  for (let i = 0; i < uniqueSymbols.length; i += CHUNK_SIZE) {
    const chunk = uniqueSymbols.slice(i, i + CHUNK_SIZE);
    try {
      const payload = await fetchBinanceJson<any[]>(
        `/api/v3/ticker/24hr?symbols=${encodeURIComponent(JSON.stringify(chunk))}`,
        5500
      );
      if (Array.isArray(payload)) {
        for (const item of payload) {
          const itemSym = String(item?.symbol || '').toUpperCase();
          const targets = bySymbol.get(itemSym);
          if (!targets) continue;
          for (const target of targets) {
            const q = parseBinanceTicker24h(item, target);
            if (q) result[target.id] = q;
          }
        }
        continue;
      }
    } catch {
      // One unlisted symbol in a chunk causes Binance 400; fall through to per-symbol fetches
    }

    await Promise.allSettled(
      chunk.map(async (sym) => {
        const targets = bySymbol.get(sym) || [];
        if (targets.length === 0) return;
        const raw = await fetchBinanceJson<any>(
          `/api/v3/ticker/24hr?symbol=${encodeURIComponent(sym)}`,
          4500
        );
        for (const target of targets) {
          const q = parseBinanceTicker24h(raw, target);
          if (q) result[target.id] = q;
        }
      })
    );
  }

  return result;
}

export async function fetchBinanceChart(
  stock: StockIdentifier,
  timeframe: Timeframe,
  intradayDepth: IntradayDepth = 'standard'
): Promise<StockChartResponse> {
  const sym = toBinanceSymbol(stock);
  if (!sym) throw new Error(`Binance does not support ${stock.symbol}`);
  const spec = mapTimeframeToBinance(timeframe, intradayDepth);
  const primaryLimit = Math.min(1000, Math.max(1, spec.limit));

  const [klineRes, tickerRes] = await Promise.allSettled([
    fetchBinanceJson<any[]>(
      `/api/v3/klines?symbol=${encodeURIComponent(sym)}&interval=${encodeURIComponent(
        spec.interval
      )}&limit=${primaryLimit}`,
      6500
    ),
    fetchBinanceJson<any>(`/api/v3/ticker/24hr?symbol=${encodeURIComponent(sym)}`, 5000),
  ]);

  if (klineRes.status !== 'fulfilled') {
    throw klineRes.reason;
  }
  let rawKlines: any[] = Array.isArray(klineRes.value) ? klineRes.value : [];
  if (
    spec.targetBars &&
    spec.targetBars > primaryLimit &&
    rawKlines.length >= primaryLimit - 5
  ) {
    const oldestOpenTimeMs = Number(rawKlines[0]?.[0]);
    if (Number.isFinite(oldestOpenTimeMs) && oldestOpenTimeMs > 0) {
      try {
        const extraLimit = Math.min(1000, spec.targetBars - rawKlines.length);
        if (extraLimit > 0) {
          const olderRows = await fetchBinanceJson<any[]>(
            `/api/v3/klines?symbol=${encodeURIComponent(sym)}&interval=${encodeURIComponent(
              spec.interval
            )}&endTime=${oldestOpenTimeMs - 1}&limit=${extraLimit}`,
            5000
          );
          if (Array.isArray(olderRows) && olderRows.length > 0) {
            rawKlines = [...olderRows, ...rawKlines];
          }
        }
      } catch {
        // Retain primary 1000 bars if second historical page fails
      }
    }
  }

  const candles = parseBinanceKlines(rawKlines, spec.isIntraday);
  if (candles.length === 0) {
    throw new Error(`No Binance klines for ${sym}`);
  }

  let quote =
    tickerRes.status === 'fulfilled' ? parseBinanceTicker24h(tickerRes.value, stock) : null;
  if (!quote) {
    quote = buildFallbackQuoteFromCandles(stock, candles, 'binance');
  }
  quote.sparkline = candles.slice(-30).map((c) => c.close);

  return {
    stock: {
      ...stock,
      market: 'GLOBAL',
      exchange: 'CRYPTO',
      assetType: 'CRYPTO',
    },
    quote,
    timeframe,
    candles,
    provider: 'binance',
    isIntraday: spec.isIntraday,
    adjustment: 'raw',
  };
}

let cachedOkxTickers: { ts: number; byInstId: Map<string, any> } | null = null;

async function fetchOkxAllSpotTickers(): Promise<Map<string, any>> {
  if (cachedOkxTickers && Date.now() - cachedOkxTickers.ts < 4000) {
    return cachedOkxTickers.byInstId;
  }
  const payload = await cryptoFetchJson<any>(
    `${OKX_HOST}/api/v5/market/tickers?instType=SPOT`,
    6000
  );
  if (payload?.code && payload.code !== '0') {
    throw new Error(payload?.msg || `OKX error code ${payload.code}`);
  }
  const byInstId = new Map<string, any>();
  const rows: any[] = Array.isArray(payload?.data) ? payload.data : [];
  for (const row of rows) {
    if (row?.instId) {
      byInstId.set(String(row.instId).toUpperCase(), row);
    }
  }
  cachedOkxTickers = { ts: Date.now(), byInstId };
  return byInstId;
}

export async function fetchOkxQuote(stock: StockIdentifier): Promise<StockQuote> {
  const instId = toOkxInstId(stock);
  if (!instId) throw new Error(`OKX does not support ${stock.symbol}`);
  const payload = await cryptoFetchJson<any>(
    `${OKX_HOST}/api/v5/market/ticker?instId=${encodeURIComponent(instId)}`,
    5500
  );
  if (payload?.code && payload.code !== '0') {
    throw new Error(payload?.msg || `OKX error ${payload.code}`);
  }
  const raw = Array.isArray(payload?.data) ? payload.data[0] : null;
  const quote = parseOkxTicker(raw, stock);
  if (!quote) throw new Error(`OKX returned empty quote for ${instId}`);
  return quote;
}

export async function fetchOkxBatchQuotes(
  stocks: StockIdentifier[]
): Promise<Record<string, StockQuote>> {
  const result: Record<string, StockQuote> = {};
  const mapped = stocks
    .map((stock) => ({ stock, instId: toOkxInstId(stock) }))
    .filter((entry): entry is { stock: StockIdentifier; instId: string } => Boolean(entry.instId));
  if (mapped.length === 0) return result;

  const byInstId = await fetchOkxAllSpotTickers();
  for (const { stock, instId } of mapped) {
    const raw = byInstId.get(instId.toUpperCase());
    if (!raw) continue;
    const q = parseOkxTicker(raw, stock);
    if (q) result[stock.id] = q;
  }
  return result;
}

export async function fetchOkxChart(
  stock: StockIdentifier,
  timeframe: Timeframe,
  intradayDepth: IntradayDepth = 'standard'
): Promise<StockChartResponse> {
  const instId = toOkxInstId(stock);
  if (!instId) throw new Error(`OKX does not support ${stock.symbol}`);
  const spec = mapTimeframeToOkx(timeframe, intradayDepth);
  const primaryLimit = Math.min(300, Math.max(1, spec.limit));

  const [candlesRes, tickerRes] = await Promise.allSettled([
    cryptoFetchJson<any>(
      `${OKX_HOST}/api/v5/market/candles?instId=${encodeURIComponent(
        instId
      )}&bar=${encodeURIComponent(spec.bar)}&limit=${primaryLimit}`,
      6500
    ),
    cryptoFetchJson<any>(
      `${OKX_HOST}/api/v5/market/ticker?instId=${encodeURIComponent(instId)}`,
      5000
    ),
  ]);

  if (candlesRes.status !== 'fulfilled') {
    throw candlesRes.reason;
  }
  const cPayload = candlesRes.value;
  if (cPayload?.code && cPayload.code !== '0') {
    throw new Error(cPayload?.msg || `OKX candles error ${cPayload.code}`);
  }

  let rawRows: any[] = Array.isArray(cPayload?.data) ? cPayload.data : [];
  if (spec.needsHistoryExtra && spec.needsHistoryExtra > 0 && rawRows.length >= 250) {
    let remaining = spec.needsHistoryExtra;
    let pages = 0;
    let cursorTs = Number(rawRows[rawRows.length - 1]?.[0]);

    while (remaining > 0 && pages < 17 && Number.isFinite(cursorTs) && cursorTs > 0) {
      const batch = Math.min(100, remaining);
      try {
        const extraPayload = await cryptoFetchJson<any>(
          `${OKX_HOST}/api/v5/market/history-candles?instId=${encodeURIComponent(
            instId
          )}&bar=${encodeURIComponent(spec.bar)}&after=${cursorTs}&limit=${batch}`,
          3500
        );
        if (extraPayload?.code && extraPayload.code !== '0') break;
        const pageRows: any[] = Array.isArray(extraPayload?.data) ? extraPayload.data : [];
        if (pageRows.length === 0) break;
        rawRows = [...rawRows, ...pageRows];
        const nextCursor = Number(pageRows[pageRows.length - 1]?.[0]);
        if (!Number.isFinite(nextCursor) || nextCursor >= cursorTs) break;
        cursorTs = nextCursor;
        remaining -= pageRows.length;
        pages += 1;
        if (pageRows.length < batch) break;
      } catch {
        break;
      }
    }
  }

  const candles = parseOkxCandles(rawRows, spec.isIntraday);
  if (candles.length === 0) {
    throw new Error(`No OKX candles for ${instId}`);
  }

  const tRaw =
    tickerRes.status === 'fulfilled' && Array.isArray(tickerRes.value?.data)
      ? tickerRes.value.data[0]
      : null;
  const quote =
    parseOkxTicker(tRaw, stock) ?? buildFallbackQuoteFromCandles(stock, candles, 'okx');
  quote.sparkline = candles.slice(-30).map((c) => c.close);

  return {
    stock: {
      ...stock,
      market: 'GLOBAL',
      exchange: 'CRYPTO',
      assetType: 'CRYPTO',
    },
    quote,
    timeframe,
    candles,
    provider: 'okx',
    isIntraday: spec.isIntraday,
    adjustment: 'raw',
  };
}

/**
 * Searches crypto assets using curated multi-language catalog + pair parsing +
 * live Binance ticker probe for newly listed / unlisted altcoins (e.g. ONDO, PENDLE, RENDER).
 */
export async function searchCryptoAssets(rawQuery: string): Promise<StockIdentifier[]> {
  const trimmed = String(rawQuery || '').trim();
  if (!trimmed) return [];

  const catalogHits = searchCryptoCatalog(trimmed, 8);
  const seen = new Set(catalogHits.map((s) => s.id));
  const results = [...catalogHits];

  const cleanUpper = trimmed
    .toUpperCase()
    .replace(/^(?:CRYPTO|BINANCE|OKX|COINBASE):/, '')
    .replace(/[-/_](USD|USDT|USDC)$/, '')
    .replace(/(USDT|USDC)$/, '')
    .replace(/\s+/g, '');

  const directPair = parseCryptoPair(trimmed);
  if (
    results.length === 0 &&
    !directPair &&
    /^[A-Z0-9]{2,10}$/.test(cleanUpper) &&
    cleanUpper !== 'USD'
  ) {
    try {
      const candidateSym = `${cleanUpper}USDT`;
      const probe = await fetchBinanceJson<any>(
        `/api/v3/ticker/24hr?symbol=${encodeURIComponent(candidateSym)}`,
        2400
      );
      if (probe && Number(probe.lastPrice) > 0) {
        const dynamicItem = buildCryptoIdentifier(cleanUpper, 'USD');
        if (!seen.has(dynamicItem.id)) {
          results.push(dynamicItem);
          seen.add(dynamicItem.id);
        }
      }
    } catch {
      // Check OKX cached tickers only if warm
      if (cachedOkxTickers) {
        const okxHit = cachedOkxTickers.byInstId.get(`${cleanUpper}-USDT`);
        if (okxHit) {
          const dynamicItem = buildCryptoIdentifier(cleanUpper, 'USD');
          if (!seen.has(dynamicItem.id)) {
            results.push(dynamicItem);
            seen.add(dynamicItem.id);
          }
        }
      }
    }
  }

  return results;
}

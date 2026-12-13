import {
  CRYPTO_CATALOG_MAP,
  isCryptoAsset,
  parseCryptoPair,
  roundAdaptivePrice,
} from '../shared/cryptoUtils';
import type {
  AppSettings,
  CandlePoint,
  CustomStockApiConfigSummary,
  DataSourceMode,
  IntradayDepth,
  LanguageCode,
  MarketCode,
  MarketDataProviderId,
  StockChartResponse,
  StockIdentifier,
  StockNewsItem,
  StockQuote,
  Timeframe,
} from '../shared/types';
import { normalizeIntradayDepth } from '../shared/timeframeUtils';
import {
  fetchBinanceBatchQuotes,
  fetchBinanceChart,
  fetchBinanceQuote,
  fetchOkxBatchQuotes,
  fetchOkxChart,
  fetchOkxQuote,
  searchCryptoAssets,
} from './cryptoService';
import {
  fetchCustomBatchQuotes,
  fetchCustomChart,
  fetchCustomQuote,
  HistoryUnsupportedError,
  searchCustomStocks,
  shouldFallbackOnCustomError,
} from './customApiService';
import { readCachedChart, writeCachedChart } from './historyCache';
import { logWarn } from './logger';
import {
  type BuiltinProviderId,
  buildAutoChartPlan,
  buildAutoQuotePlan,
  buildAutoQuoteProfilePlan,
  customProviderSupportsMarket,
  getCustomProfileHealthKey,
  getProviderEmaLatency,
  isCustomProfileInCooldown,
  isCustomProfileUsable,
  isEntitlementRestrictionError,
  isProviderInCooldown,
  recordProviderFailure,
  recordProviderSuccess,
} from './sourceRouter';
import { readCustomApiCollection, readSettings } from './storage';

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const SPARKLINE_CACHE_TTL_MS = 10 * 60 * 1000;
const sparklineCache = new Map<string, { ts: number; points: number[] }>();

const EASTMONEY_QUOTE_HOSTS = [
  'https://push2.eastmoney.com',
  'https://82.push2.eastmoney.com',
  'https://push2delay.eastmoney.com',
];
export const EASTMONEY_HIS_HOSTS = [
  'https://push2his.eastmoney.com',
  'https://82.push2his.eastmoney.com',
];
const EASTMONEY_UTS = [
  'fa5fd1943c7b386f172d6893dbfba10b',
  'bd1d9ddb04089700cf9c27f6f7426281',
];
const EASTMONEY_SEARCH_TOKEN = 'D43BF722C8E33BDC906FB84D85E326E8';

import { MARKET_INDICES, POPULAR_STOCKS } from './catalog';
export { MARKET_INDICES, POPULAR_STOCKS };

async function platformFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    // Use Electron's native Chromium net.fetch when inside Electron main process
    // so Windows system proxy, VPN, PAC scripts, and corporate proxies work automatically!
    const electronMod = require('electron');
    if (electronMod?.net?.fetch) {
      return (await electronMod.net.fetch(url, init as any)) as unknown as Response;
    }
  } catch {
    // Standalone Node.js environment fallback
  }
  return fetch(url, init);
}

async function fetchJson<T>(url: string, timeoutMs = 8000, extraHeaders?: Record<string, string>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await platformFetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json, text/plain, */*',
        ...extraHeaders,
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchText(
  url: string,
  timeoutMs = 6000,
  encoding: string = 'utf-8',
  extraHeaders?: Record<string, string>
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await platformFetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: '*/*',
        ...extraHeaders,
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    return new TextDecoder(encoding).decode(buf);
  } finally {
    clearTimeout(timer);
  }
}

async function fetchEastmoneyJson<T>(
  hosts: string[],
  buildPath: (ut: string) => string,
  timeoutMs = 5000,
  extraHeaders?: Record<string, string>
): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < hosts.length; i++) {
    const host = hosts[i];
    const ut = EASTMONEY_UTS[i % EASTMONEY_UTS.length];
    try {
      return await fetchJson<T>(`${host}${buildPath(ut)}`, timeoutMs, extraHeaders);
    } catch (err) {
      lastErr = err;
      logWarn('eastmoney', `Shard failover from ${host}`, err instanceof Error ? err.message : String(err));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('All Eastmoney hosts failed');
}

function toNum(v: unknown, fallback = 0): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return fallback;
}

function toOptionalNum(v: unknown): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && v.trim() !== '-') {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

function normalizeEastmoneyItem(item: Record<string, any>): StockIdentifier | null {
  const code = String(item.Code || '').trim();
  const name = String(item.Name || '').trim();
  const mktNum = String(item.MktNum || '').trim();
  const quoteId = String(item.QuoteID || `${mktNum}.${code}`).trim();
  const classify = String(item.Classify || '');
  const securityTypeName = String(item.SecurityTypeName || '');

  if (!code || !name) return null;
  // Filter out corporate bonds / options / odd notes unless explicitly needed
  if (classify === 'Bond' || securityTypeName.includes('债')) return null;

  let market: MarketCode = 'GLOBAL';
  let exchange = String(item.JYS || securityTypeName || 'GLOBAL');
  let yahooSymbol = code;
  let currency = 'USD';

  if (mktNum === '1') {
    market = 'SH';
    exchange = 'SSE';
    yahooSymbol = `${code}.SS`;
    currency = 'CNY';
  } else if (mktNum === '0') {
    if (code.startsWith('4') || code.startsWith('8') || code.startsWith('92')) {
      market = 'BJ';
      exchange = 'BSE';
      yahooSymbol = `${code}.BJ`;
    } else {
      market = 'SZ';
      exchange = 'SZSE';
      yahooSymbol = `${code}.SZ`;
    }
    currency = 'CNY';
  } else if (mktNum === '116' || mktNum === '128') {
    market = 'HK';
    exchange = 'HKEX';
    // Yahoo uses 4-digit HK symbols when leading zero can be dropped (e.g. 00700 -> 0700.HK, 09988 -> 9988.HK)
    const numeric = code.replace(/^0+/, '');
    yahooSymbol = `${numeric.padStart(4, '0')}.HK`;
    currency = 'HKD';
  } else if (mktNum === '105' || mktNum === '106' || mktNum === '107') {
    market = 'US';
    exchange = mktNum === '105' ? 'NASDAQ' : mktNum === '106' ? 'NYSE' : 'AMEX';
    yahooSymbol = code.replace('_', '-');
    currency = 'USD';
  } else if (mktNum === '100') {
    market = 'GLOBAL';
    exchange = 'INDEX';
    yahooSymbol = code;
    currency = 'USD';
  } else {
    return null;
  }

  return {
    id: `${market}:${code}`,
    symbol: code,
    yahooSymbol,
    eastmoneySecid: quoteId,
    name,
    market,
    exchange,
    currency,
    assetType: classify || 'EQUITY',
  };
}

function normalizeYahooSearchItem(item: Record<string, any>): StockIdentifier | null {
  const symbol = String(item.symbol || '').trim();
  const quoteType = String(item.quoteType || 'EQUITY');
  if (!symbol) return null;
  if (!['EQUITY', 'ETF', 'INDEX', 'CRYPTOCURRENCY', 'MUTUALFUND', 'FUTURE'].includes(quoteType)) {
    return null;
  }

  const name = String(item.shortname || item.longname || symbol).trim();
  const rawExch = String(item.exchDisp || item.exchange || 'GLOBAL');
  const isCrypto = quoteType === 'CRYPTOCURRENCY';
  const isFuture = quoteType === 'FUTURE' || /=F$/i.test(symbol);

  let market: MarketCode = 'GLOBAL';
  let cleanSymbol = symbol;
  let eastmoneySecid: string | undefined;
  let currency = String(item.currency || 'USD').trim() || 'USD';
  let exchange = rawExch;
  let assetType = quoteType;

  if (isCrypto) {
    market = 'GLOBAL';
    exchange = rawExch === 'GLOBAL' || rawExch === 'CCC' ? 'CRYPTO' : rawExch;
    assetType = 'CRYPTO';
  } else if (isFuture) {
    market = 'GLOBAL';
    exchange = rawExch === 'GLOBAL' ? 'COMMODITY' : rawExch;
    assetType = 'COMMODITY';
  } else if (symbol.endsWith('.SS')) {
    market = 'SH';
    cleanSymbol = symbol.replace(/\.SS$/, '');
    eastmoneySecid = `1.${cleanSymbol}`;
    currency = 'CNY';
  } else if (symbol.endsWith('.SZ')) {
    market = 'SZ';
    cleanSymbol = symbol.replace(/\.SZ$/, '');
    eastmoneySecid = `0.${cleanSymbol}`;
    currency = 'CNY';
  } else if (symbol.endsWith('.HK')) {
    market = 'HK';
    const raw = symbol.replace(/\.HK$/, '');
    cleanSymbol = raw.padStart(5, '0');
    eastmoneySecid = `116.${cleanSymbol}`;
    currency = 'HKD';
  } else if (
    ['NASDAQ', 'NYSE', 'AMEX', 'NMS', 'NYQ', 'NGM', 'NCM', 'PCX', 'BTS', 'ASE'].includes(
      rawExch.toUpperCase()
    ) ||
    (!symbol.includes('.') && !symbol.startsWith('^') && !symbol.includes('-') && !symbol.includes('='))
  ) {
    market = 'US';
    currency = 'USD';
    if (['NASDAQ', 'NMS', 'NGM', 'NCM'].includes(rawExch.toUpperCase())) {
      eastmoneySecid = `105.${symbol}`;
    } else if (['NYSE', 'NYQ'].includes(rawExch.toUpperCase())) {
      eastmoneySecid = `106.${symbol}`;
    } else if (['AMEX', 'ASE', 'PCX', 'BTS'].includes(rawExch.toUpperCase())) {
      eastmoneySecid = `107.${symbol}`;
    }
  } else if (symbol.endsWith('.T')) {
    market = 'JP';
    currency = 'JPY';
  } else if (symbol.endsWith('.KS') || symbol.endsWith('.KQ')) {
    market = 'KR';
    currency = 'KRW';
  } else if (symbol.endsWith('.TW') || symbol.endsWith('.TWO')) {
    market = 'TW';
    currency = 'TWD';
  } else if (symbol.endsWith('.L')) {
    market = 'UK';
    currency = 'GBp';
  } else if (
    symbol.endsWith('.PA') ||
    symbol.endsWith('.DE') ||
    symbol.endsWith('.AS') ||
    symbol.endsWith('.MI') ||
    symbol.endsWith('.MC') ||
    symbol.endsWith('.SW')
  ) {
    market = 'EU';
    currency = symbol.endsWith('.SW') ? 'CHF' : 'EUR';
  }

  return {
    id: `${market}:${cleanSymbol}`,
    symbol: cleanSymbol,
    yahooSymbol: symbol,
    eastmoneySecid,
    name,
    market,
    exchange,
    currency,
    assetType,
  };
}

async function searchEastmoney(query: string): Promise<StockIdentifier[]> {
  const url = `https://searchapi.eastmoney.com/api/suggest/get?input=${encodeURIComponent(
    query
  )}&type=14&token=${EASTMONEY_SEARCH_TOKEN}&count=15`;
  const data = await fetchJson<any>(url, 6000);
  const rows: any[] = data?.QuotationCodeTable?.Data || [];
  const results: StockIdentifier[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const norm = normalizeEastmoneyItem(row);
    if (norm && !seen.has(norm.id)) {
      seen.add(norm.id);
      results.push(norm);
    }
  }
  return results;
}

async function searchYahoo(query: string): Promise<StockIdentifier[]> {
  const hosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];
  let lastErr: unknown;
  for (const host of hosts) {
    try {
      const url = `https://${host}/v1/finance/search?q=${encodeURIComponent(
        query
      )}&quotesCount=14&newsCount=0&enableFuzzyQuery=true`;
      const data = await fetchJson<any>(url, 6000);
      const quotes: any[] = data?.quotes || [];
      const results: StockIdentifier[] = [];
      const seen = new Set<string>();
      for (const q of quotes) {
        const norm = normalizeYahooSearchItem(q);
        if (norm && !seen.has(norm.id)) {
          seen.add(norm.id);
          results.push(norm);
        }
      }
      return results;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

async function searchStocks(
  query: string,
  source: DataSourceMode = 'auto'
): Promise<StockIdentifier[]> {
  const trimmed = query.trim();
  if (!trimmed) return POPULAR_STOCKS;

  const usableProfiles = getOrderedUsableCustomProfiles();

  if (source === 'custom') {
    const orderedProfiles = orderProfilesByHealth(usableProfiles);
    let lastErr: unknown;
    for (const prof of orderedProfiles) {
      try {
        const customResults = await timedCustomProfileCall(prof, () =>
          searchCustomStocks(trimmed, undefined, prof.id)
        );
        if (customResults.length > 0) return customResults;
      } catch (err) {
        lastErr = err;
      }
    }
    if (orderedProfiles.length === 0) {
      try {
        const customResults = await searchCustomStocks(trimmed);
        if (customResults.length > 0) return customResults;
      } catch (err) {
        lastErr = err;
      }
    }
    const allowBuiltinFallback =
      orderedProfiles.length === 0
        ? shouldFallbackOnCustomError()
        : orderedProfiles.some((p) => shouldFallbackOnCustomError(p.id));
    if (!allowBuiltinFallback) {
      if (lastErr) throw lastErr;
      return [];
    }
  }

  const hasCJK = /[\u4e00-\u9fff]/.test(trimmed);

  if (source === 'eastmoney') {
    const [emRes, cryptoRes] = await Promise.allSettled([
      timedProviderCall('eastmoney', () => searchEastmoney(trimmed)),
      searchCryptoAssets(trimmed),
    ]);
    const emList = emRes.status === 'fulfilled' ? emRes.value : [];
    const cList = cryptoRes.status === 'fulfilled' ? cryptoRes.value : [];
    const combined = [...emList, ...cList];
    const seenIds = new Set<string>();
    return combined
      .filter((item) => {
        if (seenIds.has(item.id)) return false;
        seenIds.add(item.id);
        return true;
      })
      .slice(0, 18);
  }
  if (source === 'yahoo') {
    const [yhRes, cryptoRes] = await Promise.allSettled([
      timedProviderCall('yahoo', () => searchYahoo(trimmed)),
      searchCryptoAssets(trimmed),
    ]);
    const yhList = yhRes.status === 'fulfilled' ? yhRes.value : [];
    const cList = cryptoRes.status === 'fulfilled' ? cryptoRes.value : [];
    const seenIds = new Set<string>();
    return [...cList, ...yhList]
      .filter((item) => {
        if (seenIds.has(item.id)) return false;
        seenIds.add(item.id);
        return true;
      })
      .slice(0, 18);
  }

  // Smart Auto Search: query healthy sources + crypto catalog/exchange in parallel
  const yahooCooled = isProviderInCooldown('yahoo');
  const emCooled = isProviderInCooldown('eastmoney');
  const searchProfile =
    !hasCJK && !/^\d{5,6}$/.test(trimmed)
      ? usableProfiles.find(
          (p) =>
            !isCustomProfileInCooldown(p) &&
            (p.provider === 'finnhub' ||
              p.provider === 'twelvedata' ||
              p.provider === 'custom-http')
        )
      : undefined;

  const [emRes, yhRes, cryptoRes, customRes] = await Promise.allSettled([
    emCooled ? Promise.resolve([]) : timedProviderCall('eastmoney', () => searchEastmoney(trimmed)),
    yahooCooled ? Promise.resolve([]) : timedProviderCall('yahoo', () => searchYahoo(trimmed)),
    searchCryptoAssets(trimmed),
    searchProfile
      ? timedCustomProfileCall(searchProfile, () =>
          searchCustomStocks(trimmed, undefined, searchProfile.id)
        )
      : Promise.resolve([]),
  ]);

  let emList = emRes.status === 'fulfilled' ? emRes.value : [];
  let yhList = yhRes.status === 'fulfilled' ? yhRes.value : [];
  const cryptoList = cryptoRes.status === 'fulfilled' ? cryptoRes.value : [];
  const customList = customRes.status === 'fulfilled' ? customRes.value : [];

  // Last-resort probe if cooled source left zero hits
  if (emList.length === 0 && yhList.length === 0 && cryptoList.length === 0 && customList.length === 0) {
    if (yahooCooled) {
      try {
        yhList = await timedProviderCall('yahoo', () => searchYahoo(trimmed));
      } catch {
        // ignore
      }
    }
    if (emCooled && yhList.length === 0) {
      try {
        emList = await timedProviderCall('eastmoney', () => searchEastmoney(trimmed));
      } catch {
        // ignore
      }
    }
  }

  const merged: StockIdentifier[] = [];
  const mapById = new Map<string, StockIdentifier>();
  const isDirectCryptoQuery = Boolean(parseCryptoPair(trimmed));

  // Prioritize Eastmoney first for CJK / CN-HK digits, but promote direct crypto pairs or unambiguous CJK coin names (e.g. 比特币, 狗狗币)
  const orderedLists =
    isDirectCryptoQuery || (hasCJK && cryptoList.length > 0 && !/^\d{4,6}$/.test(trimmed))
      ? [cryptoList, yhList, emList, customList]
      : hasCJK || /^\d{5,6}$/.test(trimmed)
      ? [emList, cryptoList, yhList, customList]
      : [yhList, cryptoList, emList, customList];

  for (const list of orderedLists) {
    for (const item of list) {
      const existing = mapById.get(item.id);
      if (!existing) {
        mapById.set(item.id, item);
        merged.push(item);
      } else {
        // Enrich missing secid or preserve CRYPTO classification from crypto catalog
        if (!existing.eastmoneySecid && item.eastmoneySecid) {
          existing.eastmoneySecid = item.eastmoneySecid;
        }
        if (item.assetType === 'CRYPTO' && existing.assetType !== 'CRYPTO') {
          existing.assetType = 'CRYPTO';
          existing.exchange = 'CRYPTO';
        }
      }
    }
  }

  return merged.slice(0, 18);
}

export { searchStocks };

/** Parse Eastmoney date/time string like "2026-12-04" or "2026-12-04 09:30" into unix seconds */
function parseEastmoneyTimestamp(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed.includes(' ')) {
    const [datePart, timePart] = trimmed.split(' ');
    const [y, m, d] = datePart.split('-').map(Number);
    const [hh, mm] = timePart.split(':').map(Number);
    // Use local/UTC consistent unix timestamp (Lightweight Charts displays UTC time nicely when shifted or local)
    return Math.floor(Date.UTC(y, m - 1, d, hh, mm, 0) / 1000);
  }
  const [y, m, d] = trimmed.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d, 0, 0, 0) / 1000);
}

async function getEastmoneyQuote(
  stock: StockIdentifier,
  timeoutMs = 5000,
  singleHost = false
): Promise<StockQuote> {
  if (!stock.eastmoneySecid) {
    throw new Error(`No Eastmoney secid for ${stock.id}`);
  }
  const fields =
    'f43,f44,f45,f46,f47,f48,f57,f58,f59,f60,f116,f162,f167,f168,f169,f170,f171';
  const res = await fetchEastmoneyJson<any>(
    singleHost ? [EASTMONEY_QUOTE_HOSTS[0]] : EASTMONEY_QUOTE_HOSTS,
    (ut) =>
      `/api/qt/stock/get?ut=${ut}&fltt=2&invt=2&secid=${encodeURIComponent(
        stock.eastmoneySecid!
      )}&fields=${fields}`,
    timeoutMs
  );
  const d = res?.data;
  if (!d || (d.f43 === '-' && d.f60 === '-')) {
    throw new Error(`Eastmoney quote empty for ${stock.eastmoneySecid}`);
  }
  const prevClose = toNum(d.f60);
  const price = toOptionalNum(d.f43) ?? prevClose;
  const open = toOptionalNum(d.f46) ?? price;
  const high = toOptionalNum(d.f44) ?? price;
  const low = toOptionalNum(d.f45) ?? price;
  const change = toOptionalNum(d.f169) ?? Number((price - prevClose).toFixed(4));
  const changePercent =
    toOptionalNum(d.f170) ?? (prevClose > 0 ? Number(((change / prevClose) * 100).toFixed(2)) : 0);

  return {
    ...stock,
    name: stock.name || String(d.f58 || stock.symbol),
    price,
    prevClose,
    open,
    high,
    low,
    change,
    changePercent,
    volume: toNum(d.f47),
    amount: toOptionalNum(d.f48),
    marketCap: toOptionalNum(d.f116),
    peRatio: toOptionalNum(d.f162),
    pbRatio: toOptionalNum(d.f167),
    turnoverRate: toOptionalNum(d.f168),
    timestamp: Date.now(),
    provider: 'eastmoney',
  };
}

export function getYahooRangeAndInterval(
  timeframe: Timeframe,
  intradayDepth: IntradayDepth = 'standard'
): {
  range: string;
  interval: string;
  isIntraday: boolean;
} {
  const depth = normalizeIntradayDepth(intradayDepth);
  switch (timeframe) {
    case '1D':
      return { range: '1d', interval: '2m', isIntraday: true };
    case '5D':
      return { range: '5d', interval: '15m', isIntraday: true };
    case '15m':
      return {
        range: depth === 'max' ? '60d' : depth === 'extended' ? '1mo' : '5d',
        interval: '15m',
        isIntraday: true,
      };
    case '1H':
      return {
        range: depth === 'max' ? '1y' : depth === 'extended' ? '3mo' : '1mo',
        interval: '60m',
        isIntraday: true,
      };
    case 'DAY':
      return { range: '5y', interval: '1d', isIntraday: false };
    case 'WEEK':
      return { range: '10y', interval: '1wk', isIntraday: false };
    case 'MONTH':
      return { range: 'max', interval: '1mo', isIntraday: false };
    case '1M':
      return { range: '1mo', interval: '1d', isIntraday: false };
    case '3M':
      return { range: '3mo', interval: '1d', isIntraday: false };
    case '6M':
      return { range: '6mo', interval: '1d', isIntraday: false };
    case 'YTD':
      return { range: 'ytd', interval: '1d', isIntraday: false };
    case '1Y':
      return { range: '1y', interval: '1d', isIntraday: false };
    case '5Y':
      return { range: '5y', interval: '1wk', isIntraday: false };
    case 'MAX':
      return { range: 'max', interval: '1mo', isIntraday: false };
  }
}

async function fetchYahooChartRaw(
  yahooSymbol: string,
  range: string,
  interval: string
): Promise<any> {
  const hosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];
  let lastErr: unknown;
  for (const host of hosts) {
    try {
      const url = `https://${host}/v8/finance/chart/${encodeURIComponent(
        yahooSymbol
      )}?range=${range}&interval=${interval}&includePrePost=false`;
      const data = await fetchJson<any>(url, 8000);
      const result = data?.chart?.result?.[0];
      if (!result) {
        throw new Error(data?.chart?.error?.description || 'Empty Yahoo Finance chart response');
      }
      return result;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

export function roundCandlePrice(value: number): number {
  return roundAdaptivePrice(value, 4);
}

export function applyYahooForwardAdjustment(
  candle: { open: number; high: number; low: number; close: number },
  adjClose: number | null | undefined,
  isIntraday: boolean
): { open: number; high: number; low: number; close: number; scaled: boolean } {
  if (
    isIntraday ||
    typeof adjClose !== 'number' ||
    !Number.isFinite(adjClose) ||
    adjClose <= 0 ||
    candle.close <= 0
  ) {
    return {
      open: roundCandlePrice(candle.open),
      high: roundCandlePrice(Math.max(candle.high, candle.open, candle.close)),
      low: roundCandlePrice(Math.min(candle.low, candle.open, candle.close)),
      close: roundCandlePrice(candle.close),
      scaled: false,
    };
  }
  const ratio = adjClose / candle.close;
  if (!Number.isFinite(ratio) || ratio <= 0.01 || ratio > 5) {
    return {
      open: roundCandlePrice(candle.open),
      high: roundCandlePrice(Math.max(candle.high, candle.open, candle.close)),
      low: roundCandlePrice(Math.min(candle.low, candle.open, candle.close)),
      close: roundCandlePrice(candle.close),
      scaled: false,
    };
  }
  const open = roundCandlePrice(candle.open * ratio);
  const close = roundCandlePrice(adjClose);
  const high = roundCandlePrice(Math.max(candle.high * ratio, open, close));
  const low = roundCandlePrice(Math.min(candle.low * ratio, open, close));
  return { open, high, low, close, scaled: true };
}

function parseYahooResult(
  stock: StockIdentifier,
  result: any,
  timeframe: Timeframe,
  isIntraday: boolean
): StockChartResponse {
  const meta = result.meta || {};
  const timestamps: number[] = result.timestamp || [];
  const q = result.indicators?.quote?.[0] || {};
  const opens: Array<number | null> = q.open || [];
  const highs: Array<number | null> = q.high || [];
  const lows: Array<number | null> = q.low || [];
  const closes: Array<number | null> = q.close || [];
  const volumes: Array<number | null> = q.volume || [];
  const adjCloses: Array<number | null> = result.indicators?.adjclose?.[0]?.adjclose || [];
  const isCrypto = isCryptoAsset(stock) || String(meta.instrumentType || '').toUpperCase() === 'CRYPTOCURRENCY';

  const gmtoffset = typeof meta.gmtoffset === 'number' ? meta.gmtoffset : 0;
  const candles: CandlePoint[] = [];
  let lastTime = -1;
  let anyAdjScaled = false;

  for (let i = 0; i < timestamps.length; i++) {
    const close = closes[i];
    if (close === null || close === undefined || !Number.isFinite(close)) continue;
    const open = opens[i] ?? close;
    const high = highs[i] ?? Math.max(open, close);
    const low = lows[i] ?? Math.min(open, close);
    const volume = volumes[i] ?? 0;

    // Shift intraday timestamps by exchange timezone offset so Lightweight Charts UTC axis shows local exchange clock!
    const rawTs = timestamps[i];
    const ts = isIntraday ? rawTs + gmtoffset : Math.floor((rawTs + gmtoffset) / 86400) * 86400;
    if (ts <= lastTime) continue;
    lastTime = ts;

    const adj = applyYahooForwardAdjustment(
      { open, high, low, close },
      adjCloses[i],
      isIntraday || isCrypto
    );
    if (adj.scaled) anyAdjScaled = true;

    candles.push({
      time: ts,
      open: adj.open,
      high: adj.high,
      low: adj.low,
      close: adj.close,
      volume: volume <= 0 ? 0 : isCrypto && volume < 100 ? Number(volume.toFixed(4)) : Math.round(volume),
    });
  }

  const lastCandle = candles[candles.length - 1];
  const price = toOptionalNum(meta.regularMarketPrice) ?? lastCandle?.close ?? 0;

  // Yahoo v8 meta.chartPreviousClose is the close BEFORE the requested chart range (e.g. 3 months ago),
  // NOT yesterday's daily close! Derive accurate daily prevClose & daily change:
  const metaPct = toOptionalNum(meta.regularMarketChangePercent);
  let prevClose = toOptionalNum(meta.regularMarketPreviousClose) ?? toOptionalNum(meta.previousClose);
  if (prevClose === undefined) {
    if (isIntraday) {
      prevClose = toOptionalNum(meta.chartPreviousClose);
    } else if (metaPct !== undefined && Math.abs(1 + metaPct / 100) > 1e-6) {
      prevClose = roundCandlePrice(price / (1 + metaPct / 100));
    } else if (candles.length >= 2) {
      prevClose = candles[candles.length - 2].close;
    } else {
      prevClose = toOptionalNum(meta.chartPreviousClose) ?? price;
    }
  }
  const safePrevClose = prevClose ?? price;
  const change = roundCandlePrice(price - safePrevClose);
  const changePercent =
    metaPct !== undefined
      ? Number(metaPct.toFixed(2))
      : safePrevClose > 0
      ? Number(((change / safePrevClose) * 100).toFixed(2))
      : 0;

  const quote: StockQuote = {
    ...stock,
    name: stock.name || meta.shortName || meta.longName || stock.symbol,
    currency: stock.currency || meta.currency || 'USD',
    exchange: isCrypto ? 'CRYPTO' : stock.exchange || meta.fullExchangeName || meta.exchangeName || stock.market,
    assetType: isCrypto ? 'CRYPTO' : stock.assetType,
    price,
    prevClose: safePrevClose,
    open: toOptionalNum(meta.regularMarketOpen) ?? lastCandle?.open ?? price,
    high: toOptionalNum(meta.regularMarketDayHigh) ?? lastCandle?.high ?? price,
    low: toOptionalNum(meta.regularMarketDayLow) ?? lastCandle?.low ?? price,
    change,
    changePercent,
    volume: toOptionalNum(meta.regularMarketVolume) ?? lastCandle?.volume ?? 0,
    fiftyTwoWeekHigh: toOptionalNum(meta.fiftyTwoWeekHigh),
    fiftyTwoWeekLow: toOptionalNum(meta.fiftyTwoWeekLow),
    timestamp: Date.now(),
    provider: 'yahoo',
    sparkline: candles.slice(-30).map((c) => c.close),
  };

  return {
    stock: {
      ...stock,
      currency: quote.currency,
      name: quote.name,
      exchange: quote.exchange,
      assetType: quote.assetType,
    },
    quote,
    timeframe,
    candles,
    provider: 'yahoo',
    isIntraday,
    adjustment: isIntraday || isCrypto ? 'raw' : anyAdjScaled ? 'qfq' : 'adjusted',
  };
}

export function getEastmoneyKlineParams(
  timeframe: Timeframe,
  intradayDepth: IntradayDepth = 'standard'
): {
  klt: string;
  lmt: number;
  isIntraday: boolean;
} {
  const depth = normalizeIntradayDepth(intradayDepth);
  let klt = '101'; // daily
  let lmt = 120;
  let isIntraday = false;

  switch (timeframe) {
    case '15m':
      klt = '15';
      lmt = depth === 'max' ? 800 : depth === 'extended' ? 480 : 180;
      isIntraday = true;
      break;
    case '1H':
      klt = '60';
      lmt = depth === 'max' ? 800 : depth === 'extended' ? 400 : 180;
      isIntraday = true;
      break;
    case 'DAY':
      klt = '101';
      lmt = 1250;
      break;
    case 'WEEK':
      klt = '102'; // weekly
      lmt = 520;
      break;
    case 'MONTH':
      klt = '103'; // monthly
      lmt = 600;
      break;
    case '1M':
      klt = '101';
      lmt = 25;
      break;
    case '3M':
      klt = '101';
      lmt = 66;
      break;
    case '6M':
      klt = '101';
      lmt = 132;
      break;
    case 'YTD': {
      klt = '101';
      const now = new Date();
      const start = new Date(now.getFullYear(), 0, 1);
      lmt = Math.max(15, Math.ceil((now.getTime() - start.getTime()) / (86400 * 1000)));
      break;
    }
    case '1Y':
      klt = '101';
      lmt = 252;
      break;
    case '5Y':
      klt = '102'; // weekly
      lmt = 265;
      break;
    case 'MAX':
      klt = '103'; // monthly
      lmt = 400;
      break;
  }
  return { klt, lmt, isIntraday };
}

async function getEastmoneyChart(
  stock: StockIdentifier,
  timeframe: Timeframe,
  intradayDepth: IntradayDepth = 'standard'
): Promise<StockChartResponse> {
  if (!stock.eastmoneySecid) {
    throw new Error(`No Eastmoney secid for ${stock.id}`);
  }

  const quotePromise = getEastmoneyQuote(stock);

  if (timeframe === '1D' || timeframe === '5D') {
    const ndays = timeframe === '1D' ? 1 : 5;
    const [res, quote] = await Promise.all([
      fetchEastmoneyJson<any>(
        EASTMONEY_HIS_HOSTS,
        (ut) =>
          `/api/qt/stock/trends2/get?fields1=f1,f2,f3,f4,f5,f6,f7,f8,f9,f10,f11,f12,f13&fields2=f51,f52,f53,f54,f55,f56,f57,f58&ut=${ut}&ndays=${ndays}&secid=${encodeURIComponent(
            stock.eastmoneySecid!
          )}`,
        5500
      ),
      quotePromise,
    ]);
    const trends: string[] = res?.data?.trends || [];
    const candles: CandlePoint[] = [];
    let lastTs = -1;

    for (const row of trends) {
      const parts = row.split(',');
      if (parts.length < 6) continue;
      const ts = parseEastmoneyTimestamp(parts[0]);
      if (ts <= lastTs) continue;
      lastTs = ts;
      const open = toNum(parts[1]);
      const close = toNum(parts[2]);
      const high = toNum(parts[3], Math.max(open, close));
      const low = toNum(parts[4], Math.min(open, close));
      const volume = toNum(parts[5]);
      const avg = toOptionalNum(parts[7]);
      if (close <= 0) continue;
      candles.push({ time: ts, open, high, low, close, volume, avg });
    }

    if (candles.length === 0) {
      throw new Error(`Empty Eastmoney trends for ${stock.eastmoneySecid}`);
    }

    quote.sparkline = candles.slice(-30).map((c) => c.close);
    return {
      stock,
      quote,
      timeframe,
      candles,
      provider: 'eastmoney',
      isIntraday: true,
      adjustment: 'raw',
    };
  }

  // Historical K-line via HTTPS
  const { klt, lmt, isIntraday } = getEastmoneyKlineParams(timeframe, intradayDepth);

  const [res, quote] = await Promise.all([
    fetchEastmoneyJson<any>(
      EASTMONEY_HIS_HOSTS,
      (ut) =>
        `/api/qt/stock/kline/get?secid=${encodeURIComponent(
          stock.eastmoneySecid!
        )}&ut=${ut}&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61&klt=${klt}&fqt=1&end=20500101&lmt=${lmt}`,
      5500,
      { Referer: 'https://quote.eastmoney.com/' }
    ),
    quotePromise,
  ]);

  const klines: string[] = res?.data?.klines || [];
  const candles: CandlePoint[] = [];
  let lastTs = -1;

  for (const row of klines) {
    const parts = row.split(',');
    if (parts.length < 6) continue;
    const ts = parseEastmoneyTimestamp(parts[0]);
    if (ts <= lastTs) continue;
    lastTs = ts;
    // Eastmoney order: date, open, close, high, low, volume
    const open = toNum(parts[1]);
    const close = toNum(parts[2]);
    const high = toNum(parts[3]);
    const low = toNum(parts[4]);
    const volume = toNum(parts[5]);
    if (close <= 0) continue;
    candles.push({
      time: ts,
      open,
      high: Math.max(high, open, close),
      low: Math.min(low, open, close),
      close,
      volume,
    });
  }

  if (candles.length === 0) {
    throw new Error(`Empty Eastmoney klines for ${stock.eastmoneySecid}`);
  }

  quote.sparkline = candles.slice(-30).map((c) => c.close);
  return {
    stock,
    quote,
    timeframe,
    candles,
    provider: 'eastmoney',
    isIntraday,
    adjustment: isIntraday ? 'raw' : 'qfq',
  };
}

// ============================================================================
// TENCENT FINANCE FALLBACK ADAPTER (CN / HK / US Real-Time + QFQ Historical Bars)
// ============================================================================

export function formatTencentSymbol(stock: StockIdentifier): string | null {
  if (stock.symbol.startsWith('^') || stock.market === 'GLOBAL') return null;
  if (stock.market === 'SH') return `sh${stock.symbol.replace(/\.(SS|SH)$/i, '')}`;
  if (stock.market === 'SZ') return `sz${stock.symbol.replace(/\.SZ$/i, '')}`;
  if (stock.market === 'BJ') return `bj${stock.symbol.replace(/\.BJ$/i, '')}`;
  if (stock.market === 'HK') {
    const code = stock.symbol.replace(/\.HK$/i, '').padStart(5, '0');
    return `hk${code}`;
  }
  if (stock.market === 'US') {
    const sym = stock.symbol.replace(/\.US$/i, '').replace('-', '.');
    return `us${sym}`;
  }
  return null;
}

export function parseTencentQuoteLine(rawLine: string, stock: StockIdentifier): StockQuote | null {
  const m = rawLine.match(/v_[^=]+="([^"]+)"/);
  if (!m) return null;
  const parts = m[1].split('~');
  if (parts.length < 35) return null;

  const price = toOptionalNum(parts[3]);
  const prevClose = toNum(parts[4], price ?? 0);
  if (price === undefined || price <= 0) return null;

  const open = toOptionalNum(parts[5]) ?? price;
  const high = toOptionalNum(parts[33]) ?? price;
  const low = toOptionalNum(parts[34]) ?? price;
  const change = toOptionalNum(parts[31]) ?? Number((price - prevClose).toFixed(4));
  const changePercent =
    toOptionalNum(parts[32]) ?? (prevClose > 0 ? Number(((change / prevClose) * 100).toFixed(2)) : 0);

  const volumeRaw = toNum(parts[36] || parts[6], 0);
  const volume =
    stock.market === 'SH' || stock.market === 'SZ' || stock.market === 'BJ'
      ? volumeRaw * 100
      : volumeRaw;

  const turnoverRate = toOptionalNum(parts[38]);
  const peRatio = toOptionalNum(parts[39]);
  const pbRatio = toOptionalNum(parts[46]);
  const capHundredsMil = toOptionalNum(parts[45]);
  const marketCap =
    capHundredsMil !== undefined && capHundredsMil > 0 ? capHundredsMil * 1e8 : undefined;

  return {
    ...stock,
    name: stock.name || String(parts[1] || stock.symbol).trim(),
    price,
    prevClose,
    open: open > 0 ? open : price,
    high: Math.max(high, open > 0 ? open : price, price),
    low: low > 0 ? Math.min(low, open > 0 ? open : price, price) : price,
    change,
    changePercent,
    volume,
    peRatio,
    pbRatio,
    turnoverRate,
    marketCap,
    timestamp: Date.now(),
    provider: 'tencent',
  };
}

export function parseTencentKlineResponse(
  json: any,
  tencentSym: string
): { candles: CandlePoint[]; isIntraday: boolean } {
  const symNode = json?.data?.[tencentSym];
  if (!symNode) return { candles: [], isIntraday: false };

  // Intraday minute query response
  if (Array.isArray(symNode?.data?.data)) {
    const rawDate = String(symNode.data.date || new Date().toISOString().slice(0, 10)).replace(
      /-/g,
      ''
    );
    const y = Number(rawDate.slice(0, 4));
    const mo = Number(rawDate.slice(4, 6));
    const da = Number(rawDate.slice(6, 8));
    const candles: CandlePoint[] = [];
    let lastTs = -1;
    let prevPrice = 0;

    for (const row of symNode.data.data as string[]) {
      const segs = String(row || '').trim().split(/\s+/);
      if (segs.length < 2) continue;
      const hhmm = segs[0];
      const hh = Number(hhmm.slice(0, 2));
      const mm = Number(hhmm.slice(2, 4));
      const px = toNum(segs[1]);
      const vol = toNum(segs[2], 0);
      if (!Number.isFinite(y) || !Number.isFinite(hh) || px <= 0) continue;
      const ts = Math.floor(Date.UTC(y, mo - 1, da, hh, mm, 0) / 1000);
      if (ts <= lastTs) continue;
      lastTs = ts;
      const open = prevPrice > 0 ? prevPrice : px;
      prevPrice = px;
      candles.push({
        time: ts,
        open,
        high: Math.max(open, px),
        low: Math.min(open, px),
        close: px,
        volume: vol,
      });
    }
    if (candles.length > 0) return { candles, isIntraday: true };
  }

  // Daily / Weekly / Monthly QFQ K-lines
  const barArray: any[] =
    symNode.qfqday ||
    symNode.day ||
    symNode.qfqweek ||
    symNode.week ||
    symNode.qfqmonth ||
    symNode.month ||
    [];

  const candles: CandlePoint[] = [];
  let lastTs = -1;
  for (const row of barArray) {
    if (!Array.isArray(row) || row.length < 5) continue;
    const ts = parseEastmoneyTimestamp(String(row[0]));
    if (!Number.isFinite(ts) || ts <= lastTs) continue;
    lastTs = ts;
    const open = toNum(row[1]);
    const close = toNum(row[2]);
    const high = toNum(row[3], Math.max(open, close));
    const low = toNum(row[4], Math.min(open, close));
    const volume = toNum(row[5], 0);
    if (close <= 0) continue;
    candles.push({
      time: ts,
      open: open > 0 ? open : close,
      high: Math.max(high, open > 0 ? open : close, close),
      low: low > 0 ? Math.min(low, open > 0 ? open : close, close) : close,
      close,
      volume,
    });
  }

  return { candles, isIntraday: false };
}

async function getTencentQuote(stock: StockIdentifier): Promise<StockQuote> {
  const sym = formatTencentSymbol(stock);
  if (!sym) throw new Error(`Tencent Finance does not support ${stock.id}`);
  const text = await fetchText(`https://qt.gtimg.cn/q=${encodeURIComponent(sym)}`, 5000, 'gb18030');
  const parsed = parseTencentQuoteLine(text, stock);
  if (!parsed) throw new Error(`Tencent quote unavailable for ${sym}`);
  return parsed;
}

async function getTencentBatchQuotes(
  stocks: StockIdentifier[]
): Promise<Record<string, StockQuote>> {
  const mapByTc = new Map<string, StockIdentifier>();
  for (const s of stocks) {
    const sym = formatTencentSymbol(s);
    if (sym) mapByTc.set(sym, s);
  }
  const quotes: Record<string, StockQuote> = {};
  if (mapByTc.size === 0) return quotes;

  const syms = [...mapByTc.keys()].join(',');
  const text = await fetchText(`https://qt.gtimg.cn/q=${encodeURIComponent(syms)}`, 5500, 'gb18030');
  for (const line of text.split(';')) {
    const keyMatch = line.match(/v_([^=]+)=/);
    if (!keyMatch) continue;
    const st = mapByTc.get(keyMatch[1].trim());
    if (!st) continue;
    const q = parseTencentQuoteLine(line, st);
    if (q) quotes[st.id] = q;
  }
  return quotes;
}

export function getTencentKlineParams(timeframe: Timeframe): {
  unit: 'day' | 'week' | 'month';
  lmt: number;
} {
  let unit: 'day' | 'week' | 'month' = 'day';
  let lmt = 120;
  if (timeframe === '5D' || timeframe === '15m' || timeframe === '1H') {
    unit = 'day';
    lmt = 20;
  } else if (timeframe === 'DAY') {
    unit = 'day';
    lmt = 1250;
  } else if (timeframe === 'WEEK') {
    unit = 'week';
    lmt = 520;
  } else if (timeframe === 'MONTH') {
    unit = 'month';
    lmt = 400;
  } else if (timeframe === '1M') {
    lmt = 25;
  } else if (timeframe === '3M') {
    lmt = 66;
  } else if (timeframe === '6M') {
    lmt = 132;
  } else if (timeframe === 'YTD' || timeframe === '1Y') {
    lmt = 252;
  } else if (timeframe === '5Y') {
    unit = 'week';
    lmt = 265;
  } else if (timeframe === 'MAX') {
    unit = 'month';
    lmt = 360;
  }
  return { unit, lmt };
}

async function getTencentChart(
  stock: StockIdentifier,
  timeframe: Timeframe
): Promise<StockChartResponse> {
  const sym = formatTencentSymbol(stock);
  if (!sym) throw new Error(`Tencent Finance does not support ${stock.id}`);

  let url: string;
  if (timeframe === '1D') {
    url = `https://web.ifzq.gtimg.cn/appstock/app/minute/query?code=${encodeURIComponent(sym)}`;
  } else {
    const { unit, lmt } = getTencentKlineParams(timeframe);
    url = `https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param=${encodeURIComponent(
      `${sym},${unit},,,${lmt},qfq`
    )}`;
  }

  const [json, quote] = await Promise.all([
    fetchJson<any>(url, 5500),
    getTencentQuote(stock),
  ]);
  const { candles, isIntraday } = parseTencentKlineResponse(json, sym);
  if (candles.length === 0) {
    throw new Error(`Empty Tencent klines for ${sym}`);
  }

  quote.sparkline = candles.slice(-30).map((c) => c.close);
  return {
    stock,
    quote,
    timeframe,
    candles,
    provider: 'tencent',
    isIntraday,
    adjustment: isIntraday ? 'raw' : 'qfq',
  };
}

async function timedProviderCall<T>(
  provider: MarketDataProviderId,
  fn: () => Promise<T>
): Promise<T> {
  const startedAt = Date.now();
  try {
    const result = await fn();
    recordProviderSuccess(provider, Date.now() - startedAt);
    return result;
  } catch (err) {
    const kind = recordProviderFailure(provider, err);
    if (kind !== 'entitlement' && kind !== 'not-found') {
      logWarn(
        'stockService',
        `Provider ${provider} failed (${kind})`,
        err instanceof Error ? err.message : String(err)
      );
    }
    throw err;
  }
}

function getOrderedUsableCustomProfiles(): CustomStockApiConfigSummary[] {
  return readCustomApiCollection().profiles.filter((p) => isCustomProfileUsable(p));
}

function filterCompatibleCustomProfiles(
  profiles: CustomStockApiConfigSummary[],
  stock: StockIdentifier
): CustomStockApiConfigSummary[] {
  const isIndex = stock.symbol.startsWith('^') || stock.assetType === 'INDEX';
  return profiles.filter(
    (p) =>
      customProviderSupportsMarket(p.provider, stock.market, stock) &&
      (!isIndex || p.provider === 'custom-http')
  );
}

function orderProfilesByHealth(
  profiles: CustomStockApiConfigSummary[],
  now = Date.now()
): CustomStockApiConfigSummary[] {
  const healthy: CustomStockApiConfigSummary[] = [];
  const cooled: CustomStockApiConfigSummary[] = [];
  for (const p of profiles) {
    if (isCustomProfileInCooldown(p, now)) {
      cooled.push(p);
    } else {
      healthy.push(p);
    }
  }
  return [...healthy, ...cooled];
}

async function timedCustomProfileCall<T>(
  profile: Pick<CustomStockApiConfigSummary, 'id' | 'name' | 'provider'>,
  fn: () => Promise<T>
): Promise<T> {
  const healthKey = getCustomProfileHealthKey(profile);
  const startedAt = Date.now();
  try {
    const result = await fn();
    recordProviderSuccess(healthKey, Date.now() - startedAt);
    return result;
  } catch (err) {
    const kind = recordProviderFailure(healthKey, err);
    if (kind !== 'entitlement' && kind !== 'not-found') {
      logWarn(
        'stockService',
        `Custom API ${profile.name} (${profile.provider}) failed (${kind})`,
        err instanceof Error ? err.message : String(err)
      );
    }
    throw err;
  }
}

function mergeLiveQuoteIntoChart(
  base: StockChartResponse,
  liveQuote: StockQuote
): StockChartResponse {
  if (!liveQuote || !Number.isFinite(liveQuote.price) || liveQuote.price <= 0) {
    return base;
  }

  const mergedQuote: StockQuote = {
    ...base.quote,
    ...liveQuote,
    name: liveQuote.name || base.quote.name,
    currency: liveQuote.currency || base.quote.currency,
    exchange: liveQuote.exchange || base.quote.exchange,
    volume: liveQuote.volume && liveQuote.volume > 0 ? liveQuote.volume : base.quote.volume,
    amount: liveQuote.amount ?? base.quote.amount,
    marketCap: liveQuote.marketCap ?? base.quote.marketCap,
    peRatio: liveQuote.peRatio ?? base.quote.peRatio,
    pbRatio: liveQuote.pbRatio ?? base.quote.pbRatio,
    turnoverRate: liveQuote.turnoverRate ?? base.quote.turnoverRate,
    fiftyTwoWeekHigh: liveQuote.fiftyTwoWeekHigh ?? base.quote.fiftyTwoWeekHigh,
    fiftyTwoWeekLow: liveQuote.fiftyTwoWeekLow ?? base.quote.fiftyTwoWeekLow,
    sparkline: liveQuote.sparkline ?? base.quote.sparkline,
    provider: liveQuote.provider,
    fromCache: false,
  };

  const currencyCompatible =
    !liveQuote.currency ||
    !base.quote.currency ||
    liveQuote.currency.toUpperCase() === base.quote.currency.toUpperCase();

  const isCrypto = isCryptoAsset(base.stock);
  const maxGapRatio = isCrypto ? 0.5 : 0.15;

  const nextCandles = base.candles.map((c) => ({ ...c }));
  if (currencyCompatible && nextCandles.length > 0) {
    const last = nextCandles[nextCandles.length - 1];
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      Math.abs(nowSec - last.time) <= 7 * 86400 &&
      last.close > 0 &&
      Math.abs(liveQuote.price - last.close) / last.close < maxGapRatio
    ) {
      last.close = roundAdaptivePrice(liveQuote.price, 4);
      last.high = roundAdaptivePrice(Math.max(last.high, last.close), 4);
      last.low = roundAdaptivePrice(Math.min(last.low, last.close), 4);
    }
  }

  return {
    ...base,
    quote: mergedQuote,
    candles: nextCandles,
    provider: liveQuote.provider,
    historyProvider: base.historyProvider ?? base.provider,
    hybridMerged: true,
  };
}

function isBuiltinProviderId(p: MarketDataProviderId): p is BuiltinProviderId {
  return (
    p === 'eastmoney' ||
    p === 'tencent' ||
    p === 'yahoo' ||
    p === 'binance' ||
    p === 'okx'
  );
}

async function trySingleBuiltinChart(
  provider: BuiltinProviderId,
  stock: StockIdentifier,
  timeframe: Timeframe,
  enrichWithEastmoney: boolean,
  intradayDepth: IntradayDepth = 'standard'
): Promise<StockChartResponse> {
  if (provider === 'eastmoney') {
    return timedProviderCall('eastmoney', () => getEastmoneyChart(stock, timeframe, intradayDepth));
  }
  if (provider === 'tencent') {
    return timedProviderCall('tencent', () => getTencentChart(stock, timeframe));
  }
  if (provider === 'binance') {
    return timedProviderCall('binance', () => fetchBinanceChart(stock, timeframe, intradayDepth));
  }
  if (provider === 'okx') {
    return timedProviderCall('okx', () => fetchOkxChart(stock, timeframe, intradayDepth));
  }

  const parsed = await timedProviderCall('yahoo', async () => {
    const { range, interval, isIntraday } = getYahooRangeAndInterval(timeframe, intradayDepth);
    const result = await fetchYahooChartRaw(stock.yahooSymbol, range, interval);
    return parseYahooResult(stock, result, timeframe, isIntraday);
  });

  if (
    stock.eastmoneySecid &&
    enrichWithEastmoney &&
    !isProviderInCooldown('eastmoney') &&
    (getProviderEmaLatency('eastmoney') ?? 0) < 2000
  ) {
    try {
      const emQuote = await timedProviderCall('eastmoney', () =>
        getEastmoneyQuote(stock, 2000, true)
      );
      if (parsed.quote.prevClose <= 0 && emQuote.prevClose > 0) {
        parsed.quote.prevClose = emQuote.prevClose;
        parsed.quote.change = emQuote.change;
        parsed.quote.changePercent = emQuote.changePercent;
      }
      parsed.quote.marketCap = parsed.quote.marketCap ?? emQuote.marketCap;
      parsed.quote.peRatio = parsed.quote.peRatio ?? emQuote.peRatio;
      parsed.quote.pbRatio = parsed.quote.pbRatio ?? emQuote.pbRatio;
      parsed.quote.turnoverRate = parsed.quote.turnoverRate ?? emQuote.turnoverRate;
      parsed.quote.amount = parsed.quote.amount ?? emQuote.amount;
    } catch {
      // Optional enrichment failure is fine
    }
  }
  return parsed;
}

async function fetchBuiltinChartData(
  stock: StockIdentifier,
  timeframe: Timeframe,
  source: Exclude<DataSourceMode, 'custom'> = 'auto',
  preferredOrder?: BuiltinProviderId[],
  intradayDepth: IntradayDepth = 'standard'
): Promise<StockChartResponse> {
  let order: BuiltinProviderId[];
  const crypto = isCryptoAsset(stock);
  if (source === 'eastmoney') {
    if (crypto) {
      order = ['binance', 'okx', 'yahoo'];
    } else {
      order = stock.eastmoneySecid ? ['eastmoney', 'tencent', 'yahoo'] : ['tencent', 'yahoo'];
    }
  } else if (source === 'yahoo') {
    if (crypto) {
      order = ['yahoo', 'binance', 'okx'];
    } else {
      order = stock.eastmoneySecid ? ['yahoo', 'eastmoney', 'tencent'] : ['yahoo', 'tencent'];
    }
  } else if (preferredOrder && preferredOrder.length > 0) {
    order = preferredOrder;
  } else {
    order = buildAutoChartPlan(stock, null, Date.now(), timeframe).chartCandidates.filter(
      isBuiltinProviderId
    );
  }

  let lastErr: unknown;
  for (const provider of order) {
    if (provider === 'eastmoney' && !stock.eastmoneySecid) continue;
    if (provider === 'tencent' && !formatTencentSymbol(stock)) continue;
    try {
      return await trySingleBuiltinChart(
        provider,
        stock,
        timeframe,
        source === 'auto',
        intradayDepth
      );
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error
    ? lastErr
    : new Error(`Failed to fetch chart data for ${stock.symbol}`);
}

function getProviderCacheBucket(
  provider: MarketDataProviderId,
  customProfileId?: string
): string {
  if (isBuiltinProviderId(provider)) {
    return `builtin-${provider}`;
  }
  return customProfileId ? `custom-${provider}-${customProfileId}` : `custom-${provider}`;
}

export async function getChartData(
  stock: StockIdentifier,
  timeframe: Timeframe,
  source: DataSourceMode = 'auto',
  forceRefresh = false,
  cacheSettings?: Pick<
    AppSettings,
    | 'historyCacheEnabled'
    | 'historyCacheTtlHours'
    | 'historyCacheIntradayMin'
    | 'historyCacheMaxMb'
    | 'intradayDepth'
  >
): Promise<StockChartResponse> {
  const cacheActive = cacheSettings?.historyCacheEnabled === true;
  const intradayDepth: IntradayDepth = normalizeIntradayDepth(
    cacheSettings?.intradayDepth ?? readSettings().intradayDepth
  );
  const usableProfiles = getOrderedUsableCustomProfiles();
  const orderedCustomProfiles = orderProfilesByHealth(usableProfiles);
  const customAllowFallback =
    orderedCustomProfiles.length === 0
      ? shouldFallbackOnCustomError()
      : orderedCustomProfiles.some((p) => shouldFallbackOnCustomError(p.id));
  const compatibleCustomProfiles = filterCompatibleCustomProfiles(orderedCustomProfiles, stock);
  const customTargetProfiles =
    compatibleCustomProfiles.length > 0 || customAllowFallback
      ? compatibleCustomProfiles
      : orderedCustomProfiles;
  const fullCustomProfiles = customTargetProfiles.filter(
    (p) => p.historyCapability !== 'quote-only'
  );
  const quoteOnlyCustomProfiles = customTargetProfiles.filter(
    (p) => p.historyCapability === 'quote-only'
  );
  const autoPlan =
    source === 'auto' ? buildAutoChartPlan(stock, usableProfiles, Date.now(), timeframe) : null;
  const builtinAutoOrder = buildAutoChartPlan(stock, null, Date.now(), timeframe).chartCandidates.filter(
    isBuiltinProviderId
  );

  const primaryCacheTargets: Array<{ bucket: string; expectedProvider?: MarketDataProviderId }> = [];
  if (source === 'eastmoney') {
    if (isCryptoAsset(stock)) {
      const bp = builtinAutoOrder[0] || 'binance';
      primaryCacheTargets.push({ bucket: getProviderCacheBucket(bp), expectedProvider: bp });
    } else {
      primaryCacheTargets.push({ bucket: 'builtin-eastmoney', expectedProvider: 'eastmoney' });
    }
  } else if (source === 'yahoo') {
    primaryCacheTargets.push({ bucket: 'builtin-yahoo', expectedProvider: 'yahoo' });
  } else if (source === 'custom') {
    if (fullCustomProfiles.length > 0) {
      for (const p of fullCustomProfiles) {
        primaryCacheTargets.push({
          bucket: getProviderCacheBucket(p.provider, p.id),
          expectedProvider: p.provider,
        });
      }
    } else if (quoteOnlyCustomProfiles.length > 0 || (usableProfiles.length > 0 && customAllowFallback)) {
      const bp = builtinAutoOrder[0] || 'yahoo';
      primaryCacheTargets.push({ bucket: getProviderCacheBucket(bp), expectedProvider: bp });
    } else {
      primaryCacheTargets.push({ bucket: 'custom' });
    }
  } else if (source === 'auto') {
    if (autoPlan && autoPlan.customChartProfiles.length > 0) {
      for (const p of autoPlan.customChartProfiles) {
        primaryCacheTargets.push({
          bucket: getProviderCacheBucket(p.provider, p.id),
          expectedProvider: p.provider,
        });
      }
    } else {
      const bp =
        (autoPlan?.chartCandidates.find(isBuiltinProviderId) ?? builtinAutoOrder[0]) || 'yahoo';
      primaryCacheTargets.push({ bucket: getProviderCacheBucket(bp), expectedProvider: bp });
    }
  }

  const checkedBuckets = new Set<string>();
  const readCacheWithFallback = (allowStale = false) => {
    for (const target of primaryCacheTargets) {
      checkedBuckets.add(target.bucket);
      const hit = readCachedChart({
        stockId: stock.id,
        timeframe,
        sourceBucket: target.bucket,
        intradayDepth,
        expectedProvider: target.expectedProvider,
        settings: cacheSettings,
        allowStale,
      });
      if (hit) return hit;
    }

    if (allowStale) {
      for (const bp of builtinAutoOrder) {
        const bBucket = getProviderCacheBucket(bp);
        if (checkedBuckets.has(bBucket)) continue;
        const hit = readCachedChart({
          stockId: stock.id,
          timeframe,
          sourceBucket: bBucket,
          intradayDepth,
          expectedProvider: bp,
          settings: cacheSettings,
          allowStale: true,
        });
        if (hit) return hit;
      }
      // Backward compatibility fallback for pre-v1.2.2 'builtin' stale entries during offline outages
      return readCachedChart({
        stockId: stock.id,
        timeframe,
        sourceBucket: 'builtin',
        intradayDepth,
        settings: cacheSettings,
        allowStale: true,
      });
    }
    return null;
  };

  if (cacheActive && !forceRefresh) {
    const cached = readCacheWithFallback(false);
    if (cached) {
      const overlayCandidates =
        source === 'custom' && fullCustomProfiles.length === 0
          ? quoteOnlyCustomProfiles
          : source === 'auto' &&
              autoPlan?.enrichQuoteWithCustom &&
              autoPlan.customChartProfiles.length === 0
            ? autoPlan.quoteOnlyProfiles
            : [];

      for (const qProf of overlayCandidates) {
        if (isCustomProfileInCooldown(qProf)) continue;
        try {
          const liveQ = await timedCustomProfileCall(qProf, () =>
            fetchCustomQuote(stock, undefined, qProf.id)
          );
          return {
            ...mergeLiveQuoteIntoChart(cached.response, liveQ),
            fromCache: true,
            cachedAt: cached.cachedAt,
            cacheStale: false,
          };
        } catch {
          // Try next healthy quote-only custom profile or fall back to cached response
        }
      }

      return {
        ...cached.response,
        fromCache: true,
        cachedAt: cached.cachedAt,
        cacheStale: false,
        quote: {
          ...cached.response.quote,
          fromCache: true,
        },
      };
    }
  }

  const saveBaseChartToCache = (chart: StockChartResponse) => {
    if (!cacheActive || chart.candles.length === 0) return;
    const baseProv = chart.historyProvider ?? chart.provider;
    const bucketProfileId = chart.historyProvider ? undefined : chart.customProfileId;
    writeCachedChart({
      stockId: stock.id,
      timeframe,
      sourceBucket: getProviderCacheBucket(baseProv, bucketProfileId),
      intradayDepth,
      response: chart,
      settings: cacheSettings,
    });
  };

  const fetchLive = async (): Promise<StockChartResponse> => {
    if (source === 'custom') {
      let capturedLiveQuote: StockQuote | undefined;
      let lastErr: unknown;

      for (const prof of customTargetProfiles) {
        try {
          const res = await timedCustomProfileCall(prof, () =>
            fetchCustomChart(stock, timeframe, undefined, prof.id, intradayDepth)
          );
          saveBaseChartToCache(res);
          return res;
        } catch (err) {
          if (err instanceof HistoryUnsupportedError || isEntitlementRestrictionError(err)) {
            if (err instanceof HistoryUnsupportedError && err.liveQuote && !capturedLiveQuote) {
              capturedLiveQuote = err.liveQuote;
              recordProviderSuccess(getCustomProfileHealthKey(prof), 120);
            }
            continue;
          }
          lastErr = err;
        }
      }

      if (capturedLiveQuote) {
        const builtinChart = await fetchBuiltinChartData(
          stock,
          timeframe,
          'auto',
          builtinAutoOrder,
          intradayDepth
        );
        saveBaseChartToCache(builtinChart);
        return mergeLiveQuoteIntoChart(builtinChart, capturedLiveQuote);
      }

      if (orderedCustomProfiles.length === 0) {
        try {
          const res = await fetchCustomChart(stock, timeframe, undefined, undefined, intradayDepth);
          saveBaseChartToCache(res);
          return res;
        } catch (err) {
          lastErr = err;
        }
      }

      if (!customAllowFallback) {
        throw lastErr instanceof Error
          ? lastErr
          : new Error(`Failed to fetch chart data for ${stock.symbol}`);
      }
      const fallbackChart = await fetchBuiltinChartData(
        stock,
        timeframe,
        'auto',
        builtinAutoOrder,
        intradayDepth
      );
      saveBaseChartToCache(fallbackChart);
      return fallbackChart;
    }

    if (source === 'auto') {
      const plan = autoPlan ?? buildAutoChartPlan(stock, usableProfiles);
      let baseChart: StockChartResponse | null = null;
      let capturedLiveQuote: StockQuote | undefined;
      let lastErr: unknown;

      for (const step of plan.steps) {
        if (step.kind === 'builtin') {
          if (step.provider === 'eastmoney' && !stock.eastmoneySecid) continue;
          if (step.provider === 'tencent' && !formatTencentSymbol(stock)) continue;
          try {
            baseChart = await trySingleBuiltinChart(
              step.provider,
              stock,
              timeframe,
              true,
              intradayDepth
            );
            break;
          } catch (err) {
            lastErr = err;
          }
        } else {
          try {
            baseChart = await timedCustomProfileCall(step.profile, () =>
              fetchCustomChart(stock, timeframe, undefined, step.profile.id, intradayDepth)
            );
            break;
          } catch (err) {
            if (err instanceof HistoryUnsupportedError || isEntitlementRestrictionError(err)) {
              if (err instanceof HistoryUnsupportedError && err.liveQuote && !capturedLiveQuote) {
                capturedLiveQuote = err.liveQuote;
                recordProviderSuccess(getCustomProfileHealthKey(step.profile), 120);
              }
              continue;
            }
            lastErr = err;
          }
        }
      }

      if (!baseChart) {
        throw lastErr instanceof Error
          ? lastErr
          : new Error(`Failed to fetch chart data for ${stock.symbol}`);
      }

      saveBaseChartToCache(baseChart);

      if (capturedLiveQuote) {
        return mergeLiveQuoteIntoChart(baseChart, capturedLiveQuote);
      }

      if (!baseChart.customProfileId && plan.enrichQuoteWithCustom && plan.quoteOnlyProfiles.length > 0) {
        for (const qProf of plan.quoteOnlyProfiles) {
          if (isCustomProfileInCooldown(qProf)) continue;
          try {
            const liveQ = await timedCustomProfileCall(qProf, () =>
              fetchCustomQuote(stock, undefined, qProf.id)
            );
            return mergeLiveQuoteIntoChart(baseChart, liveQ);
          } catch {
            // Try next quote-only profile or return built-in chart cleanly
          }
        }
      }

      return baseChart;
    }

    const explicitChart = await fetchBuiltinChartData(
      stock,
      timeframe,
      source,
      undefined,
      intradayDepth
    );
    saveBaseChartToCache(explicitChart);
    return explicitChart;
  };

  try {
    const fresh = await fetchLive();
    return {
      ...fresh,
      fromCache: false,
      cacheStale: false,
    };
  } catch (err) {
    if (cacheActive) {
      const stale = readCacheWithFallback(true);
      if (stale) {
        return {
          ...stale.response,
          fromCache: true,
          cachedAt: stale.cachedAt,
          cacheStale: true,
          quote: {
            ...stale.response.quote,
            fromCache: true,
          },
        };
      }
    }
    throw err;
  }
}

export async function getQuote(
  stock: StockIdentifier,
  source: DataSourceMode = 'auto'
): Promise<StockQuote> {
  const usableProfiles = getOrderedUsableCustomProfiles();

  const tryBuiltinProvider = async (
    p: BuiltinProviderId
  ): Promise<StockQuote> => {
    if (p === 'eastmoney') {
      return timedProviderCall('eastmoney', () => getEastmoneyQuote(stock));
    }
    if (p === 'tencent') {
      return timedProviderCall('tencent', () => getTencentQuote(stock));
    }
    if (p === 'binance') {
      return timedProviderCall('binance', () => fetchBinanceQuote(stock));
    }
    if (p === 'okx') {
      return timedProviderCall('okx', () => fetchOkxQuote(stock));
    }
    return timedProviderCall('yahoo', async () => {
      const result = await fetchYahooChartRaw(stock.yahooSymbol, '5d', '1d');
      return parseYahooResult(stock, result, '5D', false).quote;
    });
  };

  if (source === 'custom') {
    const orderedProfiles = orderProfilesByHealth(usableProfiles);
    const compatible = filterCompatibleCustomProfiles(orderedProfiles, stock);
    const allowBuiltinFallback =
      orderedProfiles.length === 0
        ? shouldFallbackOnCustomError()
        : orderedProfiles.some((p) => shouldFallbackOnCustomError(p.id));
    const targetProfiles =
      compatible.length > 0 || allowBuiltinFallback ? compatible : orderedProfiles;

    let lastErr: unknown;
    for (const prof of targetProfiles) {
      try {
        return await timedCustomProfileCall(prof, () =>
          fetchCustomQuote(stock, undefined, prof.id)
        );
      } catch (err) {
        lastErr = err;
      }
    }
    if (orderedProfiles.length === 0) {
      try {
        return await fetchCustomQuote(stock);
      } catch (err) {
        lastErr = err;
      }
    }
    if (!allowBuiltinFallback) {
      throw lastErr instanceof Error
        ? lastErr
        : new Error(`Failed to fetch quote for ${stock.symbol}`);
    }
    const fallbackPlan = buildAutoQuotePlan(stock, null);
    for (const p of fallbackPlan) {
      if (p === 'eastmoney' && !stock.eastmoneySecid) continue;
      if (p === 'tencent' && !formatTencentSymbol(stock)) continue;
      if (isBuiltinProviderId(p)) {
        try {
          return await tryBuiltinProvider(p);
        } catch (err) {
          lastErr = err;
        }
      }
    }
    throw lastErr instanceof Error
      ? lastErr
      : new Error(`Failed to fetch quote for ${stock.symbol}`);
  }

  if (source === 'eastmoney') {
    if (isCryptoAsset(stock)) {
      for (const p of ['binance', 'okx', 'yahoo'] as const) {
        try {
          return await tryBuiltinProvider(p);
        } catch {
          // fallback below
        }
      }
    }
    if (stock.eastmoneySecid) {
      try {
        return await tryBuiltinProvider('eastmoney');
      } catch {
        // fallback below
      }
    }
    if (formatTencentSymbol(stock)) {
      try {
        return await tryBuiltinProvider('tencent');
      } catch {
        // fallback below
      }
    }
    return tryBuiltinProvider('yahoo');
  }

  if (source === 'yahoo') {
    try {
      return await tryBuiltinProvider('yahoo');
    } catch (err) {
      if (isCryptoAsset(stock)) {
        for (const p of ['binance', 'okx'] as const) {
          try {
            return await tryBuiltinProvider(p);
          } catch {
            // continue
          }
        }
      }
      if (stock.eastmoneySecid) {
        try {
          return await tryBuiltinProvider('eastmoney');
        } catch {
          // continue
        }
      }
      if (formatTencentSymbol(stock)) {
        return tryBuiltinProvider('tencent');
      }
      throw err;
    }
  }

  // Smart Auto Quote Routing
  const steps = buildAutoQuoteProfilePlan(stock, usableProfiles);
  let lastErr: unknown;
  for (const step of steps) {
    if (step.kind === 'builtin') {
      if (step.provider === 'eastmoney' && !stock.eastmoneySecid) continue;
      if (step.provider === 'tencent' && !formatTencentSymbol(stock)) continue;
      try {
        return await tryBuiltinProvider(step.provider);
      } catch (err) {
        lastErr = err;
      }
    } else {
      try {
        return await timedCustomProfileCall(step.profile, () =>
          fetchCustomQuote(stock, undefined, step.profile.id)
        );
      } catch (err) {
        lastErr = err;
      }
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error(`Failed to fetch quote for ${stock.symbol}`);
}

export async function getBatchQuotes(
  stocks: StockIdentifier[],
  source: DataSourceMode = 'auto',
  includeSparkline = true
): Promise<Record<string, StockQuote>> {
  const quotes: Record<string, StockQuote> = {};
  if (stocks.length === 0) return quotes;

  const usableProfiles = getOrderedUsableCustomProfiles();

  let pendingStocks = stocks;
  if (source === 'custom') {
    const orderedProfiles = orderProfilesByHealth(usableProfiles);
    const allowBuiltinFallback =
      orderedProfiles.length === 0
        ? shouldFallbackOnCustomError()
        : orderedProfiles.some((p) => shouldFallbackOnCustomError(p.id));
    for (const prof of orderedProfiles) {
      if (!stocks.some((s) => !quotes[s.id])) break;
      const missing = stocks.filter(
        (s) =>
          !quotes[s.id] &&
          (!allowBuiltinFallback || filterCompatibleCustomProfiles([prof], s).length > 0)
      );
      if (missing.length === 0) continue;
      const startedAt = Date.now();
      const customQuotes = await fetchCustomBatchQuotes(missing, undefined, prof.id);
      if (Object.keys(customQuotes).length > 0) {
        recordProviderSuccess(getCustomProfileHealthKey(prof), Date.now() - startedAt);
      }
      Object.assign(quotes, customQuotes);
    }

    if (!allowBuiltinFallback) {
      return quotes;
    }
    pendingStocks = stocks.filter((s) => !quotes[s.id]);
    if (pendingStocks.length === 0) {
      return quotes;
    }
  }

  const withEm = source !== 'yahoo' ? pendingStocks.filter((s) => Boolean(s.eastmoneySecid)) : [];
  const remaining: StockIdentifier[] = [];

  // 1. Ultra-fast single-request batch quote via Eastmoney multi-host failover
  if (withEm.length > 0 && !isProviderInCooldown('eastmoney')) {
    const startedAt = Date.now();
    try {
      const secids = withEm.map((s) => s.eastmoneySecid!).join(',');
      const res = await fetchEastmoneyJson<any>(
        EASTMONEY_QUOTE_HOSTS,
        () =>
          `/api/qt/ulist.np/get?fltt=2&invt=2&fields=f2,f3,f4,f5,f6,f12,f13,f14,f15,f16,f17,f18&secids=${encodeURIComponent(
            secids
          )}`,
        5000
      );
      const diff: any[] = res?.data?.diff || [];
      recordProviderSuccess('eastmoney', Date.now() - startedAt);
      const bySecid = new Map<string, any>();
      for (const item of diff) {
        const key = `${item.f13}.${item.f12}`;
        bySecid.set(key, item);
      }

      for (const s of withEm) {
        const d = bySecid.get(s.eastmoneySecid!);
        if (d && (toOptionalNum(d.f2) !== undefined || toOptionalNum(d.f18) !== undefined)) {
          const prevClose = toNum(d.f18);
          const price = toOptionalNum(d.f2) ?? prevClose;
          const change = toOptionalNum(d.f4) ?? Number((price - prevClose).toFixed(4));
          const changePercent =
            toOptionalNum(d.f3) ?? (prevClose > 0 ? Number(((change / prevClose) * 100).toFixed(2)) : 0);
          quotes[s.id] = {
            ...s,
            price,
            prevClose,
            open: toOptionalNum(d.f17) ?? price,
            high: toOptionalNum(d.f15) ?? price,
            low: toOptionalNum(d.f16) ?? price,
            change,
            changePercent,
            volume: toNum(d.f5),
            amount: toOptionalNum(d.f6),
            timestamp: Date.now(),
            provider: 'eastmoney',
          };
        } else {
          remaining.push(s);
        }
      }
    } catch (err) {
      recordProviderFailure('eastmoney', err);
      logWarn('eastmoney', 'Batch quote failed, failing over to Tencent/Yahoo', err);
      remaining.push(...withEm);
    }
  }

  for (const s of pendingStocks) {
    if (!quotes[s.id] && !remaining.some((r) => r.id === s.id)) {
      remaining.push(s);
    }
  }

  // 1.5 Fast single-request batch quote fallback via Tencent Finance when Eastmoney misses or is cooled
  if (source !== 'yahoo' && remaining.length > 0 && !isProviderInCooldown('tencent')) {
    const tencentEligible = remaining.filter((s) => Boolean(formatTencentSymbol(s)));
    if (tencentEligible.length > 0) {
      try {
        const tcQuotes = await timedProviderCall('tencent', () =>
          getTencentBatchQuotes(tencentEligible)
        );
        Object.assign(quotes, tcQuotes);
      } catch {
        // fallback below
      }
    }
  }

  // 1.6 Fast native batch crypto quotes via Binance -> OKX failover (before Yahoo)
  if (source !== 'yahoo') {
    const cryptoMissing = remaining.filter((s) => !quotes[s.id] && isCryptoAsset(s));
    if (cryptoMissing.length > 0 && !isProviderInCooldown('binance')) {
      try {
        const bnQuotes = await timedProviderCall('binance', () =>
          fetchBinanceBatchQuotes(cryptoMissing)
        );
        Object.assign(quotes, bnQuotes);
      } catch {
        // fail over to OKX below
      }
    }

    const cryptoStillMissing = remaining.filter((s) => !quotes[s.id] && isCryptoAsset(s));
    if (cryptoStillMissing.length > 0 && !isProviderInCooldown('okx')) {
      try {
        const okxQuotes = await timedProviderCall('okx', () =>
          fetchOkxBatchQuotes(cryptoStillMissing)
        );
        Object.assign(quotes, okxQuotes);
      } catch {
        // fail over to Yahoo below
      }
    }
  }

  const stillAfterTc = remaining.filter((s) => !quotes[s.id]);
  const triedCustomProfileIds = new Set<string>();

  // In auto mode, optionally enrich remaining US / custom-supported stocks from quota-safe custom profiles
  if (source === 'auto' && stillAfterTc.length > 0) {
    const enrichProfiles = orderProfilesByHealth(usableProfiles).filter(
      (p) =>
        !isCustomProfileInCooldown(p) &&
        (p.provider === 'finnhub' || p.provider === 'custom-http')
    );

    for (const prof of enrichProfiles) {
      triedCustomProfileIds.add(prof.id);
      const customTargets = stillAfterTc
        .filter((s) => !quotes[s.id] && filterCompatibleCustomProfiles([prof], s).length > 0)
        .slice(0, 6);
      if (customTargets.length === 0) continue;
      await Promise.allSettled(
        customTargets.map(async (st) => {
          try {
            quotes[st.id] = await timedCustomProfileCall(prof, () =>
              fetchCustomQuote(st, undefined, prof.id)
            );
          } catch {
            // keep in remaining
          }
        })
      );
    }
  }

  const stillRemaining = stillAfterTc.filter((s) => !quotes[s.id]);
  const yahooCooled = isProviderInCooldown('yahoo');

  // 2. Fallback / Yahoo stocks fetched concurrently (or backup custom profiles + single recovery probe when Yahoo is cooled)
  if (stillRemaining.length > 0) {
    if (source === 'auto' && yahooCooled) {
      const backupProfiles = orderProfilesByHealth(usableProfiles).filter(
        (p) => !triedCustomProfileIds.has(p.id) && !isCustomProfileInCooldown(p)
      );
      for (const prof of backupProfiles) {
        const backupTargets = stillRemaining
          .filter((s) => !quotes[s.id] && filterCompatibleCustomProfiles([prof], s).length > 0)
          .slice(0, 4);
        if (backupTargets.length === 0) continue;
        await Promise.allSettled(
          backupTargets.map(async (st) => {
            try {
              quotes[st.id] = await timedCustomProfileCall(prof, () =>
                fetchCustomQuote(st, undefined, prof.id)
              );
            } catch {
              // keep for single Yahoo recovery probe
            }
          })
        );
      }

      const unserved = stillRemaining.filter((s) => !quotes[s.id]);
      if (unserved.length > 0) {
        let recovered = false;
        try {
          quotes[unserved[0].id] = await timedProviderCall('yahoo', async () => {
            const result = await fetchYahooChartRaw(unserved[0].yahooSymbol, '5d', '1h');
            return parseYahooResult(unserved[0], result, '5D', true).quote;
          });
          recovered = true;
        } catch {
          // Yahoo still unhealthy; avoid concurrent blast of remaining symbols
        }
        if (recovered && unserved.length > 1) {
          await Promise.allSettled(
            unserved.slice(1).map(async (s) => {
              try {
                quotes[s.id] = await timedProviderCall('yahoo', async () => {
                  const result = await fetchYahooChartRaw(s.yahooSymbol, '5d', '1h');
                  return parseYahooResult(s, result, '5D', true).quote;
                });
              } catch {
                // ignore individual failure
              }
            })
          );
        }
      }
    } else if (source === 'yahoo' || !yahooCooled) {
      await Promise.allSettled(
        stillRemaining.map(async (s) => {
          try {
            quotes[s.id] = await timedProviderCall('yahoo', async () => {
              const result = await fetchYahooChartRaw(s.yahooSymbol, '5d', '1h');
              return parseYahooResult(s, result, '5D', true).quote;
            });
          } catch {
            // ignore individual failure
          }
        })
      );
    }

    // Last-resort Binance/OKX rescue when explicit Yahoo failed for crypto assets
    if (source === 'yahoo') {
      const yahooMissedCrypto = stillRemaining.filter((s) => !quotes[s.id] && isCryptoAsset(s));
      if (yahooMissedCrypto.length > 0) {
        try {
          Object.assign(quotes, await fetchBinanceBatchQuotes(yahooMissedCrypto));
        } catch {
          // try OKX below
        }
        const afterBn = yahooMissedCrypto.filter((s) => !quotes[s.id]);
        if (afterBn.length > 0) {
          try {
            Object.assign(quotes, await fetchOkxBatchQuotes(afterBn));
          } catch {
            // ignore
          }
        }
      }
    }
  }

  // 3. In-memory sparkline cache & lightweight hydration (never trips main Yahoo circuit breaker)
  const nowMs = Date.now();
  for (const s of pendingStocks) {
    const q = quotes[s.id];
    if (!q) continue;
    if (q.sparkline && q.sparkline.length >= 2) {
      sparklineCache.set(s.id, { ts: nowMs, points: q.sparkline });
    } else if (includeSparkline) {
      const cachedSpark = sparklineCache.get(s.id);
      if (cachedSpark && nowMs - cachedSpark.ts < SPARKLINE_CACHE_TTL_MS) {
        q.sparkline = cachedSpark.points;
      }
    }
  }

  const allowYahooSparkline =
    source === 'yahoo' ||
    (source === 'auto' &&
      !isProviderInCooldown('yahoo') &&
      (getProviderEmaLatency('yahoo') ?? 0) < 2500);
  if (includeSparkline && allowYahooSparkline) {
    const needSpark = pendingStocks
      .filter((s) => quotes[s.id] && !quotes[s.id].sparkline?.length)
      .slice(0, 4);
    await Promise.allSettled(
      needSpark.map(async (s) => {
        try {
          const result = await fetchYahooChartRaw(s.yahooSymbol, '5d', '60m');
          const rawCloses: Array<number | null> = result.indicators?.quote?.[0]?.close || [];
          const closes = rawCloses.filter(
            (v): v is number => typeof v === 'number' && Number.isFinite(v)
          );
          if (closes.length >= 2) {
            const pts = closes.slice(-24);
            quotes[s.id].sparkline = pts;
            sparklineCache.set(s.id, { ts: Date.now(), points: pts });
          }
        } catch {
          // Optional sparkline must not penalize main Yahoo circuit breaker
        }
      })
    );
  }

  return quotes;
}

export async function getMarketIndices(source: DataSourceMode = 'auto'): Promise<StockQuote[]> {
  const map = await getBatchQuotes(MARKET_INDICES, source, false);
  return MARKET_INDICES.map((idx) => map[idx.id]).filter((q): q is StockQuote => Boolean(q));
}

async function fetchYahooNews(query: string): Promise<StockNewsItem[]> {
  const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(
    query
  )}&quotesCount=1&newsCount=12`;
  const data = await fetchJson<any>(url, 6500);
  const items: any[] = data?.news || [];
  return items
    .filter((n) => n && n.title && n.link)
    .map((n) => ({
      id: String(n.uuid || n.link),
      title: String(n.title).trim(),
      publisher: String(n.publisher || 'Yahoo Finance').trim(),
      link: String(n.link).trim(),
      publishedAt:
        typeof n.providerPublishTime === 'number' ? n.providerPublishTime * 1000 : Date.now(),
    }));
}

async function fetchEastmoneyNews(keyword: string): Promise<StockNewsItem[]> {
  const payload = {
    uid: '',
    keyword,
    type: ['cmsArticleWebOld'],
    client: 'web',
    clientType: 'web',
    clientVersion: 'curr',
    param: {
      cmsArticleWebOld: {
        searchScope: 'default',
        sort: 'default',
        pageIndex: 1,
        pageSize: 12,
        preTag: '',
        postTag: '',
      },
    },
  };
  const url = `https://search-api-web.eastmoney.com/search/jsonp?cb=j&param=${encodeURIComponent(
    JSON.stringify(payload)
  )}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const res = await platformFetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Referer: 'https://so.eastmoney.com/',
      },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    const jsonStr = text.replace(/^[^(]*\(/, '').replace(/\)\s*;?\s*$/, '');
    const parsed = JSON.parse(jsonStr);
    const list: any[] = parsed?.result?.cmsArticleWebOld || [];
    return list
      .filter((item) => item && item.title && item.url)
      .map((item) => {
        const cleanTitle = String(item.title).replace(/<[^>]+>/g, '').trim();
        const cleanSummary = item.content
          ? String(item.content).replace(/<[^>]+>/g, '').trim().slice(0, 140)
          : undefined;
        const parsedTime = item.date ? Date.parse(String(item.date).replace(' ', 'T') + '+08:00') : Date.now();
        return {
          id: String(item.code || item.url),
          title: cleanTitle,
          publisher: String(item.mediaName || 'Eastmoney').trim(),
          link: String(item.url).trim(),
          publishedAt: Number.isFinite(parsedTime) ? parsedTime : Date.now(),
          summary: cleanSummary,
        };
      });
  } finally {
    clearTimeout(timer);
  }
}

export async function getStockNews(
  stock: StockIdentifier,
  lang: LanguageCode = 'en'
): Promise<StockNewsItem[]> {
  const isCNStock = stock.market === 'SH' || stock.market === 'SZ' || stock.market === 'BJ';
  const preferChinese = lang === 'zh-CN' || lang === 'zh-TW';
  const isCrypto = isCryptoAsset(stock);

  // For CN A-shares or Chinese-locale CN/HK stocks, try Eastmoney news first
  if (isCNStock || (preferChinese && stock.market === 'HK')) {
    try {
      const em = await fetchEastmoneyNews(stock.symbol);
      if (em.length > 0) return em;
    } catch {
      // fall through to Yahoo
    }
  }

  // Try Yahoo News by clean ticker (without exchange suffix for non-US stocks) or company/coin name
  const candidates: string[] = [];
  if (isCrypto) {
    const parsedCrypto = parseCryptoPair(stock.symbol || stock.yahooSymbol || '', {
      allowBareCatalog: true,
    });
    const baseCoin = parsedCrypto?.base || stock.symbol.split('-')[0];
    const entry = CRYPTO_CATALOG_MAP.get(baseCoin);
    if (entry?.name) candidates.push(entry.name.replace(/\s+USD$/, ''));
    if (baseCoin) candidates.push(baseCoin);
  }
  if (stock.market === 'US' && !stock.symbol.startsWith('^')) {
    candidates.push(stock.symbol);
  }
  const cleanName = stock.name
    .replace(/\b(Inc\.?|Corp\.?|Corporation|Ltd\.?|Limited|plc|SE|Holding|Holdings)\b/gi, '')
    .trim();
  if (cleanName && !candidates.includes(cleanName)) {
    candidates.push(cleanName);
  }
  const baseTicker = stock.symbol.split('.')[0].replace(/^\^/, '');
  if (baseTicker && !candidates.includes(baseTicker)) {
    candidates.push(baseTicker);
  }

  for (const q of candidates) {
    try {
      const news = await fetchYahooNews(q);
      if (news.length > 0) return news;
    } catch {
      // try next candidate
    }
  }

  // Last resort for Chinese UI on global / crypto stocks: Eastmoney news by localized coin name or base ticker
  if (preferChinese) {
    const parsedCrypto = isCrypto
      ? parseCryptoPair(stock.symbol || stock.yahooSymbol || '', { allowBareCatalog: true })
      : null;
    const cryptoZh = parsedCrypto ? CRYPTO_CATALOG_MAP.get(parsedCrypto.base)?.zhName : undefined;
    const emKeyword = cryptoZh || parsedCrypto?.base || baseTicker || stock.name;
    try {
      return await fetchEastmoneyNews(emKeyword);
    } catch {
      return [];
    }
  }

  return [];
}

/**
 * Returns live exchange rates expressed as units of 1 USD -> target currency
 * (e.g., { USD: 1, CNY: 7.2, JPY: 155, EUR: 0.92, GBP: 0.78, HKD: 7.8, TWD: 32.5, KRW: 1380, CHF: 0.88 })
 */
let cachedFx: { ts: number; rates: Record<string, number> } | null = null;

export async function getFxRatesToUSD(): Promise<Record<string, number>> {
  if (cachedFx && (isProviderInCooldown('yahoo') || Date.now() - cachedFx.ts < 5 * 60 * 1000)) {
    return cachedFx.rates;
  }

  const fallback: Record<string, number> = {
    USD: 1,
    USDT: 1,
    USDC: 1,
    FDUSD: 1,
    BUSD: 1,
    DAI: 1,
    CNY: 7.15,
    HKD: 7.8,
    EUR: 0.92,
    GBP: 0.78,
    GBp: 78.0,
    JPY: 154.0,
    TWD: 32.5,
    KRW: 1380.0,
    CHF: 0.88,
  };

  const pairs: Array<{ sym: string; code: string; invert?: boolean }> = [
    { sym: 'USDCNY=X', code: 'CNY' },
    { sym: 'USDHKD=X', code: 'HKD' },
    { sym: 'USDJPY=X', code: 'JPY' },
    { sym: 'USDTWD=X', code: 'TWD' },
    { sym: 'USDKRW=X', code: 'KRW' },
    { sym: 'USDCHF=X', code: 'CHF' },
    { sym: 'EURUSD=X', code: 'EUR', invert: true },
    { sym: 'GBPUSD=X', code: 'GBP', invert: true },
  ];

  const rates: Record<string, number> = { ...fallback };

  await Promise.allSettled(
    pairs.map(async (p) => {
      try {
        const res = await fetchYahooChartRaw(p.sym, '1d', '1d');
        const price = toOptionalNum(res?.meta?.regularMarketPrice);
        if (price && price > 0) {
          rates[p.code] = p.invert ? 1 / price : price;
        }
      } catch {
        // retain fallback rate
      }
    })
  );

  rates.GBp = rates.GBP * 100;
  rates.RMB = rates.CNY;
  rates.USDT = 1;
  rates.USDC = 1;
  rates.FDUSD = 1;
  rates.BUSD = 1;
  rates.DAI = 1;
  cachedFx = { ts: Date.now(), rates };
  return rates;
}

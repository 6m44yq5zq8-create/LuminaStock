import crypto from 'node:crypto';
import {
  isCryptoAsset,
  parseCryptoPair,
  roundAdaptivePrice,
} from '../shared/cryptoUtils';
import {
  MAX_CUSTOM_API_PROFILES,
  type CandlePoint,
  type CustomApiAuthMode,
  type CustomApiHistoryCapability,
  type CustomStockApiCollection,
  type CustomStockApiConfigInput,
  type CustomStockApiConfigSummary,
  type CustomStockApiProvider,
  type CustomStockApiTestResult,
  type IntradayDepth,
  type MarketCode,
  type StockChartResponse,
  type StockIdentifier,
  type StockQuote,
  type Timeframe,
} from '../shared/types';
import {
  isDepthScopedIntradayTimeframe,
  normalizeIntradayDepth,
} from '../shared/timeframeUtils';
import { POPULAR_STOCKS } from './catalog';
import {
  classifyProviderError,
  getCustomProfileHealthKey,
  isEntitlementRestrictionError,
  recordProviderFailure,
  recordProviderSuccess,
  resetProviderHealth,
} from './sourceRouter';
import { logInfo, logWarn } from './logger';
import {
  encryptApiKeyString,
  getDefaultCustomApiProfileName,
  getDefaultCustomApiSummary,
  maskSecretTail,
  readCustomApiCollection,
  readCustomApiDecrypted,
  readCustomApiProfileDecryptedById,
  readCustomApiRecord,
  readCustomApiStore,
  writeCustomApiStore,
  type StoredCustomApiRecord,
} from './storage';

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export class HistoryUnsupportedError extends Error {
  readonly provider: CustomStockApiProvider;
  readonly liveQuote?: StockQuote;
  readonly reason: string;

  constructor(provider: CustomStockApiProvider, reason: string, liveQuote?: StockQuote) {
    super(reason);
    this.name = 'HistoryUnsupportedError';
    this.provider = provider;
    this.reason = reason;
    this.liveQuote = liveQuote;
  }
}

const recentProbedCapabilities = new Map<string, CustomApiHistoryCapability>();

function getProbeFingerprint(cfg: {
  provider: CustomStockApiProvider;
  apiKey?: string;
  baseUrl?: string;
  chartUrlTemplate?: string;
  quoteUrlTemplate?: string;
}): string {
  return [
    cfg.provider,
    cfg.apiKey?.trim() || '',
    cfg.baseUrl?.trim() || '',
    cfg.chartUrlTemplate?.trim() || '',
    cfg.quoteUrlTemplate?.trim() || '',
  ].join('|');
}

function persistCustomApiHistoryCapability(
  provider: CustomStockApiProvider,
  capability: CustomApiHistoryCapability,
  skipPersist = false,
  profileId?: string
): void {
  if (skipPersist) return;
  try {
    const store = readCustomApiStore();
    const idx = profileId
      ? store.profiles.findIndex((p) => p.id === profileId && p.provider === provider)
      : store.profiles.findIndex(
          (p) =>
            (!store.activeProfileId || p.id === store.activeProfileId) &&
            p.provider === provider
        );
    if (idx >= 0 && store.profiles[idx].historyCapability !== capability) {
      const profiles = store.profiles.map((p, i) =>
        i === idx ? { ...p, historyCapability: capability } : p
      );
      writeCustomApiStore({ ...store, profiles });
      logInfo(
        'customApi',
        `Auto-detected ${provider} (${store.profiles[idx].name}) capability: ${capability}`
      );
    }
  } catch {
    // ignore storage read/write edge errors
  }
}

interface ResolvedCustomApiRuntime {
  profileId?: string;
  profileName?: string;
  provider: CustomStockApiProvider;
  apiKey: string;
  baseUrl?: string;
  quoteUrlTemplate?: string;
  chartUrlTemplate?: string;
  searchUrlTemplate?: string;
  authMode: CustomApiAuthMode;
  authHeaderName: string;
  authQueryParam: string;
  fallbackToBuiltin: boolean;
  skipPersistCapability?: boolean;
}

async function platformFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    const electronMod = require('electron');
    if (electronMod?.net?.fetch) {
      return (await electronMod.net.fetch(url, init as any)) as unknown as Response;
    }
  } catch {
    // Node.js fallback for tests
  }
  return fetch(url, init);
}

export function isLoopbackHostname(hostname: string): boolean {
  const clean = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  return clean === 'localhost' || clean === '127.0.0.1' || clean === '::1';
}

export function validateHttpUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error(`Invalid API URL: ${rawUrl}`);
  }
  if (parsed.protocol === 'https:') {
    return parsed;
  }
  if (parsed.protocol === 'http:') {
    if (isLoopbackHostname(parsed.hostname)) {
      return parsed;
    }
    throw new Error(
      'Remote custom stock API URLs must use https:// (plain http:// is only permitted for localhost / 127.0.0.1).'
    );
  }
  throw new Error('Custom stock API URLs must use https:// (or http:// on localhost / 127.0.0.1).');
}

export function sanitizeSecretError(err: unknown, apiKey?: string): string {
  let msg = err instanceof Error ? err.message : String(err || 'Request failed');
  const trimmedKey = (apiKey || '').trim();
  if (trimmedKey.length >= 4) {
    msg = msg.split(trimmedKey).join('***');
  }
  return msg.replace(/([?&](?:apikey|api_key|token|key|secret)=)[^&\s]+/gi, '$1***');
}

async function fetchJsonSafe<T>(
  url: string,
  headers: Record<string, string>,
  apiKey?: string,
  timeoutMs = 10000
): Promise<T> {
  validateHttpUrl(url);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await platformFetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json, text/plain, */*',
        ...headers,
      },
      signal: controller.signal,
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${text.slice(0, 140)}`);
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new Error('API returned non-JSON response');
    }
  } catch (err) {
    throw new Error(sanitizeSecretError(err, apiKey));
  } finally {
    clearTimeout(timer);
  }
}

function toNum(v: unknown, fallback = 0): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const n = Number(v.replace(/,/g, '').trim());
    if (Number.isFinite(n)) return n;
  }
  return fallback;
}

function toOptNum(v: unknown): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const cleaned = v.replace(/[,%\s]/g, '');
    if (!cleaned || cleaned === '-') return undefined;
    const n = Number(cleaned);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

export function parseFlexibleTimestamp(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return raw >= 1e12 ? Math.floor(raw / 1000) : Math.floor(raw);
  }
  if (typeof raw !== 'string') return null;
  const s = raw.trim();
  if (!s) return null;

  if (/^\d{8}$/.test(s)) {
    const y = Number(s.slice(0, 4));
    const m = Number(s.slice(4, 6));
    const d = Number(s.slice(6, 8));
    return Math.floor(Date.UTC(y, m - 1, d) / 1000);
  }
  if (/^\d{10,13}$/.test(s)) {
    const n = Number(s);
    return n >= 1e12 ? Math.floor(n / 1000) : Math.floor(n);
  }
  const spaceDate = s.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(?::(\d{2}))?$/);
  if (spaceDate) {
    const sec = spaceDate[3] || '00';
    const ms = Date.parse(`${spaceDate[1]}T${spaceDate[2]}:${sec}Z`);
    return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
  }
  const dateOnly = s.match(/^(\d{4}-\d{2}-\d{2})$/);
  if (dateOnly) {
    const ms = Date.parse(`${dateOnly[1]}T00:00:00Z`);
    return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
  }
  const parsed = Date.parse(s);
  return Number.isFinite(parsed) ? Math.floor(parsed / 1000) : null;
}

function finalizeCandles(points: CandlePoint[]): CandlePoint[] {
  const sorted = [...points]
    .filter((p) => Number.isFinite(p.time) && p.time > 0 && Number.isFinite(p.close) && p.close > 0)
    .sort((a, b) => a.time - b.time);

  const deduped: CandlePoint[] = [];
  let lastTs = -1;
  for (const p of sorted) {
    if (p.time <= lastTs) continue;
    lastTs = p.time;
    const open = Number.isFinite(p.open) && p.open > 0 ? p.open : p.close;
    const high = Number.isFinite(p.high) ? Math.max(p.high, open, p.close) : Math.max(open, p.close);
    const low = Number.isFinite(p.low) && p.low > 0 ? Math.min(p.low, open, p.close) : Math.min(open, p.close);
    const rawVol = Number.isFinite(p.volume) ? p.volume : 0;
    deduped.push({
      time: Math.floor(p.time),
      open: roundAdaptivePrice(open, 4),
      high: roundAdaptivePrice(high, 4),
      low: roundAdaptivePrice(low, 4),
      close: roundAdaptivePrice(p.close, 4),
      volume: rawVol <= 0 ? 0 : rawVol < 100 ? Number(rawVol.toFixed(4)) : Math.round(rawVol),
    });
  }
  return deduped;
}

export function buildQuoteFromCandles(
  stock: StockIdentifier,
  candles: CandlePoint[],
  provider: CustomStockApiProvider,
  explicitQuote?: Partial<StockQuote>,
  providerLabel?: string
): StockQuote {
  const last = candles[candles.length - 1];
  const prev = candles.length >= 2 ? candles[candles.length - 2] : undefined;
  const price = explicitQuote?.price ?? last?.close ?? 0;
  const prevClose = explicitQuote?.prevClose ?? prev?.close ?? last?.open ?? price;
  const change =
    explicitQuote?.change ??
    (price > 0 && prevClose > 0 ? roundAdaptivePrice(price - prevClose, 4) : 0);
  const changePercent =
    explicitQuote?.changePercent ??
    (prevClose > 0 ? Number(((change / prevClose) * 100).toFixed(2)) : 0);
  const resolvedLabel = explicitQuote?.providerLabel || providerLabel;

  return {
    ...stock,
    name: explicitQuote?.name || stock.name || stock.symbol,
    currency: explicitQuote?.currency || stock.currency || 'USD',
    exchange: explicitQuote?.exchange || stock.exchange || stock.market,
    price,
    prevClose,
    open: explicitQuote?.open ?? last?.open ?? price,
    high: explicitQuote?.high ?? last?.high ?? price,
    low: explicitQuote?.low ?? last?.low ?? price,
    change,
    changePercent,
    volume: explicitQuote?.volume ?? last?.volume ?? 0,
    amount: explicitQuote?.amount,
    fiftyTwoWeekHigh: explicitQuote?.fiftyTwoWeekHigh,
    fiftyTwoWeekLow: explicitQuote?.fiftyTwoWeekLow,
    timestamp: Date.now(),
    provider,
    ...(resolvedLabel ? { providerLabel: resolvedLabel } : {}),
    sparkline: candles.slice(-30).map((c) => c.close),
  };
}

export function timeframeToSpec(
  timeframe: Timeframe,
  intradayDepth: IntradayDepth = 'standard'
): {
  isIntraday: boolean;
  tdInterval: string;
  tdOutputSize: number;
  finnhubResolution: string;
  lookbackDays: number;
  avFunction: string;
  avInterval?: string;
  polygonMult: number;
  polygonSpan: 'minute' | 'hour' | 'day' | 'week' | 'month';
  genericInterval: string;
} {
  const depth = normalizeIntradayDepth(intradayDepth);
  switch (timeframe) {
    case '1D':
      return {
        isIntraday: true,
        tdInterval: '5min',
        tdOutputSize: 90,
        finnhubResolution: '5',
        lookbackDays: 2,
        avFunction: 'TIME_SERIES_INTRADAY',
        avInterval: '5min',
        polygonMult: 5,
        polygonSpan: 'minute',
        genericInterval: '5m',
      };
    case '5D':
      return {
        isIntraday: true,
        tdInterval: '15min',
        tdOutputSize: 160,
        finnhubResolution: '15',
        lookbackDays: 7,
        avFunction: 'TIME_SERIES_INTRADAY',
        avInterval: '15min',
        polygonMult: 15,
        polygonSpan: 'minute',
        genericInterval: '15m',
      };
    case '15m':
      return {
        isIntraday: true,
        tdInterval: '15min',
        tdOutputSize: depth === 'max' ? 1800 : depth === 'extended' ? 900 : 180,
        finnhubResolution: '15',
        lookbackDays: depth === 'max' ? 62 : depth === 'extended' ? 32 : 8,
        avFunction: 'TIME_SERIES_INTRADAY',
        avInterval: '15min',
        polygonMult: 15,
        polygonSpan: 'minute',
        genericInterval: '15m',
      };
    case '1H':
      return {
        isIntraday: true,
        tdInterval: '1h',
        tdOutputSize: depth === 'max' ? 2000 : depth === 'extended' ? 720 : 180,
        finnhubResolution: '60',
        lookbackDays: depth === 'max' ? 365 : depth === 'extended' ? 92 : 32,
        avFunction: 'TIME_SERIES_INTRADAY',
        avInterval: '60min',
        polygonMult: 1,
        polygonSpan: 'hour',
        genericInterval: '1h',
      };
    case '1M':
      return {
        isIntraday: false,
        tdInterval: '1day',
        tdOutputSize: 25,
        finnhubResolution: 'D',
        lookbackDays: 32,
        avFunction: 'TIME_SERIES_DAILY',
        polygonMult: 1,
        polygonSpan: 'day',
        genericInterval: '1d',
      };
    case '3M':
      return {
        isIntraday: false,
        tdInterval: '1day',
        tdOutputSize: 66,
        finnhubResolution: 'D',
        lookbackDays: 95,
        avFunction: 'TIME_SERIES_DAILY',
        polygonMult: 1,
        polygonSpan: 'day',
        genericInterval: '1d',
      };
    case '6M':
      return {
        isIntraday: false,
        tdInterval: '1day',
        tdOutputSize: 132,
        finnhubResolution: 'D',
        lookbackDays: 185,
        avFunction: 'TIME_SERIES_DAILY',
        polygonMult: 1,
        polygonSpan: 'day',
        genericInterval: '1d',
      };
    case 'YTD': {
      const now = new Date();
      const start = new Date(now.getFullYear(), 0, 1);
      const days = Math.max(15, Math.ceil((now.getTime() - start.getTime()) / 86400_000));
      return {
        isIntraday: false,
        tdInterval: '1day',
        tdOutputSize: days,
        finnhubResolution: 'D',
        lookbackDays: days + 5,
        avFunction: 'TIME_SERIES_DAILY',
        polygonMult: 1,
        polygonSpan: 'day',
        genericInterval: '1d',
      };
    }
    case '1Y':
      return {
        isIntraday: false,
        tdInterval: '1day',
        tdOutputSize: 252,
        finnhubResolution: 'D',
        lookbackDays: 368,
        avFunction: 'TIME_SERIES_DAILY',
        polygonMult: 1,
        polygonSpan: 'day',
        genericInterval: '1d',
      };
    case 'DAY':
      return {
        isIntraday: false,
        tdInterval: '1day',
        tdOutputSize: 1260,
        finnhubResolution: 'D',
        lookbackDays: 365 * 5,
        avFunction: 'TIME_SERIES_DAILY',
        polygonMult: 1,
        polygonSpan: 'day',
        genericInterval: '1d',
      };
    case 'WEEK':
      return {
        isIntraday: false,
        tdInterval: '1week',
        tdOutputSize: 520,
        finnhubResolution: 'W',
        lookbackDays: 365 * 10,
        avFunction: 'TIME_SERIES_WEEKLY',
        polygonMult: 1,
        polygonSpan: 'week',
        genericInterval: '1wk',
      };
    case 'MONTH':
      return {
        isIntraday: false,
        tdInterval: '1month',
        tdOutputSize: 360,
        finnhubResolution: 'M',
        lookbackDays: 365 * 20,
        avFunction: 'TIME_SERIES_MONTHLY',
        polygonMult: 1,
        polygonSpan: 'month',
        genericInterval: '1mo',
      };
    case '5Y':
      return {
        isIntraday: false,
        tdInterval: '1week',
        tdOutputSize: 265,
        finnhubResolution: 'W',
        lookbackDays: 365 * 5,
        avFunction: 'TIME_SERIES_WEEKLY',
        polygonMult: 1,
        polygonSpan: 'week',
        genericInterval: '1wk',
      };
    case 'MAX':
      return {
        isIntraday: false,
        tdInterval: '1month',
        tdOutputSize: 360,
        finnhubResolution: 'M',
        lookbackDays: 365 * 20,
        avFunction: 'TIME_SERIES_MONTHLY',
        polygonMult: 1,
        polygonSpan: 'month',
        genericInterval: '1mo',
      };
  }
}

export function formatTwelveDataSymbol(stock: StockIdentifier): string {
  if (isCryptoAsset(stock)) {
    const parsed = parseCryptoPair(stock.symbol || stock.yahooSymbol || '', { allowBareCatalog: true });
    if (parsed) return `${parsed.base}/${parsed.currency}`;
  }
  if (stock.market === 'US') return stock.symbol.replace('-', '.');
  if (stock.market === 'HK') return `${stock.symbol.replace(/^0+/, '').padStart(4, '0')}:HKEX`;
  if (stock.market === 'SH') return `${stock.symbol}:SSE`;
  if (stock.market === 'SZ') return `${stock.symbol}:SZSE`;
  if (stock.market === 'BJ') return `${stock.symbol}:BSE`;
  return stock.yahooSymbol || stock.symbol;
}

export function formatFinnhubSymbol(stock: StockIdentifier): string {
  if (isCryptoAsset(stock)) {
    const parsed = parseCryptoPair(stock.symbol || stock.yahooSymbol || '', { allowBareCatalog: true });
    if (parsed) {
      const quote = parsed.currency === 'USD' ? 'USDT' : parsed.currency;
      return `BINANCE:${parsed.base}${quote}`;
    }
  }
  if (stock.market === 'US') return stock.symbol;
  if (stock.market === 'HK') return `${stock.symbol.replace(/^0+/, '').padStart(4, '0')}.HK`;
  return stock.yahooSymbol || stock.symbol;
}

export function formatAlphaVantageSymbol(stock: StockIdentifier): string {
  if (isCryptoAsset(stock)) {
    const parsed = parseCryptoPair(stock.symbol || stock.yahooSymbol || '', { allowBareCatalog: true });
    if (parsed) return `${parsed.base}-${parsed.currency}`;
  }
  if (stock.market === 'US') return stock.symbol;
  if (stock.market === 'SH') return `${stock.symbol}.SHH`;
  if (stock.market === 'SZ') return `${stock.symbol}.SZH`;
  return stock.yahooSymbol || stock.symbol;
}

export function formatPolygonSymbol(stock: StockIdentifier): string {
  if (isCryptoAsset(stock)) {
    const parsed = parseCryptoPair(stock.symbol || stock.yahooSymbol || '', { allowBareCatalog: true });
    if (parsed) return `X:${parsed.base}${parsed.currency}`;
  }
  if (stock.market === 'US') return stock.symbol;
  if (stock.market === 'GLOBAL' && stock.symbol.startsWith('^')) {
    return `I:${stock.symbol.slice(1)}`;
  }
  return stock.yahooSymbol || stock.symbol;
}

function normalizeGenericSearchEntry(raw: any): StockIdentifier | null {
  if (!raw || typeof raw !== 'object') return null;
  const sym = String(raw.symbol || raw.code || raw.ticker || '').trim();
  if (!sym) return null;
  const name = String(raw.name || raw.instrument_name || raw.description || raw.shortname || sym).trim();
  const typeRaw = String(raw.type || raw.assetType || raw.instrument_type || '').toUpperCase();
  const cryptoHint = typeRaw.includes('CRYPTO') || typeRaw.includes('DIGITAL');
  const parsedCrypto = parseCryptoPair(sym, { allowBareCatalog: cryptoHint });
  if (parsedCrypto) {
    return {
      id: `GLOBAL:${parsedCrypto.canonicalSymbol}`,
      symbol: parsedCrypto.canonicalSymbol,
      yahooSymbol: parsedCrypto.canonicalSymbol,
      name,
      market: 'GLOBAL',
      exchange: 'CRYPTO',
      currency: parsedCrypto.currency,
      assetType: 'CRYPTO',
    };
  }
  const marketRaw = String(raw.market || raw.country || '').toUpperCase();
  let market: MarketCode = 'US';
  if (['SH', 'SZ', 'BJ', 'HK', 'US', 'UK', 'EU', 'JP', 'KR', 'TW', 'GLOBAL'].includes(marketRaw)) {
    market = marketRaw as MarketCode;
  } else if (sym.endsWith('.SS')) {
    market = 'SH';
  } else if (sym.endsWith('.SZ')) {
    market = 'SZ';
  } else if (sym.endsWith('.HK')) {
    market = 'HK';
  }
  const cleanSym = sym.replace(/\.(SS|SZ|HK)$/i, '');
  const yahooSymbol =
    raw.yahooSymbol ||
    (market === 'SH' ? `${cleanSym}.SS` : market === 'SZ' ? `${cleanSym}.SZ` : sym);
  return {
    id: `${market}:${cleanSym}`,
    symbol: cleanSym,
    yahooSymbol,
    eastmoneySecid: raw.eastmoneySecid,
    name,
    market,
    exchange: String(raw.exchange || raw.mic || market),
    currency: String(raw.currency || (market === 'SH' || market === 'SZ' ? 'CNY' : market === 'HK' ? 'HKD' : 'USD')),
    assetType: String(raw.type || raw.assetType || 'EQUITY'),
  };
}

function parseRowObject(row: Record<string, any>): CandlePoint | null {
  const ts = parseFlexibleTimestamp(
    row.time ?? row.t ?? row.timestamp ?? row.date ?? row.datetime ?? row.trade_date ?? row.day
  );
  const close = toOptNum(row.close ?? row.c ?? row.price ?? row.adjClose ?? row.value);
  if (!ts || close === undefined || close <= 0) return null;
  const open = toOptNum(row.open ?? row.o) ?? close;
  const high = toOptNum(row.high ?? row.h) ?? Math.max(open, close);
  const low = toOptNum(row.low ?? row.l) ?? Math.min(open, close);
  const volume = toNum(row.volume ?? row.vol ?? row.v, 0);
  return { time: ts, open, high, low, close, volume };
}

/**
 * Parses generic REST JSON chart responses across common market data shapes:
 * - Array of bar objects (`[{ time, open, high, low, close, volume }]`)
 * - Enveloped arrays (`candles / data / bars / items / results / values / history`)
 * - Twelve Data string/number bars, Alpha Vantage dictionaries, Yahoo v8 `chart.result`, Tushare `fields/items`
 */
export function parseGenericCustomChartJson(payload: any): {
  candles: CandlePoint[];
  quotePatch?: Partial<StockQuote>;
} {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Custom endpoint returned empty payload');
  }

  // Yahoo Finance v8 compatible wrapper
  const yfResult = payload?.chart?.result?.[0];
  if (yfResult && Array.isArray(yfResult.timestamp)) {
    const timestamps: number[] = yfResult.timestamp;
    const q = yfResult.indicators?.quote?.[0] || {};
    const rows: CandlePoint[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      const c = toOptNum(q.close?.[i]);
      if (c === undefined || c <= 0) continue;
      rows.push({
        time: timestamps[i],
        open: toOptNum(q.open?.[i]) ?? c,
        high: toOptNum(q.high?.[i]) ?? c,
        low: toOptNum(q.low?.[i]) ?? c,
        close: c,
        volume: toNum(q.volume?.[i], 0),
      });
    }
    const meta = yfResult.meta || {};
    return {
      candles: finalizeCandles(rows),
      quotePatch: {
        price: toOptNum(meta.regularMarketPrice),
        prevClose: toOptNum(meta.regularMarketPreviousClose ?? meta.previousClose),
        currency: meta.currency,
      },
    };
  }

  // Tushare-style `{ data: { fields: [...], items: [[...]] } }`
  if (Array.isArray(payload?.data?.fields) && Array.isArray(payload?.data?.items)) {
    const fields = payload.data.fields.map((f: unknown) => String(f).toLowerCase());
    const rows: CandlePoint[] = [];
    for (const item of payload.data.items) {
      if (!Array.isArray(item)) continue;
      const obj: Record<string, any> = {};
      fields.forEach((f: string, idx: number) => {
        obj[f] = item[idx];
      });
      const pt = parseRowObject(obj);
      if (pt) rows.push(pt);
    }
    return { candles: finalizeCandles(rows) };
  }

  // Finnhub columnar format `{ s: 'ok', t: [], o: [], h: [], l: [], c: [], v: [] }`
  if (Array.isArray(payload.t) && Array.isArray(payload.c)) {
    if (payload.s && payload.s !== 'ok') {
      throw new Error(`Endpoint status: ${payload.s}`);
    }
    const rows: CandlePoint[] = [];
    for (let i = 0; i < payload.t.length; i++) {
      const ts = parseFlexibleTimestamp(payload.t[i]);
      const close = toOptNum(payload.c[i]);
      if (!ts || close === undefined || close <= 0) continue;
      rows.push({
        time: ts,
        open: toOptNum(payload.o?.[i]) ?? close,
        high: toOptNum(payload.h?.[i]) ?? close,
        low: toOptNum(payload.l?.[i]) ?? close,
        close,
        volume: toNum(payload.v?.[i], 0),
      });
    }
    return { candles: finalizeCandles(rows) };
  }

  // Alpha Vantage time-series map
  const avKey = Object.keys(payload).find((k) =>
    /^(Time Series|Weekly Time Series|Monthly Time Series)/i.test(k)
  );
  if (avKey && payload[avKey] && typeof payload[avKey] === 'object') {
    const rows: CandlePoint[] = [];
    for (const [dateStr, rawBar] of Object.entries<any>(payload[avKey])) {
      const ts = parseFlexibleTimestamp(dateStr);
      const close = toOptNum(rawBar?.['4. close'] ?? rawBar?.close);
      if (!ts || close === undefined || close <= 0) continue;
      rows.push({
        time: ts,
        open: toOptNum(rawBar?.['1. open'] ?? rawBar?.open) ?? close,
        high: toOptNum(rawBar?.['2. high'] ?? rawBar?.high) ?? close,
        low: toOptNum(rawBar?.['3. low'] ?? rawBar?.low) ?? close,
        close,
        volume: toNum(rawBar?.['5. volume'] ?? rawBar?.volume, 0),
      });
    }
    return { candles: finalizeCandles(rows) };
  }

  const listCandidates = [
    payload,
    payload.candles,
    payload.bars,
    payload.values,
    payload.results,
    payload.items,
    payload.klines,
    payload.history,
    payload.series,
    payload.data,
    payload.data?.candles,
    payload.data?.bars,
    payload.data?.values,
    payload.data?.items,
    payload.data?.klines,
  ];
  const arr = listCandidates.find((x) => Array.isArray(x)) as any[] | undefined;

  if (arr) {
    const rows: CandlePoint[] = [];
    for (const item of arr) {
      if (Array.isArray(item) && item.length >= 5) {
        const ts = parseFlexibleTimestamp(item[0]);
        const open = toOptNum(item[1]);
        const high = toOptNum(item[2]);
        const low = toOptNum(item[3]);
        const close = toOptNum(item[4]);
        if (ts && close !== undefined && close > 0) {
          rows.push({
            time: ts,
            open: open ?? close,
            high: high ?? close,
            low: low ?? close,
            close,
            volume: toNum(item[5], 0),
          });
        }
      } else if (item && typeof item === 'object') {
        const pt = parseRowObject(item);
        if (pt) rows.push(pt);
      }
    }
    const qObj =
      payload.quote && typeof payload.quote === 'object' ? payload.quote : payload.meta || undefined;
    const price = qObj ? toOptNum(qObj.price ?? qObj.close ?? qObj.c ?? qObj.last) : undefined;
    const prevClose = qObj
      ? toOptNum(qObj.prevClose ?? qObj.previous_close ?? qObj.pc)
      : undefined;
    return {
      candles: finalizeCandles(rows),
      quotePatch:
        price !== undefined || prevClose !== undefined ? { price, prevClose } : undefined,
    };
  }

  throw new Error('Unrecognized chart JSON structure');
}

export function parseGenericCustomQuoteJson(
  payload: any,
  stock: StockIdentifier,
  provider: CustomStockApiProvider,
  providerLabel?: string
): StockQuote {
  const src =
    payload?.['Global Quote'] ||
    (Array.isArray(payload?.data) ? payload.data[0] : payload?.data) ||
    payload?.quote ||
    payload;
  if (!src || typeof src !== 'object') {
    throw new Error('Invalid custom quote JSON');
  }

  const price = toOptNum(
    src.price ?? src.c ?? src.close ?? src.last ?? src.latestPrice ?? src['05. price']
  );
  if (price === undefined || price <= 0) {
    throw new Error('Quote payload is missing valid price');
  }
  const prevClose =
    toOptNum(src.prevClose ?? src.pc ?? src.previous_close ?? src['08. previous close']) ?? price;
  const change =
    toOptNum(src.change ?? src.d ?? src['09. change']) ??
    roundAdaptivePrice(price - prevClose, 4);
  const changePercent =
    toOptNum(src.changePercent ?? src.dp ?? src.percent_change ?? src['10. change percent']) ??
    (prevClose > 0 ? Number(((change / prevClose) * 100).toFixed(2)) : 0);

  return {
    ...stock,
    name: String(src.name || stock.name || stock.symbol),
    currency: String(src.currency || stock.currency || 'USD'),
    exchange: String(src.exchange || stock.exchange || stock.market),
    price,
    prevClose,
    open: toOptNum(src.open ?? src.o ?? src['02. open']) ?? price,
    high: toOptNum(src.high ?? src.h ?? src['03. high']) ?? price,
    low: toOptNum(src.low ?? src.l ?? src['04. low']) ?? price,
    change,
    changePercent,
    volume: toNum(src.volume ?? src.v ?? src['06. volume'], 0),
    fiftyTwoWeekHigh: toOptNum(src.fiftyTwoWeekHigh ?? src.fifty_two_week?.high),
    fiftyTwoWeekLow: toOptNum(src.fiftyTwoWeekLow ?? src.fifty_two_week?.low),
    timestamp: Date.now(),
    provider,
    ...(providerLabel ? { providerLabel } : {}),
  };
}

export function applyTemplateUrl(
  template: string,
  vars: Record<string, string>,
  auth: {
    authMode: CustomApiAuthMode;
    apiKey: string;
    authHeaderName: string;
    authQueryParam: string;
  }
): { url: string; headers: Record<string, string> } {
  const placeholderHitKey = /\{apiKey\}/i.test(template);
  let url = template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_all, key) => {
    return encodeURIComponent(vars[key] ?? '');
  });

  const parsed = validateHttpUrl(url);
  const headers: Record<string, string> = {};
  const key = auth.apiKey.trim();

  if (key) {
    if (auth.authMode === 'bearer') {
      headers.Authorization = `Bearer ${key}`;
    } else if (auth.authMode === 'header') {
      headers[auth.authHeaderName || 'X-API-Key'] = key;
    } else if (auth.authMode === 'query' && !placeholderHitKey) {
      const paramName = auth.authQueryParam || 'apikey';
      if (!parsed.searchParams.has(paramName)) {
        parsed.searchParams.set(paramName, key);
      }
    }
  }

  return { url: parsed.toString(), headers };
}

function resolveRuntimeConfig(
  override?: CustomStockApiConfigInput,
  profileId?: string
): ResolvedCustomApiRuntime {
  if (override) {
    const saved = override.id ? readCustomApiProfileDecryptedById(override.id) : null;
    const apiKey =
      override.clearApiKey === true
        ? ''
        : override.apiKey?.trim() || saved?.apiKey || '';
    return {
      profileId: override.id?.trim() || undefined,
      profileName:
        override.name?.trim() ||
        saved?.summary.name ||
        getDefaultCustomApiProfileName(override.provider),
      provider: override.provider,
      apiKey,
      baseUrl: override.baseUrl?.trim() || undefined,
      quoteUrlTemplate: override.quoteUrlTemplate?.trim() || undefined,
      chartUrlTemplate: override.chartUrlTemplate?.trim() || undefined,
      searchUrlTemplate: override.searchUrlTemplate?.trim() || undefined,
      authMode: override.authMode || 'query',
      authHeaderName: override.authHeaderName?.trim() || 'X-API-Key',
      authQueryParam: override.authQueryParam?.trim() || 'apikey',
      fallbackToBuiltin: override.fallbackToBuiltin ?? true,
      skipPersistCapability: true,
    };
  }

  const target = profileId ? readCustomApiProfileDecryptedById(profileId) : null;
  if (profileId && !target) {
    throw new Error(`Custom API profile not found: ${profileId}`);
  }
  const { summary, apiKey } = target ?? readCustomApiDecrypted();
  return {
    profileId: summary.id,
    profileName: summary.name || getDefaultCustomApiProfileName(summary.provider),
    provider: summary.provider,
    apiKey,
    baseUrl: summary.baseUrl?.trim() || undefined,
    quoteUrlTemplate: summary.quoteUrlTemplate?.trim() || undefined,
    chartUrlTemplate: summary.chartUrlTemplate?.trim() || undefined,
    searchUrlTemplate: summary.searchUrlTemplate?.trim() || undefined,
    authMode: summary.authMode || 'query',
    authHeaderName: summary.authHeaderName?.trim() || 'X-API-Key',
    authQueryParam: summary.authQueryParam?.trim() || 'apikey',
    fallbackToBuiltin: summary.fallbackToBuiltin !== false,
  };
}

function requireKey(cfg: ResolvedCustomApiRuntime): string {
  if (!cfg.apiKey.trim()) {
    throw new Error(`API Key is required for ${cfg.provider}. Please configure it in Settings.`);
  }
  return cfg.apiKey.trim();
}

function baseOrigin(cfg: ResolvedCustomApiRuntime, fallbackBase: string): string {
  const raw = (cfg.baseUrl || fallbackBase).trim().replace(/\/+$/, '');
  validateHttpUrl(raw);
  return raw;
}

// ============================================================================
// ADAPTER IMPLEMENTATIONS (Twelve Data / Finnhub / Alpha Vantage / Polygon / Custom HTTP)
// ============================================================================

async function fetchTwelveDataChart(
  stock: StockIdentifier,
  timeframe: Timeframe,
  cfg: ResolvedCustomApiRuntime,
  intradayDepth: IntradayDepth = 'standard'
): Promise<StockChartResponse> {
  const apiKey = requireKey(cfg);
  const base = baseOrigin(cfg, 'https://api.twelvedata.com');
  const sym = formatTwelveDataSymbol(stock);
  const spec = timeframeToSpec(timeframe, intradayDepth);

  const seriesUrl = `${base}/time_series?symbol=${encodeURIComponent(
    sym
  )}&interval=${encodeURIComponent(spec.tdInterval)}&outputsize=${spec.tdOutputSize}&apikey=${encodeURIComponent(
    apiKey
  )}`;
  const quoteUrl = `${base}/quote?symbol=${encodeURIComponent(sym)}&apikey=${encodeURIComponent(
    apiKey
  )}`;

  const [seriesRes, quoteRes] = await Promise.allSettled([
    fetchJsonSafe<any>(seriesUrl, {}, apiKey),
    fetchJsonSafe<any>(quoteUrl, {}, apiKey),
  ]);

  if (seriesRes.status !== 'fulfilled') throw seriesRes.reason;
  const sData = seriesRes.value;
  if (sData?.status === 'error') {
    throw new Error(sanitizeSecretError(sData.message || 'Twelve Data error', apiKey));
  }
  const { candles } = parseGenericCustomChartJson({ values: sData?.values });
  if (candles.length === 0) throw new Error(`No Twelve Data candles for ${sym}`);

  persistCustomApiHistoryCapability(
    'twelvedata',
    'full',
    cfg.skipPersistCapability,
    cfg.profileId
  );

  let quotePatch: Partial<StockQuote> | undefined;
  if (quoteRes.status === 'fulfilled' && quoteRes.value?.status !== 'error') {
    const q = quoteRes.value;
    const price = toOptNum(q.close ?? q.price);
    if (price && price > 0) {
      quotePatch = {
        name: q.name || stock.name,
        currency: q.currency || stock.currency,
        exchange: q.exchange || stock.exchange,
        price,
        prevClose: toOptNum(q.previous_close),
        open: toOptNum(q.open),
        high: toOptNum(q.high),
        low: toOptNum(q.low),
        change: toOptNum(q.change),
        changePercent: toOptNum(q.percent_change),
        volume: toOptNum(q.volume),
        fiftyTwoWeekHigh: toOptNum(q.fifty_two_week?.high),
        fiftyTwoWeekLow: toOptNum(q.fifty_two_week?.low),
      };
    }
  }

  return {
    stock,
    quote: buildQuoteFromCandles(stock, candles, 'twelvedata', quotePatch, cfg.profileName),
    timeframe,
    candles,
    provider: 'twelvedata',
    customProfileId: cfg.profileId,
    isIntraday: spec.isIntraday,
    adjustment: spec.isIntraday ? 'raw' : 'adjusted',
  };
}

async function fetchFinnhubChart(
  stock: StockIdentifier,
  timeframe: Timeframe,
  cfg: ResolvedCustomApiRuntime,
  intradayDepth: IntradayDepth = 'standard'
): Promise<StockChartResponse> {
  const apiKey = requireKey(cfg);
  const base = baseOrigin(cfg, 'https://finnhub.io/api/v1');
  const sym = formatFinnhubSymbol(stock);
  const spec = timeframeToSpec(timeframe, intradayDepth);
  const to = Math.floor(Date.now() / 1000);
  const from = to - spec.lookbackDays * 86400;

  const candlePath = isCryptoAsset(stock) ? 'crypto/candle' : 'stock/candle';
  const candleUrl = `${base}/${candlePath}?symbol=${encodeURIComponent(
    sym
  )}&resolution=${encodeURIComponent(spec.finnhubResolution)}&from=${from}&to=${to}&token=${encodeURIComponent(
    apiKey
  )}`;
  const quoteUrl = `${base}/quote?symbol=${encodeURIComponent(sym)}&token=${encodeURIComponent(
    apiKey
  )}`;

  const [cRes, qRes] = await Promise.allSettled([
    fetchJsonSafe<any>(candleUrl, {}, apiKey),
    fetchJsonSafe<any>(quoteUrl, {}, apiKey),
  ]);

  let liveQuote: StockQuote | undefined;
  let quoteAuthErr: unknown;
  if (qRes.status === 'fulfilled') {
    const q = qRes.value;
    if (q && !q.error && toOptNum(q.c)) {
      liveQuote = parseGenericCustomQuoteJson(q, stock, 'finnhub', cfg.profileName);
    }
  } else if (classifyProviderError(qRes.reason) === 'auth') {
    quoteAuthErr = qRes.reason;
  }

  if (cRes.status !== 'fulfilled') {
    if (isEntitlementRestrictionError(cRes.reason)) {
      if (quoteAuthErr) throw quoteAuthErr;
      if (liveQuote) {
        persistCustomApiHistoryCapability(
          'finnhub',
          'quote-only',
          cfg.skipPersistCapability,
          cfg.profileId
        );
      }
      throw new HistoryUnsupportedError(
        'finnhub',
        sanitizeSecretError(cRes.reason, apiKey),
        liveQuote
      );
    }
    throw cRes.reason;
  }

  const raw = cRes.value;
  if (raw?.error) {
    if (isEntitlementRestrictionError(raw.error)) {
      if (quoteAuthErr) throw quoteAuthErr;
      if (liveQuote) {
        persistCustomApiHistoryCapability(
          'finnhub',
          'quote-only',
          cfg.skipPersistCapability,
          cfg.profileId
        );
      }
      throw new HistoryUnsupportedError(
        'finnhub',
        sanitizeSecretError(raw.error, apiKey),
        liveQuote
      );
    }
    throw new Error(sanitizeSecretError(raw.error, apiKey));
  }

  const { candles } = parseGenericCustomChartJson(raw);
  if (candles.length === 0) throw new Error(`No Finnhub candles for ${sym}`);

  persistCustomApiHistoryCapability('finnhub', 'full', cfg.skipPersistCapability, cfg.profileId);

  const quotePatch: Partial<StockQuote> | undefined = liveQuote
    ? {
        price: liveQuote.price,
        prevClose: liveQuote.prevClose,
        open: liveQuote.open,
        high: liveQuote.high,
        low: liveQuote.low,
        change: liveQuote.change,
        changePercent: liveQuote.changePercent,
      }
    : undefined;

  return {
    stock,
    quote: buildQuoteFromCandles(stock, candles, 'finnhub', quotePatch, cfg.profileName),
    timeframe,
    candles,
    provider: 'finnhub',
    customProfileId: cfg.profileId,
    isIntraday: spec.isIntraday,
    adjustment: spec.isIntraday ? 'raw' : 'adjusted',
  };
}

async function fetchAlphaVantageChart(
  stock: StockIdentifier,
  timeframe: Timeframe,
  cfg: ResolvedCustomApiRuntime,
  intradayDepth: IntradayDepth = 'standard'
): Promise<StockChartResponse> {
  const apiKey = requireKey(cfg);
  const base = baseOrigin(cfg, 'https://www.alphavantage.co');
  const sym = formatAlphaVantageSymbol(stock);
  const spec = timeframeToSpec(timeframe, intradayDepth);

  const runQuery = async (fn: string, outputsize: string, interval?: string) => {
    const params = new URLSearchParams({
      function: fn,
      symbol: sym,
      apikey: apiKey,
      outputsize,
    });
    if (interval) params.set('interval', interval);
    return fetchJsonSafe<any>(`${base}/query?${params.toString()}`, {}, apiKey);
  };

  const wantsFull =
    timeframe === 'DAY' ||
    timeframe === 'WEEK' ||
    timeframe === 'MONTH' ||
    timeframe === '1Y' ||
    timeframe === 'MAX' ||
    (isDepthScopedIntradayTimeframe(timeframe) && normalizeIntradayDepth(intradayDepth) !== 'standard');
  let data = await runQuery(
    spec.avFunction,
    wantsFull ? 'full' : 'compact',
    spec.avInterval
  );
  let errText: string | undefined = data?.['Error Message'] || data?.Note || data?.Information;

  if (errText && wantsFull && isEntitlementRestrictionError(errText)) {
    data = await runQuery(spec.avFunction, 'compact', spec.avInterval);
    errText = data?.['Error Message'] || data?.Note || data?.Information;
  }

  if (errText) {
    const sanitized = sanitizeSecretError(errText, apiKey);
    if (isEntitlementRestrictionError(errText)) {
      let liveQuote: StockQuote | undefined;
      try {
        liveQuote = await fetchCustomQuoteWithRuntime(stock, cfg);
      } catch {
        // best effort live quote
      }
      if (!spec.isIntraday) {
        persistCustomApiHistoryCapability(
          'alphavantage',
          'quote-only',
          cfg.skipPersistCapability,
          cfg.profileId
        );
      }
      throw new HistoryUnsupportedError('alphavantage', sanitized, liveQuote);
    }
    throw new Error(sanitized);
  }

  const { candles } = parseGenericCustomChartJson(data);
  const trimmed =
    candles.length > spec.tdOutputSize ? candles.slice(-spec.tdOutputSize) : candles;
  if (trimmed.length === 0) throw new Error(`No Alpha Vantage candles for ${sym}`);

  if (!spec.isIntraday) {
    persistCustomApiHistoryCapability(
      'alphavantage',
      'full',
      cfg.skipPersistCapability,
      cfg.profileId
    );
  }

  return {
    stock,
    quote: buildQuoteFromCandles(stock, trimmed, 'alphavantage', undefined, cfg.profileName),
    timeframe,
    candles: trimmed,
    provider: 'alphavantage',
    customProfileId: cfg.profileId,
    isIntraday: spec.isIntraday,
    adjustment: spec.isIntraday ? 'raw' : 'adjusted',
  };
}

async function fetchPolygonChart(
  stock: StockIdentifier,
  timeframe: Timeframe,
  cfg: ResolvedCustomApiRuntime,
  intradayDepth: IntradayDepth = 'standard'
): Promise<StockChartResponse> {
  const apiKey = requireKey(cfg);
  const base = baseOrigin(cfg, 'https://api.polygon.io');
  const sym = formatPolygonSymbol(stock);
  const spec = timeframeToSpec(timeframe, intradayDepth);

  const toDate = new Date().toISOString().slice(0, 10);
  const fromDate = new Date(Date.now() - spec.lookbackDays * 86400_000).toISOString().slice(0, 10);
  const url = `${base}/v2/aggs/ticker/${encodeURIComponent(sym)}/range/${spec.polygonMult}/${spec.polygonSpan}/${fromDate}/${toDate}?adjusted=true&sort=asc&limit=5000&apiKey=${encodeURIComponent(
    apiKey
  )}`;

  const data = await fetchJsonSafe<any>(url, {}, apiKey);
  if (data?.status === 'ERROR' || data?.error) {
    throw new Error(sanitizeSecretError(data.error || data.message || 'Polygon error', apiKey));
  }
  const { candles } = parseGenericCustomChartJson({ results: data?.results });
  if (candles.length === 0) throw new Error(`No Polygon bars for ${sym}`);

  persistCustomApiHistoryCapability('polygon', 'full', cfg.skipPersistCapability, cfg.profileId);

  return {
    stock,
    quote: buildQuoteFromCandles(stock, candles, 'polygon', undefined, cfg.profileName),
    timeframe,
    candles,
    provider: 'polygon',
    customProfileId: cfg.profileId,
    isIntraday: spec.isIntraday,
    adjustment: spec.isIntraday ? 'raw' : 'adjusted',
  };
}

async function fetchGenericHttpChart(
  stock: StockIdentifier,
  timeframe: Timeframe,
  cfg: ResolvedCustomApiRuntime,
  intradayDepth: IntradayDepth = 'standard'
): Promise<StockChartResponse> {
  const depth = normalizeIntradayDepth(intradayDepth);
  const spec = timeframeToSpec(timeframe, depth);
  const tmpl = cfg.chartUrlTemplate || cfg.baseUrl;
  if (!tmpl) {
    if (cfg.quoteUrlTemplate) {
      const liveQuote = await fetchCustomQuoteWithRuntime(stock, cfg);
      persistCustomApiHistoryCapability(
        'custom-http',
        'quote-only',
        cfg.skipPersistCapability,
        cfg.profileId
      );
      throw new HistoryUnsupportedError(
        'custom-http',
        'Custom REST endpoint provides live quotes only (no chart URL template)',
        liveQuote
      );
    }
    throw new Error('Custom Chart URL Template is required.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const fromSec = nowSec - spec.lookbackDays * 86400;
  const vars = {
    symbol: stock.symbol,
    yahooSymbol: stock.yahooSymbol || stock.symbol,
    eastmoneySecid: stock.eastmoneySecid || '',
    market: stock.market,
    timeframe,
    interval: spec.genericInterval,
    depth,
    days: String(spec.lookbackDays),
    lookbackDays: String(spec.lookbackDays),
    limit: String(spec.tdOutputSize),
    outputsize: String(spec.tdOutputSize),
    from: String(fromSec),
    to: String(nowSec),
    apiKey: cfg.apiKey,
  };

  const { url, headers } = applyTemplateUrl(tmpl, vars, cfg);
  const payload = await fetchJsonSafe<any>(url, headers, cfg.apiKey);
  const { candles, quotePatch } = parseGenericCustomChartJson(payload);
  if (candles.length === 0) {
    throw new Error(`No candle bars returned for ${stock.symbol}`);
  }

  persistCustomApiHistoryCapability(
    'custom-http',
    'full',
    cfg.skipPersistCapability,
    cfg.profileId
  );

  let extraQuote = quotePatch;
  if (!extraQuote?.price && cfg.quoteUrlTemplate) {
    try {
      const qReq = applyTemplateUrl(cfg.quoteUrlTemplate, vars, cfg);
      const qPayload = await fetchJsonSafe<any>(qReq.url, qReq.headers, cfg.apiKey, 6000);
      const q = parseGenericCustomQuoteJson(qPayload, stock, 'custom-http', cfg.profileName);
      extraQuote = q;
    } catch {
      // fallback to candle-derived quote
    }
  }

  return {
    stock,
    quote: buildQuoteFromCandles(stock, candles, 'custom-http', extraQuote, cfg.profileName),
    timeframe,
    candles,
    provider: 'custom-http',
    customProfileId: cfg.profileId,
    isIntraday: spec.isIntraday,
    adjustment: spec.isIntraday ? 'raw' : 'adjusted',
  };
}

export function shouldFallbackOnCustomError(profileId?: string): boolean {
  if (profileId) {
    const target = readCustomApiStore().profiles.find((p) => p.id === profileId);
    if (target) return target.fallbackToBuiltin !== false;
  }
  return readCustomApiRecord().fallbackToBuiltin !== false;
}

export async function fetchCustomChart(
  stock: StockIdentifier,
  timeframe: Timeframe,
  override?: CustomStockApiConfigInput,
  profileId?: string,
  intradayDepth: IntradayDepth = 'standard'
): Promise<StockChartResponse> {
  const cfg = resolveRuntimeConfig(override, profileId);

  // Skip calling restricted history endpoints (e.g. Finnhub Free /stock/candle 403)
  // once quote-only capability has been auto-detected on the saved config.
  if (!override) {
    const savedSummary = profileId
      ? readCustomApiStore().profiles.find((p) => p.id === profileId)
      : readCustomApiRecord();
    const isMissingHttpChartTmpl =
      cfg.provider === 'custom-http' &&
      !cfg.chartUrlTemplate &&
      !cfg.baseUrl &&
      Boolean(cfg.quoteUrlTemplate);

    if (savedSummary?.historyCapability === 'quote-only' || isMissingHttpChartTmpl) {
      const liveQuote = await fetchCustomQuoteWithRuntime(stock, cfg);
      throw new HistoryUnsupportedError(
        cfg.provider,
        'Quote-only API tier (history auto-filled by built-in engine)',
        liveQuote
      );
    }
  }

  switch (cfg.provider) {
    case 'twelvedata':
      return fetchTwelveDataChart(stock, timeframe, cfg, intradayDepth);
    case 'finnhub':
      return fetchFinnhubChart(stock, timeframe, cfg, intradayDepth);
    case 'alphavantage':
      return fetchAlphaVantageChart(stock, timeframe, cfg, intradayDepth);
    case 'polygon':
      return fetchPolygonChart(stock, timeframe, cfg, intradayDepth);
    case 'custom-http':
      return fetchGenericHttpChart(stock, timeframe, cfg, intradayDepth);
  }
}

async function fetchCustomQuoteWithRuntime(
  stock: StockIdentifier,
  cfg: ResolvedCustomApiRuntime
): Promise<StockQuote> {
  if (cfg.provider === 'custom-http' && cfg.quoteUrlTemplate) {
    const vars = {
      symbol: stock.symbol,
      yahooSymbol: stock.yahooSymbol || stock.symbol,
      eastmoneySecid: stock.eastmoneySecid || '',
      market: stock.market,
      timeframe: '5D',
      interval: '1d',
      apiKey: cfg.apiKey,
    };
    const { url, headers } = applyTemplateUrl(cfg.quoteUrlTemplate, vars, cfg);
    const payload = await fetchJsonSafe<any>(url, headers, cfg.apiKey, 6000);
    return parseGenericCustomQuoteJson(payload, stock, 'custom-http', cfg.profileName);
  }

  if (cfg.provider === 'finnhub') {
    const apiKey = requireKey(cfg);
    const base = baseOrigin(cfg, 'https://finnhub.io/api/v1');
    const sym = formatFinnhubSymbol(stock);
    const q = await fetchJsonSafe<any>(
      `${base}/quote?symbol=${encodeURIComponent(sym)}&token=${encodeURIComponent(apiKey)}`,
      {},
      apiKey,
      6000
    );
    if (q?.error) throw new Error(sanitizeSecretError(q.error, apiKey));
    if (!toOptNum(q?.c)) throw new Error(`Finnhub quote unavailable for ${sym}`);
    return parseGenericCustomQuoteJson(q, stock, 'finnhub', cfg.profileName);
  }

  if (cfg.provider === 'twelvedata') {
    const apiKey = requireKey(cfg);
    const base = baseOrigin(cfg, 'https://api.twelvedata.com');
    const sym = formatTwelveDataSymbol(stock);
    const q = await fetchJsonSafe<any>(
      `${base}/quote?symbol=${encodeURIComponent(sym)}&apikey=${encodeURIComponent(apiKey)}`,
      {},
      apiKey,
      6000
    );
    if (q?.status === 'error') throw new Error(sanitizeSecretError(q.message, apiKey));
    return parseGenericCustomQuoteJson(q, stock, 'twelvedata', cfg.profileName);
  }

  if (cfg.provider === 'alphavantage') {
    const apiKey = requireKey(cfg);
    const base = baseOrigin(cfg, 'https://www.alphavantage.co');
    const sym = formatAlphaVantageSymbol(stock);
    const res = await fetchJsonSafe<any>(
      `${base}/query?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(sym)}&apikey=${encodeURIComponent(apiKey)}`,
      {},
      apiKey,
      6000
    );
    if (res?.['Error Message'] || res?.Note || res?.Information) {
      throw new Error(
        sanitizeSecretError(res['Error Message'] || res.Note || res.Information, apiKey)
      );
    }
    return parseGenericCustomQuoteJson(res, stock, 'alphavantage', cfg.profileName);
  }

  if (cfg.provider === 'polygon') {
    const chart = await fetchPolygonChart(stock, '1M', cfg);
    return chart.quote;
  }

  const chart = await fetchGenericHttpChart(stock, '1M', cfg);
  return chart.quote;
}

export async function fetchCustomQuote(
  stock: StockIdentifier,
  override?: CustomStockApiConfigInput,
  profileId?: string
): Promise<StockQuote> {
  return fetchCustomQuoteWithRuntime(stock, resolveRuntimeConfig(override, profileId));
}

export async function fetchCustomBatchQuotes(
  stocks: StockIdentifier[],
  override?: CustomStockApiConfigInput,
  profileId?: string
): Promise<Record<string, StockQuote>> {
  const quotes: Record<string, StockQuote> = {};
  if (stocks.length === 0) return quotes;
  const targets = stocks.slice(0, 12);
  const CONCURRENCY = 3;
  let aborted = false;

  for (let i = 0; i < targets.length && !aborted; i += CONCURRENCY) {
    const chunk = targets.slice(i, i + CONCURRENCY);
    await Promise.allSettled(
      chunk.map(async (st) => {
        try {
          quotes[st.id] = await fetchCustomQuote(st, override, profileId);
        } catch (err) {
          const kind = classifyProviderError(err);
          if (kind === 'rate-limit' || kind === 'auth') {
            aborted = true;
          }
        }
      })
    );
  }
  return quotes;
}

export async function searchCustomStocks(
  query: string,
  override?: CustomStockApiConfigInput,
  profileId?: string
): Promise<StockIdentifier[]> {
  const trimmed = query.trim();
  if (!trimmed) return POPULAR_STOCKS;
  const cfg = resolveRuntimeConfig(override, profileId);

  if (cfg.provider === 'twelvedata') {
    const apiKey = requireKey(cfg);
    const base = baseOrigin(cfg, 'https://api.twelvedata.com');
    const data = await fetchJsonSafe<any>(
      `${base}/symbol_search?symbol=${encodeURIComponent(trimmed)}&apikey=${encodeURIComponent(apiKey)}`,
      {},
      apiKey,
      6000
    );
    const arr: any[] = Array.isArray(data?.data) ? data.data : [];
    return arr.map(normalizeGenericSearchEntry).filter((x): x is StockIdentifier => Boolean(x)).slice(0, 16);
  }

  if (cfg.provider === 'finnhub') {
    const apiKey = requireKey(cfg);
    const base = baseOrigin(cfg, 'https://finnhub.io/api/v1');
    const data = await fetchJsonSafe<any>(
      `${base}/search?q=${encodeURIComponent(trimmed)}&token=${encodeURIComponent(apiKey)}`,
      {},
      apiKey,
      6000
    );
    const arr: any[] = Array.isArray(data?.result) ? data.result : [];
    return arr
      .map((r) =>
        normalizeGenericSearchEntry({
          symbol: r.symbol,
          name: r.description,
          type: r.type,
        })
      )
      .filter((x): x is StockIdentifier => Boolean(x))
      .slice(0, 16);
  }

  if (cfg.provider === 'alphavantage') {
    const apiKey = requireKey(cfg);
    const base = baseOrigin(cfg, 'https://www.alphavantage.co');
    const data = await fetchJsonSafe<any>(
      `${base}/query?function=SYMBOL_SEARCH&keywords=${encodeURIComponent(trimmed)}&apikey=${encodeURIComponent(apiKey)}`,
      {},
      apiKey,
      6000
    );
    const arr: any[] = Array.isArray(data?.bestMatches) ? data.bestMatches : [];
    return arr
      .map((r) =>
        normalizeGenericSearchEntry({
          symbol: r['1. symbol'],
          name: r['2. name'],
          type: r['3. type'],
          currency: r['8. currency'],
        })
      )
      .filter((x): x is StockIdentifier => Boolean(x))
      .slice(0, 16);
  }

  if (cfg.provider === 'polygon') {
    const apiKey = requireKey(cfg);
    const base = baseOrigin(cfg, 'https://api.polygon.io');
    const data = await fetchJsonSafe<any>(
      `${base}/v3/reference/tickers?search=${encodeURIComponent(trimmed)}&active=true&limit=16&apiKey=${encodeURIComponent(apiKey)}`,
      {},
      apiKey,
      6000
    );
    const arr: any[] = Array.isArray(data?.results) ? data.results : [];
    return arr
      .map((r) =>
        normalizeGenericSearchEntry({
          symbol: r.ticker,
          name: r.name,
          exchange: r.primary_exchange,
          currency: r.currency_name?.toUpperCase(),
          market: r.market === 'stocks' ? 'US' : undefined,
        })
      )
      .filter((x): x is StockIdentifier => Boolean(x))
      .slice(0, 16);
  }

  if (cfg.provider === 'custom-http' && cfg.searchUrlTemplate) {
    const { url, headers } = applyTemplateUrl(
      cfg.searchUrlTemplate,
      { query: trimmed, symbol: trimmed, yahooSymbol: trimmed, apiKey: cfg.apiKey },
      cfg
    );
    const payload = await fetchJsonSafe<any>(url, headers, cfg.apiKey, 6000);
    const arr: any[] =
      (Array.isArray(payload) && payload) ||
      payload?.results ||
      payload?.data ||
      payload?.items ||
      [];
    return arr
      .map(normalizeGenericSearchEntry)
      .filter((x): x is StockIdentifier => Boolean(x))
      .slice(0, 16);
  }

  return [];
}

function generateCustomApiProfileId(existingIds: Set<string>, isEmptyStore: boolean): string {
  if (isEmptyStore && !existingIds.has('capi_default')) {
    return 'capi_default';
  }
  for (let i = 0; i < 12; i++) {
    const candidate = `capi_${crypto.randomBytes(4).toString('hex')}`;
    if (!existingIds.has(candidate)) return candidate;
  }
  return `capi_${Date.now().toString(36)}`;
}

function buildUniqueProfileName(
  provider: CustomStockApiProvider,
  requestedName: string | undefined,
  existingProfiles: StoredCustomApiRecord[],
  excludeId?: string
): string {
  const trimmed = requestedName?.trim();
  if (trimmed) return trimmed.slice(0, 48);
  const base = getDefaultCustomApiProfileName(provider);
  const used = new Set(
    existingProfiles.filter((p) => p.id !== excludeId).map((p) => p.name.trim().toLowerCase())
  );
  if (!used.has(base.toLowerCase())) return base;
  for (let n = 2; n <= 99; n++) {
    const candidate = `${base} #${n}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
  return `${base} #${Date.now() % 1000}`;
}

export function listCustomApiProfiles(): CustomStockApiCollection {
  return readCustomApiCollection();
}

export function saveCustomApiProfile(input: CustomStockApiConfigInput): CustomStockApiCollection {
  const store = readCustomApiStore();
  const requestedId = input.id?.trim() || '';
  const existingIdx = requestedId ? store.profiles.findIndex((p) => p.id === requestedId) : -1;
  const existing = existingIdx >= 0 ? store.profiles[existingIdx] : undefined;

  if (!existing && store.profiles.length >= MAX_CUSTOM_API_PROFILES) {
    throw new Error(`Maximum ${MAX_CUSTOM_API_PROFILES} custom API profiles allowed.`);
  }

  const existingIds = new Set(store.profiles.map((p) => p.id));
  const targetId = existing
    ? existing.id
    : requestedId || generateCustomApiProfileId(existingIds, store.profiles.length === 0);

  const prevDecrypted = existing
    ? (readCustomApiProfileDecryptedById(existing.id)?.apiKey ?? '')
    : '';

  let encryptedApiKeyBase64 = existing?.encryptedApiKeyBase64;
  let maskedApiKey = existing?.maskedApiKey || '';
  let hasApiKey = Boolean(existing?.hasApiKey && existing?.encryptedApiKeyBase64);
  let nextPlainKey = prevDecrypted;
  let keyChanged = false;

  if (input.clearApiKey) {
    encryptedApiKeyBase64 = undefined;
    maskedApiKey = '';
    hasApiKey = false;
    nextPlainKey = '';
    keyChanged = Boolean(prevDecrypted || existing?.hasApiKey);
  } else if (input.apiKey !== undefined && input.apiKey.trim() !== '') {
    const cleanKey = input.apiKey.trim();
    keyChanged = cleanKey !== prevDecrypted;
    encryptedApiKeyBase64 = encryptApiKeyString(cleanKey);
    maskedApiKey = maskSecretTail(cleanKey);
    hasApiKey = true;
    nextPlainKey = cleanKey;
  }

  const nextBaseUrl = input.baseUrl?.trim() || '';
  const nextQuoteUrl = input.quoteUrlTemplate?.trim() || '';
  const nextChartUrl = input.chartUrlTemplate?.trim() || '';
  const nextSearchUrl = input.searchUrlTemplate?.trim() || '';

  const endpointChanged = existing
    ? existing.provider !== input.provider ||
      keyChanged ||
      Boolean(input.clearApiKey) ||
      (existing.baseUrl || '') !== nextBaseUrl ||
      (existing.chartUrlTemplate || '') !== nextChartUrl ||
      (existing.quoteUrlTemplate || '') !== nextQuoteUrl
    : true;

  const fp = getProbeFingerprint({
    provider: input.provider,
    apiKey: nextPlainKey,
    baseUrl: nextBaseUrl,
    chartUrlTemplate: nextChartUrl,
    quoteUrlTemplate: nextQuoteUrl,
  });

  let historyCapability: CustomApiHistoryCapability = existing?.historyCapability ?? 'unknown';
  if (input.provider === 'custom-http' && !nextChartUrl && !nextBaseUrl && Boolean(nextQuoteUrl)) {
    historyCapability = 'quote-only';
  } else if (recentProbedCapabilities.has(fp)) {
    historyCapability = recentProbedCapabilities.get(fp)!;
  } else if (endpointChanged) {
    historyCapability = 'unknown';
  }

  resetProviderHealth(getCustomProfileHealthKey({ id: targetId, provider: input.provider }));
  if (existing) {
    resetProviderHealth(getCustomProfileHealthKey(existing));
  }

  const nextRecord: StoredCustomApiRecord = {
    id: targetId,
    name: buildUniqueProfileName(input.provider, input.name, store.profiles, existing?.id),
    enabled: input.enabled !== undefined ? input.enabled : (existing?.enabled ?? true),
    provider: input.provider,
    baseUrl: nextBaseUrl,
    quoteUrlTemplate: nextQuoteUrl,
    chartUrlTemplate: nextChartUrl,
    searchUrlTemplate: nextSearchUrl,
    authMode: input.authMode ?? existing?.authMode ?? 'query',
    authHeaderName: input.authHeaderName?.trim() || existing?.authHeaderName || 'X-API-Key',
    authQueryParam: input.authQueryParam?.trim() || existing?.authQueryParam || 'apikey',
    fallbackToBuiltin:
      input.fallbackToBuiltin !== undefined
        ? input.fallbackToBuiltin
        : (existing?.fallbackToBuiltin ?? true),
    hasApiKey,
    maskedApiKey,
    encryptedApiKeyBase64,
    historyCapability,
    lastTestedAt: endpointChanged ? undefined : existing?.lastTestedAt,
    lastTestOk: endpointChanged ? undefined : existing?.lastTestOk,
    lastTestMessage: endpointChanged ? undefined : existing?.lastTestMessage,
  };

  const profiles =
    existingIdx >= 0
      ? store.profiles.map((p, idx) => (idx === existingIdx ? nextRecord : p))
      : [...store.profiles, nextRecord];
  const activeProfileId =
    store.activeProfileId && profiles.some((p) => p.id === store.activeProfileId)
      ? store.activeProfileId
      : nextRecord.id;

  return writeCustomApiStore({
    schemaVersion: 2,
    activeProfileId,
    profiles,
  });
}

export function saveCustomApiSettings(input: CustomStockApiConfigInput): CustomStockApiConfigSummary {
  const store = readCustomApiStore();
  const targetId = input.id?.trim() || store.activeProfileId || store.profiles[0]?.id;
  const collection = saveCustomApiProfile(targetId ? { ...input, id: targetId } : input);
  return (
    collection.profiles.find((p) =>
      targetId ? p.id === targetId : p.id === collection.activeProfileId
    ) ??
    collection.profiles[0] ??
    getDefaultCustomApiSummary()
  );
}

export function deleteCustomApiProfile(id: string): CustomStockApiCollection {
  const store = readCustomApiStore();
  const removed = store.profiles.find((p) => p.id === id);
  if (!removed) {
    return readCustomApiCollection();
  }
  resetProviderHealth(getCustomProfileHealthKey(removed));
  const profiles = store.profiles.filter((p) => p.id !== id);
  const activeProfileId =
    store.activeProfileId === id
      ? (profiles[0]?.id ?? null)
      : profiles.some((p) => p.id === store.activeProfileId)
      ? store.activeProfileId
      : (profiles[0]?.id ?? null);
  return writeCustomApiStore({
    schemaVersion: 2,
    activeProfileId,
    profiles,
  });
}

export function setActiveCustomApiProfile(id: string): CustomStockApiCollection {
  const store = readCustomApiStore();
  if (!store.profiles.some((p) => p.id === id)) {
    throw new Error(`Custom API profile not found: ${id}`);
  }
  return writeCustomApiStore({
    schemaVersion: 2,
    activeProfileId: id,
    profiles: store.profiles,
  });
}

export function reorderCustomApiProfiles(orderedIds: string[]): CustomStockApiCollection {
  const store = readCustomApiStore();
  const byId = new Map(store.profiles.map((p) => [p.id, p]));
  const reordered: StoredCustomApiRecord[] = [];
  for (const id of orderedIds) {
    const found = byId.get(id);
    if (found) {
      reordered.push(found);
      byId.delete(id);
    }
  }
  for (const rest of byId.values()) {
    reordered.push(rest);
  }
  return writeCustomApiStore({
    schemaVersion: 2,
    activeProfileId: reordered[0]?.id ?? null,
    profiles: reordered,
  });
}

export async function testCustomApiConnection(
  input: CustomStockApiConfigInput,
  symbol = 'AAPL'
): Promise<CustomStockApiTestResult> {
  const cleanSym = symbol.trim() || 'AAPL';
  const stock: StockIdentifier =
    POPULAR_STOCKS.find((p) => p.symbol.toUpperCase() === cleanSym.toUpperCase()) ?? {
      id: `US:${cleanSym.toUpperCase()}`,
      symbol: cleanSym.toUpperCase(),
      yahooSymbol: cleanSym.toUpperCase(),
      eastmoneySecid: `105.${cleanSym.toUpperCase()}`,
      name: cleanSym.toUpperCase(),
      market: 'US',
      exchange: 'NASDAQ',
      currency: 'USD',
    };

  const saved = input.id ? readCustomApiProfileDecryptedById(input.id) : null;
  const resolved = resolveRuntimeConfig(input);
  const isSavedConfigMatch = Boolean(
    saved &&
      saved.summary.provider === input.provider &&
      resolved.apiKey === saved.apiKey &&
      (saved.summary.baseUrl || '') === (resolved.baseUrl || '') &&
      (saved.summary.chartUrlTemplate || '') === (resolved.chartUrlTemplate || '') &&
      (saved.summary.quoteUrlTemplate || '') === (resolved.quoteUrlTemplate || '')
  );

  const savedHealthKey =
    isSavedConfigMatch && saved ? getCustomProfileHealthKey(saved.summary) : undefined;
  if (savedHealthKey) {
    resetProviderHealth(savedHealthKey);
  }
  const fp = getProbeFingerprint(resolved);
  const startedAt = Date.now();

  const updateSavedProfileTestStatus = (patch: {
    historyCapability?: CustomApiHistoryCapability;
    lastTestedAt: number;
    lastTestOk: boolean;
    lastTestMessage: string;
  }) => {
    if (!isSavedConfigMatch || !saved) return;
    const store = readCustomApiStore();
    const idx = store.profiles.findIndex(
      (p) => p.id === saved.summary.id && p.provider === input.provider
    );
    if (idx < 0) return;
    const profiles = store.profiles.map((p, i) => (i === idx ? { ...p, ...patch } : p));
    writeCustomApiStore({ ...store, profiles });
  };

  try {
    const chart = await fetchCustomChart(stock, '1M', input);
    const latencyMs = Math.max(1, Date.now() - startedAt);
    const message = `${stock.symbol}: ${chart.quote.price} (${chart.candles.length} bars, ${latencyMs}ms)`;

    recentProbedCapabilities.set(fp, 'full');
    if (savedHealthKey) {
      recordProviderSuccess(savedHealthKey, latencyMs);
      updateSavedProfileTestStatus({
        historyCapability: 'full',
        lastTestedAt: Date.now(),
        lastTestOk: true,
        lastTestMessage: message,
      });
    }

    return {
      ok: true,
      provider: input.provider,
      symbol: stock.symbol,
      price: chart.quote.price,
      candleCount: chart.candles.length,
      latencyMs,
      historyCapability: 'full',
      message,
    };
  } catch (err) {
    if (err instanceof HistoryUnsupportedError || isEntitlementRestrictionError(err)) {
      try {
        const liveQuote =
          err instanceof HistoryUnsupportedError && err.liveQuote
            ? err.liveQuote
            : await fetchCustomQuoteWithRuntime(stock, resolved);
        if (liveQuote && liveQuote.price > 0) {
          const latencyMs = Math.max(1, Date.now() - startedAt);
          const message = `${stock.symbol}: ${liveQuote.price} (${latencyMs}ms · quote-only API, history auto-filled)`;

          recentProbedCapabilities.set(fp, 'quote-only');
          if (savedHealthKey) {
            recordProviderSuccess(savedHealthKey, latencyMs);
            updateSavedProfileTestStatus({
              historyCapability: 'quote-only',
              lastTestedAt: Date.now(),
              lastTestOk: true,
              lastTestMessage: message,
            });
          }

          return {
            ok: true,
            provider: input.provider,
            symbol: stock.symbol,
            price: liveQuote.price,
            candleCount: 0,
            latencyMs,
            historyCapability: 'quote-only',
            message,
          };
        }
      } catch (quoteErr) {
        err = quoteErr;
      }
    }

    const latencyMs = Math.max(1, Date.now() - startedAt);
    const message = sanitizeSecretError(err, input.apiKey || resolved.apiKey);
    logWarn('customApi', `Test connection failed for ${input.provider} (${stock.symbol})`, message);

    if (savedHealthKey) {
      recordProviderFailure(savedHealthKey, err);
      updateSavedProfileTestStatus({
        lastTestedAt: Date.now(),
        lastTestOk: false,
        lastTestMessage: message,
      });
    }

    return {
      ok: false,
      provider: input.provider,
      symbol: stock.symbol,
      latencyMs,
      message,
    };
  }
}

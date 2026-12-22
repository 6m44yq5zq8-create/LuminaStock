import type {
  LanguageCode,
  NewsApiProvider,
  NewsFetchErrorCode,
  NewsProviderConfigInput,
  NewsProviderConfigSummary,
  StockIdentifier,
  StockNewsFetchResult,
  StockNewsItem,
  StockNewsRelatedItem,
} from '../shared/types';
import { isCryptoAsset, parseCryptoPair } from '../shared/cryptoUtils';
import { dedupeAndGroupNews, type RawNewsCandidate } from '../shared/newsUtils';
import { sanitizeSecretError } from './customApiService';
import { logWarn } from './logger';
import {
  encryptApiKeyString,
  maskSecretTail,
  newsProviderFileExists,
  readNewsProviderApiKey,
  readNewsProviderRecord,
  toNewsProviderSummary,
  writeNewsProviderRecord,
  type StoredNewsProviderRecord,
} from './storage';

export const VALID_NEWS_PROVIDERS: readonly NewsApiProvider[] = [
  'finnhub',
  'marketaux',
  'alphavantage',
  'alphai',
  'custom-http',
];

export const NEWS_PROVIDER_TIMEOUT_MS = 10_000;
const API_KEY_RE = /^[\x21-\x7E]{4,256}$/;

export function isValidNewsProvider(val: unknown): val is NewsApiProvider {
  return typeof val === 'string' && VALID_NEWS_PROVIDERS.includes(val as NewsApiProvider);
}

/**
 * Validates that a third-party news URL strictly uses HTTPS.
 */
export function validateHttpsNewsUrl(rawUrl: string): URL {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    throw new Error('News API URL is required.');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid News API URL.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('News API endpoint must use HTTPS.');
  }
  return parsed;
}

function resolveNewsSymbol(stock: StockIdentifier, provider: NewsApiProvider): string {
  const isCrypto = isCryptoAsset(stock);
  if (isCrypto) {
    const pair = parseCryptoPair(stock.symbol || stock.yahooSymbol || '', {
      allowBareCatalog: true,
    });
    const base = pair?.base || String(stock.symbol || '').split('-')[0].toUpperCase();
    if (provider === 'alphavantage') return `CRYPTO:${base}`;
    if (provider === 'finnhub') return `BINANCE:${base}USDT`;
    return base;
  }

  const rawSym = String(stock.symbol || '').trim();
  if (stock.market === 'US' && !rawSym.startsWith('^')) {
    return rawSym.replace(/\.US$/i, '').toUpperCase();
  }
  if (provider === 'alphavantage' || provider === 'alphai' || provider === 'marketaux') {
    return (stock.yahooSymbol || rawSym).replace(/^\^/, '').toUpperCase();
  }
  return stock.yahooSymbol || rawSym;
}

function substituteTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_all, key) =>
    encodeURIComponent(vars[key] ?? '')
  );
}

export function getNewsProviderConfig(): NewsProviderConfigSummary {
  return toNewsProviderSummary(readNewsProviderRecord());
}

export function saveNewsProviderConfig(
  input: NewsProviderConfigInput
): NewsProviderConfigSummary {
  const provider: NewsApiProvider = isValidNewsProvider(input.provider)
    ? input.provider
    : 'finnhub';
  const prev = readNewsProviderRecord();
  const enabled = Boolean(input.enabled);
  const customUrlTemplate =
    provider === 'custom-http'
      ? input.customUrlTemplate !== undefined
        ? input.customUrlTemplate.trim()
        : prev.provider === 'custom-http'
        ? prev.customUrlTemplate
        : undefined
      : undefined;

  if (provider === 'custom-http' && (enabled || customUrlTemplate)) {
    const preview = substituteTemplate(customUrlTemplate || '', {
      symbol: 'AAPL',
      yahooSymbol: 'AAPL',
      name: 'Apple',
      market: 'US',
      lang: 'en',
      apiKey: 'demo',
    });
    validateHttpsNewsUrl(preview);
  }

  const next: StoredNewsProviderRecord = {
    ...prev,
    enabled,
    provider,
    customUrlTemplate: customUrlTemplate || undefined,
  };

  if (input.clearApiKey) {
    next.encryptedApiKeyBase64 = undefined;
    next.maskedApiKey = '';
    next.hasApiKey = false;
  } else if (input.apiKey !== undefined && input.apiKey.trim() !== '') {
    const cleanKey = input.apiKey.trim();
    if (!API_KEY_RE.test(cleanKey)) {
      throw new Error('API key format looks invalid (4-256 printable characters, no spaces).');
    }
    next.encryptedApiKeyBase64 = encryptApiKeyString(cleanKey);
    next.maskedApiKey = maskSecretTail(cleanKey);
    next.hasApiKey = true;
  }

  // Keep unused feature completely off disk: never create news-provider.json while disabled and empty.
  if (
    !next.enabled &&
    !next.hasApiKey &&
    !next.customUrlTemplate &&
    !newsProviderFileExists()
  ) {
    return toNewsProviderSummary(next);
  }

  return writeNewsProviderRecord(next);
}

export interface BuiltNewsRequest {
  url: string;
  headers: Record<string, string>;
}

export function buildNewsProviderRequest(
  provider: NewsApiProvider,
  stock: StockIdentifier,
  apiKey: string,
  customUrlTemplate?: string,
  lang: LanguageCode = 'en',
  nowMs = Date.now()
): BuiltNewsRequest {
  const sym = resolveNewsSymbol(stock, provider);
  const cleanKey = String(apiKey || '').trim();

  if (provider === 'finnhub') {
    const toDate = new Date(nowMs).toISOString().slice(0, 10);
    const fromDate = new Date(nowMs - 7 * 86_400_000).toISOString().slice(0, 10);
    const url = `https://finnhub.io/api/v1/company-news?symbol=${encodeURIComponent(
      sym
    )}&from=${fromDate}&to=${toDate}`;
    validateHttpsNewsUrl(url);
    return {
      url,
      headers: {
        'X-Finnhub-Token': cleanKey,
        Accept: 'application/json',
      },
    };
  }

  if (provider === 'marketaux') {
    const url = `https://api.marketaux.com/v1/news/all?symbols=${encodeURIComponent(
      sym
    )}&filter_entities=true&limit=20&api_token=${encodeURIComponent(cleanKey)}`;
    validateHttpsNewsUrl(url);
    return {
      url,
      headers: { Accept: 'application/json' },
    };
  }

  if (provider === 'alphavantage') {
    const url = `https://www.alphavantage.co/query?function=NEWS_SENTIMENT&tickers=${encodeURIComponent(
      sym
    )}&limit=30&apikey=${encodeURIComponent(cleanKey)}`;
    validateHttpsNewsUrl(url);
    return {
      url,
      headers: { Accept: 'application/json' },
    };
  }

  if (provider === 'alphai') {
    const url = `https://api.alphai.io/api/news/?symbol=${encodeURIComponent(sym)}&collapse=story`;
    validateHttpsNewsUrl(url);
    return {
      url,
      headers: {
        Authorization: `Bearer ${cleanKey}`,
        Accept: 'application/json',
      },
    };
  }

  // custom-http
  const template = String(customUrlTemplate || '').trim();
  const placeholderHitKey = /\{apiKey\}/i.test(template);
  const url = substituteTemplate(template, {
    symbol: stock.symbol,
    yahooSymbol: stock.yahooSymbol || stock.symbol,
    name: stock.name || stock.symbol,
    market: stock.market,
    lang,
    apiKey: cleanKey,
  });
  validateHttpsNewsUrl(url);
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (cleanKey && !placeholderHitKey) {
    headers.Authorization = `Bearer ${cleanKey}`;
  }
  return { url, headers };
}

function parseTimestampMs(raw: unknown, fallbackMs: number): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw > 1e12 ? raw : raw * 1000;
  }
  if (typeof raw === 'string' && raw.trim()) {
    const s = raw.trim();
    // Alpha Vantage compact UTC format: YYYYMMDDTHHMMSS
    const avMatch = s.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})$/);
    if (avMatch) {
      const [, y, mo, d, hh, mm, ss] = avMatch;
      const ms = Date.UTC(
        Number(y),
        Number(mo) - 1,
        Number(d),
        Number(hh),
        Number(mm),
        Number(ss)
      );
      if (Number.isFinite(ms)) return ms;
    }
    const parsed = Date.parse(s);
    if (Number.isFinite(parsed)) return parsed;
    const asNum = Number(s);
    if (Number.isFinite(asNum) && asNum > 0) {
      return asNum > 1e12 ? asNum : asNum * 1000;
    }
  }
  return fallbackMs;
}

function looksLikeRateLimitMessage(msg: string): boolean {
  return /(rate\s*limit|too\s+many\s+requests|quota|limit\s+reached|standard\s+api\s+rate|frequency|429)/i.test(
    msg
  );
}

function looksLikeAuthMessage(msg: string): boolean {
  return /(invalid\s+api\s*key|unauthorized|forbidden|authentication|invalid\s+token|401|403)/i.test(
    msg
  );
}

function extractArray(payload: any, keys: readonly string[]): any[] {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  for (const key of keys) {
    if (Array.isArray(payload[key])) return payload[key];
  }
  return [];
}

function extractSourceName(raw: any, fallback = 'News'): string {
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  if (raw && typeof raw === 'object') {
    const candidate = raw.name || raw.title || raw.domain || raw.id;
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
  }
  return fallback;
}

function parseRelatedItems(rawList: any, fallbackSource: string, fallbackTs: number): StockNewsRelatedItem[] {
  if (!Array.isArray(rawList)) return [];
  const out: StockNewsRelatedItem[] = [];
  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object') continue;
    const url = String(entry.url || entry.link || entry.original_url || '').trim();
    const title = String(entry.title || entry.headline || '').trim();
    if (!url || !title) continue;
    const source = extractSourceName(
      entry.source ?? entry.publisher ?? entry.source_name ?? entry.site,
      fallbackSource
    );
    out.push({
      title,
      source,
      url,
      publishedAt: parseTimestampMs(
        entry.published_at ?? entry.published ?? entry.datetime ?? entry.created_at,
        fallbackTs
      ),
    });
  }
  return out;
}

export interface ParsedNewsPayload {
  items: RawNewsCandidate[];
  rateLimited?: boolean;
  authError?: boolean;
  errorMessage?: string;
}

export function parseNewsProviderPayload(
  provider: NewsApiProvider,
  payload: any,
  _stock?: StockIdentifier,
  nowMs = Date.now()
): ParsedNewsPayload {
  if (!payload) return { items: [] };

  // Detect provider-level API errors returned with HTTP 200
  if (!Array.isArray(payload) && typeof payload === 'object') {
    const errRaw =
      payload.Note ||
      payload.Information ||
      payload['Error Message'] ||
      (typeof payload.error === 'string' ? payload.error : payload.error?.message);
    if (typeof errRaw === 'string' && errRaw.trim()) {
      const msg = errRaw.trim();
      if (looksLikeRateLimitMessage(msg)) {
        return { items: [], rateLimited: true, errorMessage: msg };
      }
      if (looksLikeAuthMessage(msg)) {
        return { items: [], authError: true, errorMessage: msg };
      }
      return { items: [], errorMessage: msg };
    }
  }

  if (provider === 'finnhub') {
    const rows = Array.isArray(payload) ? payload : [];
    const items: RawNewsCandidate[] = [];
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue;
      const title = String(row.headline || row.title || '').trim();
      const link = String(row.url || '').trim();
      if (!title || !link) continue;
      const publishedAt = parseTimestampMs(row.datetime, nowMs);
      items.push({
        id: String(row.id || link),
        title,
        publisher: extractSourceName(row.source, 'Finnhub'),
        link,
        publishedAt,
        summary: row.summary ? String(row.summary).trim().slice(0, 220) : undefined,
      });
    }
    return { items };
  }

  if (provider === 'marketaux') {
    const rows = extractArray(payload, ['data', 'articles', 'items']);
    const items: RawNewsCandidate[] = [];
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue;
      const title = String(row.title || row.headline || '').trim();
      const link = String(row.url || row.link || '').trim();
      if (!title || !link) continue;
      const summaryRaw = row.description || row.snippet || '';
      const relatedTickers = Array.isArray(row.entities)
        ? row.entities
            .map((e: any) => (typeof e?.symbol === 'string' ? e.symbol : ''))
            .filter(Boolean)
        : undefined;
      items.push({
        id: String(row.uuid || row.id || link),
        title,
        publisher: extractSourceName(row.source, 'Marketaux'),
        link,
        publishedAt: parseTimestampMs(row.published_at ?? row.published, nowMs),
        summary: summaryRaw ? String(summaryRaw).trim().slice(0, 220) : undefined,
        relatedTickers,
      });
    }
    return { items };
  }

  if (provider === 'alphavantage') {
    const rows = extractArray(payload, ['feed', 'items']);
    const items: RawNewsCandidate[] = [];
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue;
      const title = String(row.title || '').trim();
      const link = String(row.url || '').trim();
      if (!title || !link) continue;
      const relatedTickers = Array.isArray(row.ticker_sentiment)
        ? row.ticker_sentiment
            .map((t: any) => (typeof t?.ticker === 'string' ? t.ticker : ''))
            .filter(Boolean)
        : undefined;
      items.push({
        id: String(row.url || title),
        title,
        publisher: extractSourceName(row.source ?? row.source_domain, 'Alpha Vantage'),
        link,
        publishedAt: parseTimestampMs(row.time_published, nowMs),
        summary: row.summary ? String(row.summary).trim().slice(0, 220) : undefined,
        relatedTickers,
      });
    }
    return { items };
  }

  if (provider === 'alphai') {
    const rows = extractArray(payload, ['results', 'items', 'articles', 'stories', 'news', 'data']);
    const items: RawNewsCandidate[] = [];
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue;
      const title = String(row.title || row.headline || '').trim();
      const link = String(row.url || row.link || row.original_url || '').trim();
      if (!title || !link) continue;
      const publishedAt = parseTimestampMs(
        row.published_at ?? row.published ?? row.created_at ?? row.datetime,
        nowMs
      );
      const publisher = extractSourceName(
        row.source ?? row.publisher ?? row.source_name ?? row.site,
        'AlphAI'
      );
      const summaryRaw = row.summary || row.description || row.snippet || row.ai_summary || '';
      const rawRelated = parseRelatedItems(
        row.related ?? row.related_articles ?? row.articles,
        publisher,
        publishedAt
      );
      const rawSources = Array.isArray(row.sources || row.publishers)
        ? (row.sources || row.publishers)
            .map((s: any) => extractSourceName(s, ''))
            .filter(Boolean)
        : undefined;
      const rawCount = Number(
        row.related_count ?? row.story_count ?? row.article_count ?? row.cluster_size
      );
      const storyId = row.story_id ? String(row.story_id) : undefined;
      items.push({
        id: String(row.id || row.uid || row.uuid || storyId || link),
        title,
        publisher,
        link,
        publishedAt,
        summary: summaryRaw ? String(summaryRaw).trim().slice(0, 220) : undefined,
        storyId,
        relatedCount: Number.isFinite(rawCount) && rawCount > 1 ? Math.round(rawCount) : undefined,
        relatedSources: rawSources && rawSources.length > 0 ? rawSources : undefined,
        relatedItems: rawRelated.length > 0 ? rawRelated : undefined,
      });
    }
    return { items };
  }

  // custom-http
  const rows = extractArray(payload, [
    'items',
    'articles',
    'news',
    'data',
    'feed',
    'results',
    'stories',
  ]);
  const items: RawNewsCandidate[] = [];
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const title = String(row.title || row.headline || '').trim();
    const link = String(row.url || row.link || row.original_url || '').trim();
    if (!title || !link) continue;
    const publishedAt = parseTimestampMs(
      row.published_at ??
        row.publishedAt ??
        row.published ??
        row.time_published ??
        row.datetime ??
        row.created_at,
      nowMs
    );
    const summaryRaw = row.summary || row.description || row.snippet || '';
    items.push({
      id: String(row.id || row.uuid || link),
      title,
      publisher: extractSourceName(row.publisher ?? row.source ?? row.site, 'Custom API'),
      link,
      publishedAt,
      summary: summaryRaw ? String(summaryRaw).trim().slice(0, 220) : undefined,
    });
  }
  return { items };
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

const lastSuccessMap = new Map<string, { items: StockNewsItem[]; fetchedAt: number }>();

function cacheKey(provider: NewsApiProvider, stockId: string): string {
  return `${provider}:${stockId}`;
}

export function clearNewsProviderCache(): void {
  lastSuccessMap.clear();
}

export function getCachedThirdPartyNews(
  stockId: string
): { items: StockNewsItem[]; source: NewsApiProvider } | null {
  const rec = readNewsProviderRecord();
  if (!rec.enabled) return null;
  const hit = lastSuccessMap.get(cacheKey(rec.provider, stockId));
  if (!hit || hit.items.length === 0) return null;
  return { items: hit.items, source: rec.provider };
}

export async function fetchThirdPartyNews(
  stock: StockIdentifier,
  lang: LanguageCode = 'en',
  opts?: { fetchImpl?: typeof fetch; nowMs?: number }
): Promise<StockNewsFetchResult> {
  const rec = readNewsProviderRecord();
  if (!rec.enabled) {
    return { items: [], source: 'builtin' };
  }

  const key = cacheKey(rec.provider, stock.id);
  const cached = lastSuccessMap.get(key);
  const apiKey = readNewsProviderApiKey(rec);

  const fail = (errorCode: NewsFetchErrorCode, errorMessage: string): StockNewsFetchResult => ({
    items: cached?.items ?? [],
    source: rec.provider,
    errorCode,
    errorMessage: sanitizeSecretError(errorMessage, apiKey),
    preservePrevious: true,
  });

  if (rec.provider !== 'custom-http' && !apiKey) {
    return fail('invalid-config', 'Missing API key for selected news provider.');
  }
  if (rec.provider === 'custom-http' && !rec.customUrlTemplate) {
    return fail('invalid-config', 'Missing HTTPS URL template for custom news provider.');
  }

  let req: BuiltNewsRequest;
  try {
    req = buildNewsProviderRequest(
      rec.provider,
      stock,
      apiKey,
      rec.customUrlTemplate,
      lang,
      opts?.nowMs ?? Date.now()
    );
  } catch (err) {
    return fail('invalid-config', err instanceof Error ? err.message : 'Invalid news API config.');
  }

  const fetchFn = opts?.fetchImpl ?? platformFetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NEWS_PROVIDER_TIMEOUT_MS);

  try {
    const res = await fetchFn(req.url, {
      method: 'GET',
      headers: req.headers,
      signal: controller.signal,
    });

    if (res.status === 429) {
      return fail('rate-limited', 'HTTP 429');
    }
    if (res.status === 401 || res.status === 403) {
      return fail('auth', `HTTP ${res.status}`);
    }
    if (!res.ok) {
      return fail('network', `HTTP ${res.status}`);
    }

    const payload = await res.json();
    const parsed = parseNewsProviderPayload(rec.provider, payload, stock, opts?.nowMs ?? Date.now());
    if (parsed.rateLimited) {
      return fail('rate-limited', parsed.errorMessage || 'Rate limited');
    }
    if (parsed.authError) {
      return fail('auth', parsed.errorMessage || 'Authentication failed');
    }
    if (parsed.errorMessage && parsed.items.length === 0) {
      return fail('network', parsed.errorMessage);
    }

    const grouped = dedupeAndGroupNews(parsed.items);
    lastSuccessMap.set(key, { items: grouped, fetchedAt: opts?.nowMs ?? Date.now() });
    return {
      items: grouped,
      source: rec.provider,
    };
  } catch (err) {
    const isAbort =
      err instanceof Error &&
      (err.name === 'AbortError' || /aborted|timeout/i.test(err.message));
    const message = err instanceof Error ? err.message : String(err);
    logWarn(
      'newsProvider',
      `Fetch failed for ${rec.provider} (${stock.symbol}): ${sanitizeSecretError(message, apiKey)}`
    );
    return fail(isAbort ? 'timeout' : 'network', message);
  } finally {
    clearTimeout(timer);
  }
}

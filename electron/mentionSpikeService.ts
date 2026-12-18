import type {
  MentionSpikeCheckResult,
  MentionSpikeCheckStatus,
  MentionSpikeConfigInput,
  MentionSpikeConfigSummary,
  MentionSpikeHit,
  StockIdentifier,
} from '../shared/types';
import { isCryptoAsset, parseCryptoPair } from '../shared/cryptoUtils';
import { sanitizeSecretError } from './customApiService';
import { logInfo, logWarn } from './logger';
import {
  encryptApiKeyString,
  maskSecretTail,
  readMentionSpikeApiKey,
  readMentionSpikeRecord,
  toMentionSpikeSummary,
  writeMentionSpikeRecord,
  type StoredMentionSpikeRecord,
} from './storage';

// ---------------------------------------------------------------------------
// Tunables
// ---------------------------------------------------------------------------

/** A spike needs at least this many mentions on the last complete UTC day... */
export const MENTION_SPIKE_MIN_MENTIONS = 20;
/** ...and at least this multiple of the average of the previous complete days. */
export const MENTION_SPIKE_RATIO = 2;
/** Number of complete days before the latest one that form the baseline. */
export const MENTION_SPIKE_BASELINE_DAYS = 7;
/** Days without data (null) are skipped; with fewer known days than this the result is "unknown". */
export const MENTION_SPIKE_MIN_BASELINE_POINTS = 4;
/** History windows the API accepts (a subset of what it documents). */
export const MENTION_SPIKE_ALLOWED_HISTORY_DAYS: readonly number[] = [7, 30, 90, 365];
/** Preferred window: latest day + 7 baseline days fit with room to spare. */
export const MENTION_SPIKE_HISTORY_DAYS = 30;
/** Used once if the account refuses the preferred window; remembered afterwards. */
export const MENTION_SPIKE_FALLBACK_HISTORY_DAYS = 7;
/** Upper bound of tickers checked (one request each) in one run; the first ones in watchlist order. */
export const MENTION_SPIKE_MAX_TICKERS = 10;
/** A run stops after this many failed requests in a row (network down, server errors). */
export const MENTION_SPIKE_MAX_CONSECUTIVE_FAILURES = 3;
export const MENTION_SPIKE_REQUEST_TIMEOUT_MS = 15000;
/** "Already notified" markers older than this many days are dropped. */
export const MENTION_SPIKE_NOTIFIED_RETENTION_DAYS = 14;
export const MENTION_SPIKE_API_URL = 'https://api.assetfeed.com/api/v2/get_chart_data';

/**
 * For crypto the API wants a coin slug, not a ticker. Keys are base tickers of this app's own
 * crypto catalog (shared/cryptoUtils.ts); a ticker without an entry is skipped as unknown.
 * BNB, XRP, TON, AVAX, NEAR, HBAR, WIF and BONK are left out on purpose: their slug differs
 * between data providers, so add them once the exact slug is confirmed.
 */
export const MENTION_SPIKE_CRYPTO_SLUGS: Readonly<Record<string, string>> = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  SOL: 'solana',
  DOGE: 'dogecoin',
  ADA: 'cardano',
  LINK: 'chainlink',
  SHIB: 'shiba-inu',
  PEPE: 'pepe',
  SUI: 'sui',
  DOT: 'polkadot',
  LTC: 'litecoin',
  BCH: 'bitcoin-cash',
  UNI: 'uniswap',
  AAVE: 'aave',
  ARB: 'arbitrum',
  OP: 'optimism',
  APT: 'aptos',
  ATOM: 'cosmos',
  TRX: 'tron',
  XLM: 'stellar',
  FIL: 'filecoin',
  USDT: 'tether',
  USDC: 'usd-coin',
};

const UTC_DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const US_TICKER_RE = /^[A-Z][A-Z0-9]{0,4}(?:[.-][A-Z])?$/;
const API_KEY_RE = /^[\x21-\x7E]{8,256}$/;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface MentionTarget {
  stockId: string;
  /** Ticker as shown to the user. */
  symbol: string;
  /** Exactly what is sent to the API: the ticker for stocks, the coin slug for crypto. */
  identifier: string;
  assetClass: 'stock' | 'crypto';
}

export interface MentionPoint {
  date: string;
  value: number | null;
}

export type MentionSpikeEvaluation =
  | { status: 'spike' | 'none'; day: string; mentions: number; average: number }
  | { status: 'unknown'; day: string };

export interface MentionSpikeRunOptions {
  trigger: 'auto' | 'manual';
  favorites: StockIdentifier[];
  now?: number;
  /** Called once per ticker per day with hits that have not been announced yet. */
  onSpikes?: (hits: MentionSpikeHit[]) => void;
}

type SeriesOutcome =
  | { kind: 'ok'; series: MentionPoint[] }
  | { kind: 'auth' }
  | { kind: 'quota' }
  | { kind: 'rejected' }
  | { kind: 'failed' };

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

export function utcDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addUtcDays(day: string, delta: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/** Maps a watchlist entry to what the API expects (ticker or coin slug), or null if it is not covered. */
export function resolveMentionTarget(stock: StockIdentifier): MentionTarget | null {
  if (isCryptoAsset(stock)) {
    const parsed = parseCryptoPair(stock.symbol || stock.yahooSymbol || '', { allowBareCatalog: true });
    if (!parsed) return null;
    const slug = Object.prototype.hasOwnProperty.call(MENTION_SPIKE_CRYPTO_SLUGS, parsed.base)
      ? MENTION_SPIKE_CRYPTO_SLUGS[parsed.base]
      : undefined;
    if (!slug) return null; // no known slug: unknown, not an error
    return { stockId: stock.id, symbol: parsed.base, identifier: slug, assetClass: 'crypto' };
  }
  if (stock.market === 'US' && (!stock.assetType || stock.assetType === 'EQUITY')) {
    const symbol = (stock.symbol || '').trim().toUpperCase();
    if (!US_TICKER_RE.test(symbol)) return null;
    return { stockId: stock.id, symbol, identifier: symbol, assetClass: 'stock' };
  }
  return null;
}

export function collectMentionTargets(favorites: StockIdentifier[]): MentionTarget[] {
  const seen = new Set<string>();
  const out: MentionTarget[] = [];
  for (const stock of favorites) {
    const target = resolveMentionTarget(stock);
    if (!target) continue;
    const key = `${target.assetClass}:${target.identifier}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(target);
  }
  return out;
}

/** Builds the request URL. Only class, ticker, kind and window are sent; HTTPS only. */
export function buildChartDataUrl(
  target: MentionTarget,
  days: number,
  baseUrl: string = MENTION_SPIKE_API_URL
): string {
  const url = new URL(baseUrl);
  if (url.protocol !== 'https:') {
    throw new Error('Mention spike requests must use https://.');
  }
  if (!MENTION_SPIKE_ALLOWED_HISTORY_DAYS.includes(days)) {
    throw new Error(`Unsupported history window: ${days}.`);
  }
  url.searchParams.set('class', target.assetClass);
  url.searchParams.set('identifier', target.identifier);
  url.searchParams.set('kind', 'mentions');
  url.searchParams.set('days', String(days));
  return url.toString();
}

/** Reads `data.series`; anything that is not a finite number >= 0 becomes null (unknown, never 0). */
export function parseMentionSeries(payload: unknown): MentionPoint[] | null {
  const body = payload as { success?: unknown; data?: { kind?: unknown; series?: unknown } } | null;
  if (!body || typeof body !== 'object' || body.success === false) return null;
  const data = body.data;
  if (!data || typeof data !== 'object' || !Array.isArray(data.series)) return null;
  if (data.kind !== undefined && data.kind !== 'mentions') return null;

  const points: MentionPoint[] = [];
  for (const item of data.series as Array<{ date?: unknown; value?: unknown }>) {
    const date = typeof item?.date === 'string' ? item.date.slice(0, 10) : '';
    if (!UTC_DAY_RE.test(date)) continue;
    const value = item.value;
    points.push({
      date,
      value: typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null,
    });
  }
  return points;
}

/**
 * Compares the last complete UTC day (yesterday) with the average of the 7 days before it.
 * A missing or null latest day, or too few known baseline days, is "unknown" and never an alert.
 */
export function evaluateMentionSpike(series: MentionPoint[], nowMs: number): MentionSpikeEvaluation {
  const day = addUtcDays(utcDay(nowMs), -1);
  const byDate = new Map<string, number | null>();
  for (const point of series) byDate.set(point.date, point.value);

  const latest = byDate.get(day);
  if (typeof latest !== 'number') return { status: 'unknown', day };

  const baseline: number[] = [];
  for (let i = 1; i <= MENTION_SPIKE_BASELINE_DAYS; i++) {
    const value = byDate.get(addUtcDays(day, -i));
    if (typeof value === 'number') baseline.push(value);
  }
  if (baseline.length < MENTION_SPIKE_MIN_BASELINE_POINTS) return { status: 'unknown', day };

  const average = baseline.reduce((sum, v) => sum + v, 0) / baseline.length;
  const isSpike = latest >= MENTION_SPIKE_MIN_MENTIONS && latest >= MENTION_SPIKE_RATIO * average;
  return { status: isSpike ? 'spike' : 'none', day, mentions: latest, average };
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export function getMentionSpikeConfig(): MentionSpikeConfigSummary {
  return toMentionSpikeSummary(readMentionSpikeRecord());
}

export function saveMentionSpikeConfig(input: MentionSpikeConfigInput): MentionSpikeConfigSummary {
  const existing = readMentionSpikeRecord();
  const next: StoredMentionSpikeRecord = { ...existing, enabled: Boolean(input.enabled) };

  if (input.clearApiKey) {
    next.encryptedApiKeyBase64 = undefined;
    next.maskedApiKey = '';
    next.hasApiKey = false;
    next.historyDays = undefined;
  } else if (input.apiKey !== undefined && input.apiKey.trim() !== '') {
    const cleanKey = input.apiKey.trim();
    if (!API_KEY_RE.test(cleanKey)) {
      throw new Error('API key format looks invalid (8-256 printable characters, no spaces).');
    }
    // Same helper the other stored API keys use: sealed with Electron safeStorage.
    next.encryptedApiKeyBase64 = encryptApiKeyString(cleanKey);
    next.maskedApiKey = maskSecretTail(cleanKey);
    next.hasApiKey = true;
    next.historyDays = undefined;
  }

  logInfo('mentionSpike', `Saved mention spike settings (enabled=${next.enabled})`);
  return writeMentionSpikeRecord(next);
}

// ---------------------------------------------------------------------------
// Network
// ---------------------------------------------------------------------------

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

async function requestSeries(target: MentionTarget, apiKey: string, days: number): Promise<SeriesOutcome> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), MENTION_SPIKE_REQUEST_TIMEOUT_MS);
  try {
    const res = await platformFetch(buildChartDataUrl(target, days), {
      method: 'GET',
      headers: { 'X-Api-Token': apiKey, Accept: 'application/json' },
      signal: controller.signal,
    });
    if (res.status === 401 || res.status === 403) return { kind: 'auth' };
    if (res.status === 429) return { kind: 'quota' };
    if (res.status === 400 || res.status === 404 || res.status === 422) return { kind: 'rejected' };
    if (!res.ok) return { kind: 'failed' };
    const series = parseMentionSeries(await res.json());
    return series ? { kind: 'ok', series } : { kind: 'failed' };
  } catch (err) {
    logWarn('mentionSpike', `Request failed for ${target.identifier}: ${sanitizeSecretError(err, apiKey)}`);
    return { kind: 'failed' };
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// Check runner
// ---------------------------------------------------------------------------

let checkInFlight = false;

export async function runMentionSpikeCheck(opts: MentionSpikeRunOptions): Promise<MentionSpikeCheckResult> {
  const now = opts.now ?? Date.now();
  const result = (
    status: MentionSpikeCheckStatus,
    tickers = 0,
    spikes: MentionSpikeHit[] = []
  ): MentionSpikeCheckResult => ({ status, trigger: opts.trigger, checkedAt: now, tickers, spikes });

  if (checkInFlight) return result('already-checked');

  const record = readMentionSpikeRecord();
  if (!record.enabled) return result('disabled');
  const apiKey = readMentionSpikeApiKey(record);
  if (!apiKey) return result('no-key');

  const today = utcDay(now);
  if (opts.trigger === 'auto' && record.lastCheckDay === today) return result('already-checked');

  const targets = collectMentionTargets(opts.favorites).slice(0, MENTION_SPIKE_MAX_TICKERS);
  if (targets.length === 0) return result('no-tickers');

  checkInFlight = true;
  try {
    const state: StoredMentionSpikeRecord = { ...record, lastCheckDay: today, lastCheckAt: now };
    // Count the attempt before the first request, so a crash cannot cause a second check today.
    writeMentionSpikeRecord(state);

    // Only two windows are ever requested: the preferred one, or the fallback once it has been needed.
    let days =
      record.historyDays === MENTION_SPIKE_FALLBACK_HISTORY_DAYS
        ? MENTION_SPIKE_FALLBACK_HISTORY_DAYS
        : MENTION_SPIKE_HISTORY_DAYS;
    let fallbackTried = false;
    let consecutiveFailures = 0;
    let okCount = 0;
    let failedCount = 0;
    let status: MentionSpikeCheckStatus = 'ok';
    const hits: MentionSpikeHit[] = [];

    for (const target of targets) {
      let outcome = await requestSeries(target, apiKey, days);

      // The account may not allow the preferred window: try the short one once per run.
      if (outcome.kind === 'rejected' && days > MENTION_SPIKE_FALLBACK_HISTORY_DAYS && !fallbackTried) {
        fallbackTried = true;
        const retry = await requestSeries(target, apiKey, MENTION_SPIKE_FALLBACK_HISTORY_DAYS);
        if (retry.kind === 'ok') {
          days = MENTION_SPIKE_FALLBACK_HISTORY_DAYS;
          state.historyDays = days;
        }
        outcome = retry;
      }

      if (outcome.kind === 'auth') {
        status = 'invalid-key';
        break;
      }
      if (outcome.kind === 'quota') {
        status = 'quota';
        break;
      }
      if (outcome.kind === 'failed') {
        failedCount++;
        if (++consecutiveFailures >= MENTION_SPIKE_MAX_CONSECUTIVE_FAILURES) break;
        continue;
      }
      consecutiveFailures = 0;
      if (outcome.kind === 'rejected') continue; // unsupported ticker: nothing to report

      okCount++;
      const evaluation = evaluateMentionSpike(outcome.series, now);
      if (evaluation.status === 'spike') {
        hits.push({
          stockId: target.stockId,
          symbol: target.symbol,
          day: evaluation.day,
          mentions: evaluation.mentions,
          average: evaluation.average,
        });
      }
    }

    if (status === 'ok' && okCount === 0 && failedCount > 0) status = 'error';

    // Once per ticker per data day.
    const notified: Record<string, string> = {};
    const oldestKept = addUtcDays(today, -MENTION_SPIKE_NOTIFIED_RETENTION_DAYS);
    for (const [key, day] of Object.entries(record.notified ?? {})) {
      if (day >= oldestKept) notified[key] = day;
    }
    const fresh = hits.filter((hit) => notified[hit.stockId] !== hit.day);
    for (const hit of fresh) notified[hit.stockId] = hit.day;

    state.notified = notified;
    state.lastSpikeCount = hits.length;
    writeMentionSpikeRecord(state);
    logInfo(
      'mentionSpike',
      `${opts.trigger} check: status=${status}, tickers=${targets.length}, spikes=${hits.length}, new=${fresh.length}`
    );

    if (fresh.length > 0) {
      try {
        opts.onSpikes?.(fresh);
      } catch (err) {
        logWarn('mentionSpike', `Notification failed: ${sanitizeSecretError(err, apiKey)}`);
      }
    }
    return result(status, targets.length, hits);
  } finally {
    checkInFlight = false;
  }
}

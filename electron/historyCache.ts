import fs from 'node:fs';
import path from 'node:path';
import type {
  AppSettings,
  CachedCandlesBatchItem,
  HistoryCacheStats,
  IntradayDepth,
  MarketDataProviderId,
  PriceAdjustmentType,
  StockChartResponse,
  Timeframe,
} from '../shared/types';
import {
  isDepthScopedIntradayTimeframe,
  normalizeIntradayDepth,
} from '../shared/timeframeUtils';
import { getActiveStoreDir } from './storage';

const CACHE_DIR_NAME = 'market-cache';
const META_FILE_NAME = 'cache-meta.json';
const DEFAULT_DAILY_TTL_HOURS = 24;
const DEFAULT_INTRADAY_TTL_MIN = 5;
const DEFAULT_MAX_MB = 100;

interface CacheMetaFile {
  savedRequests: number;
}

interface StoredChartCacheEntry {
  schemaVersion?: number;
  provider?: MarketDataProviderId;
  adjustment?: PriceAdjustmentType;
  intradayDepth?: IntradayDepth;
  timezoneBasis?: 'exchange' | 'utc';
  savedAt: number;
  response: StockChartResponse;
}

export function isIntradayTimeframe(tf: Timeframe): boolean {
  return tf === '1D' || tf === '5D' || tf === '15m' || tf === '1H';
}

export function resolveHistoryCacheBucket(
  sourceBucket: string,
  timeframe: Timeframe,
  intradayDepth?: IntradayDepth
): string {
  const depth = normalizeIntradayDepth(intradayDepth);
  if (isDepthScopedIntradayTimeframe(timeframe) && depth !== 'standard') {
    return `${sourceBucket}--depth-${depth}`;
  }
  return sourceBucket;
}

export function getHistoryCacheDir(baseDir?: string): string {
  const root = baseDir || getActiveStoreDir();
  return path.join(root, CACHE_DIR_NAME);
}

function sanitizeSegment(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]/g, '_');
}

function getCacheFilePath(
  sourceBucket: string,
  stockId: string,
  timeframe: Timeframe,
  baseDir?: string
): string {
  const dir = getHistoryCacheDir(baseDir);
  const name = `${sanitizeSegment(sourceBucket)}__${sanitizeSegment(stockId)}__${sanitizeSegment(
    timeframe
  )}.json`;
  return path.join(dir, name);
}

function readMeta(cacheDir: string): CacheMetaFile {
  try {
    const metaPath = path.join(cacheDir, META_FILE_NAME);
    if (!fs.existsSync(metaPath)) return { savedRequests: 0 };
    const parsed = JSON.parse(fs.readFileSync(metaPath, 'utf-8')) as Partial<CacheMetaFile>;
    return {
      savedRequests:
        typeof parsed?.savedRequests === 'number' && Number.isFinite(parsed.savedRequests)
          ? Math.max(0, Math.floor(parsed.savedRequests))
          : 0,
    };
  } catch {
    return { savedRequests: 0 };
  }
}

function writeMeta(cacheDir: string, meta: CacheMetaFile): void {
  try {
    fs.mkdirSync(cacheDir, { recursive: true });
    fs.writeFileSync(path.join(cacheDir, META_FILE_NAME), JSON.stringify(meta, null, 2), 'utf-8');
  } catch {
    // ignore meta write failures
  }
}

function incrementSavedRequests(cacheDir: string): void {
  const cur = readMeta(cacheDir);
  writeMeta(cacheDir, { savedRequests: cur.savedRequests + 1 });
}

export function computeCacheTtlMs(
  timeframe: Timeframe,
  settings?: Pick<AppSettings, 'historyCacheTtlHours' | 'historyCacheIntradayMin'>
): number {
  if (isIntradayTimeframe(timeframe)) {
    const mins = settings?.historyCacheIntradayMin ?? DEFAULT_INTRADAY_TTL_MIN;
    return Math.max(0, mins) * 60_000;
  }
  const hours = settings?.historyCacheTtlHours ?? DEFAULT_DAILY_TTL_HOURS;
  return Math.max(0, hours) * 3_600_000;
}

export function readCachedChart(opts: {
  stockId: string;
  timeframe: Timeframe;
  sourceBucket: string;
  intradayDepth?: IntradayDepth;
  expectedProvider?: MarketDataProviderId;
  settings?: Pick<
    AppSettings,
    'historyCacheEnabled' | 'historyCacheTtlHours' | 'historyCacheIntradayMin' | 'intradayDepth'
  >;
  allowStale?: boolean;
  nowMs?: number;
  baseDir?: string;
}): { response: StockChartResponse; cachedAt: number; stale: boolean } | null {
  if (opts.settings?.historyCacheEnabled === false) return null;

  const depth = normalizeIntradayDepth(opts.intradayDepth ?? opts.settings?.intradayDepth);
  const effectiveBucket = resolveHistoryCacheBucket(opts.sourceBucket, opts.timeframe, depth);
  const cacheDir = getHistoryCacheDir(opts.baseDir);
  const filePath = getCacheFilePath(
    effectiveBucket,
    opts.stockId,
    opts.timeframe,
    opts.baseDir
  );
  if (!fs.existsSync(filePath)) return null;

  try {
    const entry = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Partial<StoredChartCacheEntry>;
    if (!entry || typeof entry.savedAt !== 'number' || !entry.response?.candles?.length) {
      return null;
    }

    if (
      isDepthScopedIntradayTimeframe(opts.timeframe) &&
      entry.intradayDepth &&
      entry.intradayDepth !== depth
    ) {
      return null;
    }

    if (
      opts.expectedProvider &&
      entry.provider &&
      entry.provider !== opts.expectedProvider &&
      entry.response.provider !== opts.expectedProvider
    ) {
      return null;
    }

    const now = opts.nowMs ?? Date.now();
    const ttlMs = computeCacheTtlMs(opts.timeframe, opts.settings);
    const ageMs = Math.max(0, now - entry.savedAt);
    const isFresh = ttlMs > 0 && ageMs <= ttlMs;

    if (!isFresh && !opts.allowStale) {
      return null;
    }

    if (isFresh) {
      incrementSavedRequests(cacheDir);
    }

    const response: StockChartResponse = {
      ...entry.response,
      adjustment: entry.response.adjustment ?? entry.adjustment,
    };

    return {
      response,
      cachedAt: entry.savedAt,
      stale: !isFresh,
    };
  } catch {
    return null;
  }
}

function pruneCacheIfNeeded(cacheDir: string, maxMb: number): void {
  const maxBytes = Math.max(0.0005, maxMb) * 1024 * 1024;
  try {
    if (!fs.existsSync(cacheDir)) return;
    const files = fs
      .readdirSync(cacheDir)
      .filter((name) => name.endsWith('.json') && name !== META_FILE_NAME)
      .map((name) => {
        const fullPath = path.join(cacheDir, name);
        const st = fs.statSync(fullPath);
        return { fullPath, size: st.size, mtimeMs: st.mtimeMs };
      })
      .sort((a, b) => a.mtimeMs - b.mtimeMs); // oldest first

    let total = files.reduce((acc, f) => acc + f.size, 0);
    for (const f of files) {
      if (total <= maxBytes) break;
      try {
        fs.unlinkSync(f.fullPath);
        total -= f.size;
      } catch {
        // ignore delete error
      }
    }
  } catch {
    // ignore prune error
  }
}

export function writeCachedChart(opts: {
  stockId: string;
  timeframe: Timeframe;
  sourceBucket: string;
  intradayDepth?: IntradayDepth;
  response: StockChartResponse;
  settings?: Pick<AppSettings, 'historyCacheEnabled' | 'historyCacheMaxMb' | 'intradayDepth'>;
  nowMs?: number;
  baseDir?: string;
}): void {
  if (opts.settings?.historyCacheEnabled === false) return;
  if (!opts.response?.candles || opts.response.candles.length === 0) return;

  const depth = normalizeIntradayDepth(opts.intradayDepth ?? opts.settings?.intradayDepth);
  const effectiveBucket = resolveHistoryCacheBucket(opts.sourceBucket, opts.timeframe, depth);
  const cacheDir = getHistoryCacheDir(opts.baseDir);
  const filePath = getCacheFilePath(
    effectiveBucket,
    opts.stockId,
    opts.timeframe,
    opts.baseDir
  );

  try {
    fs.mkdirSync(cacheDir, { recursive: true });
    const historyProvider = opts.response.historyProvider ?? opts.response.provider;
    const resolvedAdjustment: PriceAdjustmentType =
      opts.response.adjustment ??
      (isIntradayTimeframe(opts.timeframe)
        ? 'raw'
        : historyProvider === 'eastmoney' || historyProvider === 'tencent' || historyProvider === 'yahoo'
        ? 'qfq'
        : 'adjusted');

    const cleanResponse: StockChartResponse = {
      ...opts.response,
      adjustment: resolvedAdjustment,
      fromCache: undefined,
      cachedAt: undefined,
      cacheStale: undefined,
      quote: { ...opts.response.quote, fromCache: undefined },
    };
    const payload: StoredChartCacheEntry = {
      schemaVersion: 2,
      provider: historyProvider,
      adjustment: resolvedAdjustment,
      intradayDepth: isDepthScopedIntradayTimeframe(opts.timeframe) ? depth : undefined,
      timezoneBasis: 'exchange',
      savedAt: opts.nowMs ?? Date.now(),
      response: cleanResponse,
    };
    fs.writeFileSync(filePath, JSON.stringify(payload), 'utf-8');
    pruneCacheIfNeeded(cacheDir, opts.settings?.historyCacheMaxMb ?? DEFAULT_MAX_MB);
  } catch {
    // ignore disk cache write failure
  }
}

const DAILY_TIMEFRAME_PRIORITY: Timeframe[] = [
  'DAY',
  '1Y',
  '6M',
  '3M',
  'YTD',
  'WEEK',
  '5Y',
  '1M',
  'MONTH',
  'MAX',
];

export function readCachedCandlesBatch(
  stockIds: string[],
  preferredTimeframe: Timeframe,
  baseDir?: string
): Record<string, CachedCandlesBatchItem> {
  const result: Record<string, CachedCandlesBatchItem> = {};
  if (!Array.isArray(stockIds) || stockIds.length === 0) return result;

  const cacheDir = getHistoryCacheDir(baseDir);
  if (!fs.existsSync(cacheDir)) return result;

  const sanitizedToId = new Map<string, string>();
  for (const id of stockIds) {
    if (typeof id === 'string' && id.trim()) {
      sanitizedToId.set(sanitizeSegment(id.trim()), id.trim());
    }
  }
  if (sanitizedToId.size === 0) return result;

  const preferIntraday = isIntradayTimeframe(preferredTimeframe);
  const candidates = new Map<
    string,
    { score: number; cachedAt: number; barCount: number; item: CachedCandlesBatchItem }
  >();

  let fileNames: string[];
  try {
    fileNames = fs.readdirSync(cacheDir);
  } catch {
    return result;
  }

  for (const name of fileNames) {
    if (!name.endsWith('.json') || name === META_FILE_NAME) continue;
    const stem = name.slice(0, -5);
    const parts = stem.split('__');
    if (parts.length !== 3) continue;
    const [, stockSeg, tfSeg] = parts;
    const originalId = sanitizedToId.get(stockSeg);
    if (!originalId) continue;

    const tf = tfSeg as Timeframe;
    if (!preferIntraday && isIntradayTimeframe(tf)) continue;

    try {
      const fullPath = path.join(cacheDir, name);
      const entry = JSON.parse(fs.readFileSync(fullPath, 'utf-8')) as Partial<StoredChartCacheEntry>;
      const candles = entry?.response?.candles;
      if (!Array.isArray(candles) || candles.length < 10) continue;

      let score = 0;
      if (tf === preferredTimeframe) {
        score = 1000;
      } else {
        const idx = DAILY_TIMEFRAME_PRIORITY.indexOf(tf);
        score = idx >= 0 ? 500 - idx * 20 : isIntradayTimeframe(tf) ? 50 : 200;
      }

      const cachedAt = typeof entry.savedAt === 'number' ? entry.savedAt : 0;
      const barCount = candles.length;
      const provider =
        entry.response?.historyProvider ?? entry.response?.provider ?? entry.provider ?? 'yahoo';
      const adjustment = entry.response?.adjustment ?? entry.adjustment;

      const prev = candidates.get(originalId);
      if (
        !prev ||
        score > prev.score ||
        (score === prev.score && cachedAt > prev.cachedAt) ||
        (score === prev.score && cachedAt === prev.cachedAt && barCount > prev.barCount)
      ) {
        candidates.set(originalId, {
          score,
          cachedAt,
          barCount,
          item: {
            stockId: originalId,
            timeframe: tf,
            provider,
            adjustment,
            cachedAt,
            candles,
          },
        });
      }
    } catch {
      // skip malformed cache file
    }
  }

  for (const [id, best] of candidates.entries()) {
    result[id] = best.item;
  }
  return result;
}

export function getHistoryCacheStats(enabled: boolean, baseDir?: string): HistoryCacheStats {
  const cacheDir = getHistoryCacheDir(baseDir);
  const meta = readMeta(cacheDir);
  let entryCount = 0;
  let totalBytes = 0;
  let oldestEntryAt: number | undefined;
  let newestEntryAt: number | undefined;

  try {
    if (fs.existsSync(cacheDir)) {
      const names = fs.readdirSync(cacheDir);
      for (const name of names) {
        if (!name.endsWith('.json') || name === META_FILE_NAME) continue;
        const st = fs.statSync(path.join(cacheDir, name));
        entryCount += 1;
        totalBytes += st.size;
        const ts = st.mtimeMs;
        oldestEntryAt = oldestEntryAt === undefined ? ts : Math.min(oldestEntryAt, ts);
        newestEntryAt = newestEntryAt === undefined ? ts : Math.max(newestEntryAt, ts);
      }
    }
  } catch {
    // ignore stat errors
  }

  return {
    enabled,
    entryCount,
    totalBytes,
    savedRequests: meta.savedRequests,
    oldestEntryAt,
    newestEntryAt,
    cacheDir,
  };
}

export function clearHistoryCache(enabled: boolean, baseDir?: string): HistoryCacheStats {
  const cacheDir = getHistoryCacheDir(baseDir);
  try {
    if (fs.existsSync(cacheDir)) {
      for (const name of fs.readdirSync(cacheDir)) {
        if (!name.endsWith('.json')) continue;
        try {
          fs.unlinkSync(path.join(cacheDir, name));
        } catch {
          // ignore individual unlink error
        }
      }
    }
  } catch {
    // ignore cleanup errors
  }
  return getHistoryCacheStats(enabled, baseDir);
}

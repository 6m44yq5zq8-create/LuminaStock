import { isCryptoAsset, toBinanceSymbol, toOkxInstId } from '../shared/cryptoUtils';
import type {
  CustomStockApiConfigSummary,
  CustomStockApiProvider,
  DataSourceHealthEntry,
  MarketCode,
  MarketDataProviderId,
  StockIdentifier,
  Timeframe,
} from '../shared/types';

export type ProviderErrorKind = 'entitlement' | 'rate-limit' | 'auth' | 'not-found' | 'transient';

const FAILURE_DECAY_MS = 10 * 60 * 1000;
const LATENCY_TIEBREAKER_STALE_MS = 5 * 60 * 1000;

interface ProviderHealthState {
  emaLatencyMs?: number;
  consecutiveFailures: number;
  cooldownUntil: number;
  lastSuccessAt?: number;
  lastFailureAt?: number;
  lastError?: string;
  lastErrorKind?: ProviderErrorKind;
}

const healthMap = new Map<string, ProviderHealthState>();

function extractErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message || err.name || 'Request failed';
  return String(err || 'Request failed');
}

/**
 * Identifies API entitlement / plan-tier errors where a free key works for quotes/search
 * but the historical candles endpoint requires a paid tier (e.g. Finnhub Free HTTP 403).
 */
export function isEntitlementRestrictionError(err: unknown): boolean {
  if (err instanceof Error && err.name === 'HistoryUnsupportedError') {
    return true;
  }
  const msg = extractErrorMessage(err);
  return /\bHTTP\s*403\b|don't have access|do not have access|not authorized|upgrade your plan|premium endpoint|paid plan|subscription required|access to this resource|not entitled/i.test(
    msg
  );
}

/**
 * Classifies provider failures so the circuit breaker applies appropriate backoff without
 * blacklisting quote-capable free APIs due to history-tier entitlement or single-symbol misses.
 */
export function classifyProviderError(err: unknown): ProviderErrorKind {
  const msg = extractErrorMessage(err);
  if (
    /\bHTTP\s*401\b|invalid api key|invalid token|unauthorized|authentication failed|incorrect api key/i.test(
      msg
    )
  ) {
    return 'auth';
  }
  if (isEntitlementRestrictionError(err)) {
    return 'entitlement';
  }
  if (
    /\bHTTP\s*(?:429|418)\b|rate limit|too many requests|quota exceeded|api call frequency|limit reached|standard api call/i.test(
      msg
    )
  ) {
    return 'rate-limit';
  }
  if (
    /\bHTTP\s*(?:400|404)\b|no data found|symbol may be delisted|does not support|no eastmoney|empty eastmoney|eastmoney quote empty|tencent quote unavailable|empty tencent|empty yahoo finance|no (?:twelve data|finnhub|alpha vantage|polygon|binance|okx|candle)|returned empty quote|invalid symbol|quote payload is missing valid price|missing valid price/i.test(
      msg
    )
  ) {
    return 'not-found';
  }
  return 'transient';
}

export function recordProviderSuccess(
  providerOrKey: string,
  latencyMs: number,
  now = Date.now()
): void {
  const prev = healthMap.get(providerOrKey);
  const clamped = Math.max(1, Math.round(latencyMs));
  const emaLatencyMs =
    prev?.emaLatencyMs !== undefined ? Math.round(prev.emaLatencyMs * 0.7 + clamped * 0.3) : clamped;

  healthMap.set(providerOrKey, {
    emaLatencyMs,
    consecutiveFailures: 0,
    cooldownUntil: 0,
    lastSuccessAt: now,
    lastFailureAt: prev?.lastFailureAt,
    lastError: undefined,
    lastErrorKind: undefined,
  });
}

export function recordProviderFailure(
  providerOrKey: string,
  err: unknown,
  now = Date.now()
): ProviderErrorKind {
  const kind = classifyProviderError(err);
  const prev = healthMap.get(providerOrKey);

  // Entitlement limits and symbol-level not-found misses must not penalize provider health or trigger cooldowns.
  if (kind === 'entitlement' || kind === 'not-found') {
    if (!prev) {
      healthMap.set(providerOrKey, {
        consecutiveFailures: 0,
        cooldownUntil: 0,
        lastErrorKind: kind,
      });
    }
    return kind;
  }

  const decayedPrevCount =
    prev &&
    prev.cooldownUntil <= now &&
    prev.lastFailureAt !== undefined &&
    now - prev.lastFailureAt > FAILURE_DECAY_MS
      ? 0
      : (prev?.consecutiveFailures ?? 0);
  const consecutiveFailures = decayedPrevCount + 1;
  let cooldownMs = 0;
  if (kind === 'rate-limit') {
    cooldownMs = 180_000;
  } else if (kind === 'auth') {
    cooldownMs = 600_000;
  } else {
    cooldownMs =
      consecutiveFailures >= 4
        ? 300_000
        : consecutiveFailures === 3
        ? 120_000
        : consecutiveFailures === 2
        ? 60_000
        : 0;
  }

  const msg = extractErrorMessage(err).replace(/\s+/g, ' ').trim().slice(0, 120);
  healthMap.set(providerOrKey, {
    emaLatencyMs: prev?.emaLatencyMs,
    consecutiveFailures,
    cooldownUntil: cooldownMs > 0 ? now + cooldownMs : 0,
    lastSuccessAt: prev?.lastSuccessAt,
    lastFailureAt: now,
    lastError: msg,
    lastErrorKind: kind,
  });

  return kind;
}

export function isProviderInCooldown(providerOrKey: string, now = Date.now()): boolean {
  const state = healthMap.get(providerOrKey);
  return Boolean(state && state.cooldownUntil > now);
}

export function getProviderEmaLatency(providerOrKey: string): number | undefined {
  return healthMap.get(providerOrKey)?.emaLatencyMs;
}

export function resetProviderHealth(providerOrKey?: string): void {
  if (providerOrKey) {
    healthMap.delete(providerOrKey);
  } else {
    healthMap.clear();
  }
}

export function isCustomApiConfigured(summary?: CustomStockApiConfigSummary | null): boolean {
  if (!summary) return false;
  if (summary.provider === 'custom-http') {
    return Boolean(
      summary.chartUrlTemplate?.trim() ||
        summary.quoteUrlTemplate?.trim() ||
        summary.baseUrl?.trim()
    );
  }
  return Boolean(summary.hasApiKey);
}

export function getCustomProfileHealthKey(
  profile: Pick<CustomStockApiConfigSummary, 'id' | 'provider'>
): string {
  return `custom:${profile.id}`;
}

export function isCustomProfileInCooldown(
  profile: Pick<CustomStockApiConfigSummary, 'id' | 'provider'>,
  now = Date.now()
): boolean {
  return (
    isProviderInCooldown(getCustomProfileHealthKey(profile), now) ||
    isProviderInCooldown(profile.provider, now)
  );
}

export function isCustomProfileUsable(summary?: CustomStockApiConfigSummary | null): boolean {
  return Boolean(summary && summary.enabled !== false && isCustomApiConfigured(summary));
}

function normalizeCustomProfilesInput(
  customInput?: CustomStockApiConfigSummary | CustomStockApiConfigSummary[] | null
): CustomStockApiConfigSummary[] {
  if (!customInput) return [];
  return Array.isArray(customInput) ? customInput : [customInput];
}

export function customProviderSupportsMarket(
  provider: CustomStockApiProvider,
  market: MarketCode,
  stock?: StockIdentifier
): boolean {
  if (stock && isCryptoAsset(stock)) {
    return true;
  }
  switch (provider) {
    case 'twelvedata':
    case 'custom-http':
      return true;
    case 'finnhub':
    case 'polygon':
      return market === 'US';
    case 'alphavantage':
      return market === 'US' || market === 'UK' || market === 'EU';
  }
}

function partitionByHealth(
  candidates: MarketDataProviderId[],
  now: number
): MarketDataProviderId[] {
  const healthy: MarketDataProviderId[] = [];
  const cooled: MarketDataProviderId[] = [];
  const seen = new Set<MarketDataProviderId>();

  for (const c of candidates) {
    if (seen.has(c)) continue;
    seen.add(c);
    if (isProviderInCooldown(c, now)) {
      cooled.push(c);
    } else {
      healthy.push(c);
    }
  }
  return [...healthy, ...cooled];
}

function supportsTencentMarket(stock: StockIdentifier): boolean {
  if (stock.symbol.startsWith('^') || stock.market === 'GLOBAL') return false;
  return (
    stock.market === 'SH' ||
    stock.market === 'SZ' ||
    stock.market === 'BJ' ||
    stock.market === 'HK' ||
    stock.market === 'US'
  );
}

export type BuiltinProviderId = 'eastmoney' | 'tencent' | 'yahoo' | 'binance' | 'okx';

function buildOrderedBuiltins(
  stock: StockIdentifier,
  now: number,
  timeframe?: Timeframe
): BuiltinProviderId[] {
  if (isCryptoAsset(stock)) {
    const orderedCrypto: MarketDataProviderId[] = [];
    if (toBinanceSymbol(stock)) orderedCrypto.push('binance');
    if (toOkxInstId(stock)) orderedCrypto.push('okx');
    orderedCrypto.push('yahoo');
    return partitionByHealth(orderedCrypto, now) as BuiltinProviderId[];
  }

  const isCnHk =
    stock.market === 'SH' ||
    stock.market === 'SZ' ||
    stock.market === 'BJ' ||
    stock.market === 'HK';

  const hasEm = Boolean(stock.eastmoneySecid);
  const hasTc = supportsTencentMarket(stock);
  const tencentIntradayUnsupported =
    timeframe === '5D' || timeframe === '15m' || timeframe === '1H';

  let ordered: MarketDataProviderId[];
  if (isCnHk) {
    ordered = [];
    if (hasEm) ordered.push('eastmoney');
    if (tencentIntradayUnsupported) {
      ordered.push('yahoo');
      if (hasTc) ordered.push('tencent');
    } else {
      if (hasTc) ordered.push('tencent');
      ordered.push('yahoo');
    }
  } else if (hasEm || hasTc) {
    ordered = ['yahoo'];
    if (hasEm) ordered.push('eastmoney');
    if (hasTc) ordered.push('tencent');
    // Latency tie-breaker when Yahoo was recently observed severely sluggish relative to healthy Eastmoney on US listings
    if (
      stock.market === 'US' &&
      !isProviderInCooldown('yahoo', now) &&
      hasEm &&
      !isProviderInCooldown('eastmoney', now)
    ) {
      const yahooState = healthMap.get('yahoo');
      const yahooFresh =
        yahooState?.lastSuccessAt !== undefined &&
        now - yahooState.lastSuccessAt < LATENCY_TIEBREAKER_STALE_MS;
      const yahooEma = yahooState?.emaLatencyMs;
      const emEma = getProviderEmaLatency('eastmoney');
      if (
        yahooFresh &&
        yahooEma !== undefined &&
        emEma !== undefined &&
        yahooEma > 1800 &&
        emEma < yahooEma * 0.45
      ) {
        ordered = tencentIntradayUnsupported
          ? ['eastmoney', 'yahoo', ...(hasTc ? (['tencent'] as MarketDataProviderId[]) : [])]
          : ['eastmoney', ...(hasTc ? (['tencent'] as MarketDataProviderId[]) : []), 'yahoo'];
      }
    }
  } else {
    ordered = ['yahoo'];
  }

  return partitionByHealth(ordered, now) as BuiltinProviderId[];
}

function isCustomEligibleForAuto(
  stock: StockIdentifier,
  customSummary?: CustomStockApiConfigSummary | null,
  now = Date.now()
): customSummary is CustomStockApiConfigSummary {
  if (!customSummary || !isCustomProfileUsable(customSummary)) return false;
  if (isCustomProfileInCooldown(customSummary, now)) return false;
  if (!customProviderSupportsMarket(customSummary.provider, stock.market, stock)) return false;
  if (
    (stock.symbol.startsWith('^') || stock.assetType === 'INDEX') &&
    customSummary.provider !== 'custom-http'
  ) {
    return false;
  }

  const isCnHk =
    stock.market === 'SH' ||
    stock.market === 'SZ' ||
    stock.market === 'BJ' ||
    stock.market === 'HK';
  // Keep CN A-shares & HK fast and quota-free via Eastmoney unless user configured their own REST endpoint
  if (isCnHk && customSummary.provider !== 'custom-http') {
    return false;
  }
  return true;
}

export type ChartRouteStep =
  | { kind: 'custom'; profile: CustomStockApiConfigSummary }
  | { kind: 'builtin'; provider: BuiltinProviderId };

export interface AutoChartPlan {
  chartCandidates: MarketDataProviderId[];
  steps: ChartRouteStep[];
  customChartProfiles: CustomStockApiConfigSummary[];
  enrichQuoteWithCustom: boolean;
  customProvider?: CustomStockApiProvider;
  customQuoteProfile?: CustomStockApiConfigSummary;
  quoteOnlyProfiles: CustomStockApiConfigSummary[];
}

/**
 * Builds an ordered execution plan for Smart Auto chart loading across up to 3 custom profiles:
 * - Selects fastest healthy built-in source by market affinity, timeframe fidelity & recent latency
 * - Integrates enabled, healthy Custom Stock API profiles for supported markets in priority order
 * - Automatically switches to Hybrid Fusion when eligible custom profiles are quote-only (e.g. Finnhub Free)
 */
export function buildAutoChartPlan(
  stock: StockIdentifier,
  customInput?: CustomStockApiConfigSummary | CustomStockApiConfigSummary[] | null,
  now = Date.now(),
  timeframe?: Timeframe
): AutoChartPlan {
  const builtins = buildOrderedBuiltins(stock, now, timeframe);
  const eligible = normalizeCustomProfilesInput(customInput).filter((p) =>
    isCustomEligibleForAuto(stock, p, now)
  );

  if (eligible.length === 0) {
    return {
      chartCandidates: builtins,
      steps: builtins.map((provider) => ({ kind: 'builtin' as const, provider })),
      customChartProfiles: [],
      enrichQuoteWithCustom: false,
      quoteOnlyProfiles: [],
    };
  }

  const customChartProfiles = eligible.filter((p) => p.historyCapability !== 'quote-only');
  const quoteOnlyProfiles = eligible.filter((p) => p.historyCapability === 'quote-only');

  if (customChartProfiles.length === 0) {
    return {
      chartCandidates: builtins,
      steps: builtins.map((provider) => ({ kind: 'builtin' as const, provider })),
      customChartProfiles: [],
      enrichQuoteWithCustom: true,
      customProvider: quoteOnlyProfiles[0].provider,
      customQuoteProfile: quoteOnlyProfiles[0],
      quoteOnlyProfiles,
    };
  }

  const steps: ChartRouteStep[] = [
    ...customChartProfiles.map((profile) => ({ kind: 'custom' as const, profile })),
    ...builtins.map((provider) => ({ kind: 'builtin' as const, provider })),
  ];

  const chartCandidates = partitionByHealth(
    [...customChartProfiles.map((p) => p.provider), ...builtins],
    now
  );

  return {
    chartCandidates,
    steps,
    customChartProfiles,
    enrichQuoteWithCustom: quoteOnlyProfiles.length > 0,
    customProvider: customChartProfiles[0].provider,
    customQuoteProfile: quoteOnlyProfiles[0],
    quoteOnlyProfiles,
  };
}

/**
 * Builds ordered quote execution steps (healthy eligible custom profiles first, then built-ins).
 */
export function buildAutoQuoteProfilePlan(
  stock: StockIdentifier,
  customInput?: CustomStockApiConfigSummary | CustomStockApiConfigSummary[] | null,
  now = Date.now()
): ChartRouteStep[] {
  const builtins = buildOrderedBuiltins(stock, now);
  const eligible = normalizeCustomProfilesInput(customInput).filter((p) =>
    isCustomEligibleForAuto(stock, p, now)
  );
  return [
    ...eligible.map((profile) => ({ kind: 'custom' as const, profile })),
    ...builtins.map((provider) => ({ kind: 'builtin' as const, provider })),
  ];
}

/**
 * Builds an ordered provider list for single-symbol Smart Auto quote requests.
 */
export function buildAutoQuotePlan(
  stock: StockIdentifier,
  customInput?: CustomStockApiConfigSummary | CustomStockApiConfigSummary[] | null,
  now = Date.now()
): MarketDataProviderId[] {
  const builtins = buildOrderedBuiltins(stock, now);
  const eligible = normalizeCustomProfilesInput(customInput).filter((p) =>
    isCustomEligibleForAuto(stock, p, now)
  );
  if (eligible.length === 0) {
    return builtins;
  }
  return partitionByHealth([...eligible.map((p) => p.provider), ...builtins], now);
}

/**
 * Returns live health/cooldown/latency snapshots for built-in and usable custom profiles.
 */
export function getDataSourceHealthSnapshot(
  customInput?: CustomStockApiConfigSummary | CustomStockApiConfigSummary[] | null,
  now = Date.now()
): DataSourceHealthEntry[] {
  const builtins: BuiltinProviderId[] = ['eastmoney', 'tencent', 'yahoo', 'binance', 'okx'];
  const entries: DataSourceHealthEntry[] = builtins.map((provider) => {
    const state = healthMap.get(provider);
    const inCooldown = Boolean(state && state.cooldownUntil > now);
    const cooldownRemainingSec = inCooldown
      ? Math.max(1, Math.ceil((state!.cooldownUntil - now) / 1000))
      : 0;
    return {
      provider,
      healthy: !inCooldown,
      inCooldown,
      cooldownRemainingSec,
      emaLatencyMs: state?.emaLatencyMs,
      consecutiveFailures: state?.consecutiveFailures ?? 0,
      lastError: inCooldown ? state?.lastError : undefined,
    };
  });

  const usableCustom = normalizeCustomProfilesInput(customInput).filter((p) =>
    isCustomProfileUsable(p)
  );

  for (const profile of usableCustom) {
    const state =
      healthMap.get(getCustomProfileHealthKey(profile)) ?? healthMap.get(profile.provider);
    const inCooldown = Boolean(state && state.cooldownUntil > now);
    const cooldownRemainingSec = inCooldown
      ? Math.max(1, Math.ceil((state!.cooldownUntil - now) / 1000))
      : 0;

    entries.push({
      id: profile.id,
      label: profile.name,
      provider: profile.provider,
      healthy: !inCooldown,
      inCooldown,
      cooldownRemainingSec,
      emaLatencyMs: state?.emaLatencyMs,
      consecutiveFailures: state?.consecutiveFailures ?? 0,
      capability: profile.historyCapability ?? 'unknown',
      lastError: inCooldown ? state?.lastError : undefined,
    });
  }

  return entries;
}

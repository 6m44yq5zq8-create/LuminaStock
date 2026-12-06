import type {
  CustomStockApiConfigSummary,
  CustomStockApiProvider,
  DataSourceHealthEntry,
  MarketCode,
  MarketDataProviderId,
  StockIdentifier,
} from '../shared/types';

export type ProviderErrorKind = 'entitlement' | 'rate-limit' | 'auth' | 'transient';

interface ProviderHealthState {
  emaLatencyMs?: number;
  consecutiveFailures: number;
  cooldownUntil: number;
  lastSuccessAt?: number;
  lastFailureAt?: number;
  lastError?: string;
  lastErrorKind?: ProviderErrorKind;
}

const healthMap = new Map<MarketDataProviderId, ProviderHealthState>();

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
 * blacklisting quote-capable free APIs due to history-tier entitlement errors.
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
    /\bHTTP\s*429\b|rate limit|too many requests|quota exceeded|api call frequency|limit reached|standard api call/i.test(
      msg
    )
  ) {
    return 'rate-limit';
  }
  return 'transient';
}

export function recordProviderSuccess(
  provider: MarketDataProviderId,
  latencyMs: number,
  now = Date.now()
): void {
  const prev = healthMap.get(provider);
  const clamped = Math.max(1, Math.round(latencyMs));
  const emaLatencyMs =
    prev?.emaLatencyMs !== undefined ? Math.round(prev.emaLatencyMs * 0.7 + clamped * 0.3) : clamped;

  healthMap.set(provider, {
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
  provider: MarketDataProviderId,
  err: unknown,
  now = Date.now()
): ProviderErrorKind {
  const kind = classifyProviderError(err);
  const prev = healthMap.get(provider);

  // Entitlement limits apply to specific endpoints (e.g. Finnhub /stock/candle 403)
  // while /quote and /search remain healthy — never cool down the whole provider for it.
  if (kind === 'entitlement') {
    if (!prev) {
      healthMap.set(provider, {
        consecutiveFailures: 0,
        cooldownUntil: 0,
        lastErrorKind: 'entitlement',
      });
    }
    return 'entitlement';
  }

  const consecutiveFailures = (prev?.consecutiveFailures ?? 0) + 1;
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
  healthMap.set(provider, {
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

export function isProviderInCooldown(provider: MarketDataProviderId, now = Date.now()): boolean {
  const state = healthMap.get(provider);
  return Boolean(state && state.cooldownUntil > now);
}

export function getProviderEmaLatency(provider: MarketDataProviderId): number | undefined {
  return healthMap.get(provider)?.emaLatencyMs;
}

export function resetProviderHealth(provider?: MarketDataProviderId): void {
  if (provider) {
    healthMap.delete(provider);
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

export function customProviderSupportsMarket(
  provider: CustomStockApiProvider,
  market: MarketCode
): boolean {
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

function buildOrderedBuiltins(stock: StockIdentifier, now: number): MarketDataProviderId[] {
  const isCnHk =
    stock.market === 'SH' ||
    stock.market === 'SZ' ||
    stock.market === 'BJ' ||
    stock.market === 'HK';

  const hasEm = Boolean(stock.eastmoneySecid);
  const hasTc = supportsTencentMarket(stock);

  let ordered: MarketDataProviderId[];
  if (isCnHk) {
    ordered = [];
    if (hasEm) ordered.push('eastmoney');
    if (hasTc) ordered.push('tencent');
    ordered.push('yahoo');
  } else if (hasEm || hasTc) {
    ordered = ['yahoo'];
    if (hasEm) ordered.push('eastmoney');
    if (hasTc) ordered.push('tencent');
    // Latency tie-breaker when Yahoo is severely sluggish relative to healthy Eastmoney/Tencent on US listings
    if (
      stock.market === 'US' &&
      !isProviderInCooldown('yahoo', now) &&
      hasEm &&
      !isProviderInCooldown('eastmoney', now)
    ) {
      const yahooEma = getProviderEmaLatency('yahoo');
      const emEma = getProviderEmaLatency('eastmoney');
      if (yahooEma !== undefined && emEma !== undefined && yahooEma > 1800 && emEma < yahooEma * 0.45) {
        ordered = ['eastmoney', ...(hasTc ? (['tencent'] as MarketDataProviderId[]) : []), 'yahoo'];
      }
    }
  } else {
    ordered = ['yahoo'];
  }

  return partitionByHealth(ordered, now);
}

function isCustomEligibleForAuto(
  stock: StockIdentifier,
  customSummary?: CustomStockApiConfigSummary | null,
  now = Date.now()
): customSummary is CustomStockApiConfigSummary {
  if (!customSummary || !isCustomApiConfigured(customSummary)) return false;
  if (isProviderInCooldown(customSummary.provider, now)) return false;
  if (!customProviderSupportsMarket(customSummary.provider, stock.market)) return false;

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

export interface AutoChartPlan {
  chartCandidates: MarketDataProviderId[];
  enrichQuoteWithCustom: boolean;
  customProvider?: CustomStockApiProvider;
}

/**
 * Builds an ordered execution plan for Smart Auto chart loading:
 * - Selects fastest healthy built-in source by market affinity & measured latency
 * - Integrates a configured, healthy Custom Stock API for supported markets
 * - Automatically switches to Hybrid Fusion when the custom API is quote-only (e.g. Finnhub Free)
 */
export function buildAutoChartPlan(
  stock: StockIdentifier,
  customSummary?: CustomStockApiConfigSummary | null,
  now = Date.now()
): AutoChartPlan {
  const builtins = buildOrderedBuiltins(stock, now);
  if (!isCustomEligibleForAuto(stock, customSummary, now)) {
    return {
      chartCandidates: builtins,
      enrichQuoteWithCustom: false,
    };
  }

  if (customSummary.historyCapability === 'quote-only') {
    return {
      chartCandidates: builtins,
      enrichQuoteWithCustom: true,
      customProvider: customSummary.provider,
    };
  }

  return {
    chartCandidates: partitionByHealth([customSummary.provider, ...builtins], now),
    enrichQuoteWithCustom: false,
    customProvider: customSummary.provider,
  };
}

/**
 * Builds an ordered provider list for single-symbol Smart Auto quote requests.
 */
export function buildAutoQuotePlan(
  stock: StockIdentifier,
  customSummary?: CustomStockApiConfigSummary | null,
  now = Date.now()
): MarketDataProviderId[] {
  const builtins = buildOrderedBuiltins(stock, now);
  if (!isCustomEligibleForAuto(stock, customSummary, now)) {
    return builtins;
  }
  return partitionByHealth([customSummary.provider, ...builtins], now);
}

/**
 * Returns live health/cooldown/latency snapshots for built-in and configured custom providers.
 */
export function getDataSourceHealthSnapshot(
  customSummary?: CustomStockApiConfigSummary | null,
  now = Date.now()
): DataSourceHealthEntry[] {
  const providers: MarketDataProviderId[] = ['eastmoney', 'tencent', 'yahoo'];
  if (customSummary && isCustomApiConfigured(customSummary)) {
    providers.push(customSummary.provider);
  }

  return providers.map((provider) => {
    const state = healthMap.get(provider);
    const inCooldown = Boolean(state && state.cooldownUntil > now);
    const cooldownRemainingSec = inCooldown
      ? Math.max(1, Math.ceil((state!.cooldownUntil - now) / 1000))
      : 0;
    const isCustom = provider !== 'eastmoney' && provider !== 'yahoo' && provider !== 'tencent';

    return {
      provider,
      healthy: !inCooldown,
      inCooldown,
      cooldownRemainingSec,
      emaLatencyMs: state?.emaLatencyMs,
      consecutiveFailures: state?.consecutiveFailures ?? 0,
      capability:
        isCustom && customSummary?.provider === provider
          ? customSummary.historyCapability ?? 'unknown'
          : undefined,
      lastError: inCooldown ? state?.lastError : undefined,
    };
  });
}

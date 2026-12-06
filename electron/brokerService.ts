import type {
  BrokerConnectionInput,
  BrokerConnectionSummary,
  BrokerSyncResult,
  StockIdentifier,
  StockPosition,
} from '../shared/types';
import { normalizeBrokerSymbol } from '../shared/symbolNormalizer';
import {
  deleteBrokerConnectionRecord,
  encryptBrokerSecrets,
  readBrokerConnectionDecrypted,
  readBrokerConnectionSummaries,
  type StoredBrokerRecord,
  type StoredBrokerSecrets,
  updateBrokerConnectionStatus,
  upsertBrokerConnection,
} from './storage';
import { logWarn } from './logger';

const REQUEST_TIMEOUT_MS = 10000;

async function brokerFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    try {
      const electronMod = require('electron');
      if (electronMod?.net?.fetch) {
        return (await electronMod.net.fetch(url, {
          ...init,
          signal: controller.signal,
        } as any)) as unknown as Response;
      }
    } catch {
      // Standalone Node fallback for offline tests
    }
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export function maskSecret(secret?: string): string {
  const clean = (secret || '').trim();
  if (!clean) return '••••';
  if (clean.length <= 6) return `${clean[0]}••••${clean[clean.length - 1]}`;
  return `${clean.slice(0, 3)}••••${clean.slice(-3)}`;
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function parseXmlAttributes(attrString: string): Record<string, string> {
  const out: Record<string, string> = {};
  const attrRegex = /([A-Za-z0-9_:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(attrString)) !== null) {
    out[match[1]] = decodeXmlEntities(match[2] ?? match[3] ?? '');
  }
  return out;
}

/**
 * Pure parser for IBKR Flex Web Service XML <OpenPosition> nodes.
 */
export function parseIbkrFlexXml(
  xml: string,
  accountId: string,
  accountName: string
): { positions: StockPosition[]; stocks: StockIdentifier[] } {
  const positions: StockPosition[] = [];
  const stocks: StockIdentifier[] = [];
  const seen = new Map<string, number>();

  const tagRegex = /<OpenPosition\b([^>]*)\/?>/gi;
  let match: RegExpExecArray | null;
  const now = Date.now();

  while ((match = tagRegex.exec(xml)) !== null) {
    const attrs = parseXmlAttributes(match[1]);
    const assetCat = (attrs.assetCategory || 'STK').toUpperCase();
    // Focus on equities/ETFs; skip FX cash balances if exported
    if (assetCat === 'CASH') continue;

    const rawSym = (attrs.symbol || '').trim();
    const shares = Number(attrs.position || attrs.quantity || 0);
    let avgCost = Number(attrs.costBasisPrice || attrs.openPrice || attrs.markPrice || 0);
    if ((!Number.isFinite(avgCost) || avgCost <= 0) && shares !== 0) {
      const costMoney = Number(attrs.costBasisMoney || 0);
      if (Number.isFinite(costMoney) && costMoney > 0) {
        avgCost = Math.abs(costMoney / shares);
      }
    }

    if (!rawSym || !Number.isFinite(shares) || shares <= 0 || !Number.isFinite(avgCost) || avgCost <= 0) {
      continue;
    }

    const stock = normalizeBrokerSymbol(
      rawSym,
      undefined,
      attrs.listingExchange || attrs.exchange,
      attrs.currency,
      attrs.description || rawSym
    );

    const existingIdx = seen.get(stock.id);
    if (existingIdx !== undefined) {
      const prev = positions[existingIdx];
      const totalShares = prev.shares + shares;
      prev.avgCost = Number(
        ((prev.shares * prev.avgCost + shares * avgCost) / totalShares).toFixed(4)
      );
      prev.shares = totalShares;
    } else {
      seen.set(stock.id, positions.length);
      stocks.push(stock);
      positions.push({
        stockId: stock.id,
        shares,
        avgCost: Number(avgCost.toFixed(4)),
        updatedAt: now,
        accountId,
        accountName,
        source: 'ibkr-flex',
        stockSnapshot: stock,
      });
    }
  }

  return { positions, stocks };
}

function validateLocalBridgeUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid local bridge URL.');
  }
  if (parsed.protocol !== 'http:') {
    throw new Error('Local bridge URL must use http:// on localhost / 127.0.0.1.');
  }
  if (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') {
    throw new Error('Local bridge is restricted strictly to 127.0.0.1 or localhost.');
  }
  return parsed;
}

export function saveBrokerConnection(input: BrokerConnectionInput): BrokerConnectionSummary {
  const existing = input.id ? readBrokerConnectionDecrypted(input.id) : null;
  const id = input.id || `brk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const accountName = (input.accountName || '').trim() || input.provider.toUpperCase();

  let secrets: StoredBrokerSecrets;
  let maskedCredential = existing?.summary.maskedCredential || '••••';

  if (input.provider === 'alpaca') {
    const apiKey = (input.apiKey || existing?.secrets.apiKey || '').trim();
    const apiSecret = (input.apiSecret || existing?.secrets.apiSecret || '').trim();
    if (!apiKey || !apiSecret) {
      throw new Error('Alpaca API Key ID and Secret are required.');
    }
    secrets = { apiKey, apiSecret };
    maskedCredential = maskSecret(apiKey);
  } else if (input.provider === 'ibkr-flex') {
    const flexToken = (input.flexToken || existing?.secrets.flexToken || '').trim();
    const queryId = (input.queryId || existing?.summary.queryId || '').trim();
    if (!flexToken || !queryId) {
      throw new Error('IBKR Flex Token and Query ID are required.');
    }
    secrets = { flexToken };
    maskedCredential = `${maskSecret(flexToken)} · Q#${queryId}`;
  } else {
    const bridgeUrl = (input.bridgeUrl || existing?.summary.bridgeUrl || '').trim();
    validateLocalBridgeUrl(bridgeUrl);
    const bridgeToken = (input.bridgeToken ?? existing?.secrets.bridgeToken ?? '').trim();
    secrets = { bridgeToken };
    maskedCredential = bridgeUrl;
  }

  const record: StoredBrokerRecord = {
    id,
    provider: input.provider,
    accountName,
    paper: input.provider === 'alpaca' ? Boolean(input.paper) : undefined,
    maskedCredential,
    queryId: input.provider === 'ibkr-flex' ? (input.queryId || existing?.summary.queryId || '').trim() : undefined,
    bridgeUrl: input.provider === 'local-bridge' ? (input.bridgeUrl || existing?.summary.bridgeUrl || '').trim() : undefined,
    lastSyncedAt: existing?.summary.lastSyncedAt,
    lastSyncCount: existing?.summary.lastSyncCount,
    lastError: existing?.summary.lastError,
    createdAt: existing?.summary.createdAt || Date.now(),
    encryptedSecretBase64: encryptBrokerSecrets(secrets),
  };

  return upsertBrokerConnection(record);
}

export function listBrokerConnections(): BrokerConnectionSummary[] {
  return readBrokerConnectionSummaries();
}

export function deleteBrokerConnection(id: string): void {
  deleteBrokerConnectionRecord(id);
}

async function syncAlpaca(
  summary: BrokerConnectionSummary,
  secrets: StoredBrokerSecrets
): Promise<{ positions: StockPosition[]; stocks: StockIdentifier[] }> {
  const baseUrl = summary.paper ? 'https://paper-api.alpaca.markets' : 'https://api.alpaca.markets';
  const res = await brokerFetch(`${baseUrl}/v2/positions`, {
    method: 'GET',
    headers: {
      'APCA-API-KEY-ID': secrets.apiKey || '',
      'APCA-API-SECRET-KEY': secrets.apiSecret || '',
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Alpaca HTTP ${res.status}${body ? `: ${body.slice(0, 140)}` : ''}`);
  }
  const rows = (await res.json()) as Array<Record<string, any>>;
  const positions: StockPosition[] = [];
  const stocks: StockIdentifier[] = [];
  const now = Date.now();

  for (const r of Array.isArray(rows) ? rows : []) {
    const sym = String(r.symbol || '').trim();
    const shares = Number(r.qty ?? r.quantity ?? 0);
    const avgCost = Number(r.avg_entry_price ?? r.cost_basis_price ?? 0);
    if (!sym || !Number.isFinite(shares) || shares <= 0 || !Number.isFinite(avgCost) || avgCost <= 0) {
      continue;
    }
    const stock = normalizeBrokerSymbol(sym, 'US', String(r.exchange || ''), 'USD', sym);
    stocks.push(stock);
    positions.push({
      stockId: stock.id,
      shares,
      avgCost: Number(avgCost.toFixed(4)),
      updatedAt: now,
      accountId: summary.id,
      accountName: summary.accountName,
      source: 'alpaca',
      stockSnapshot: stock,
    });
  }
  return { positions, stocks };
}

async function sleepMs(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export function validateIbkrStatementResponse(xml: string): {
  ready: boolean;
  retryable: boolean;
  error?: string;
} {
  if (/<FlexQueryResponse\b|<OpenPosition\b/i.test(xml)) {
    return { ready: true, retryable: false };
  }
  const errCode = xml.match(/<ErrorCode>\s*([^<]+)\s*<\/ErrorCode>/i)?.[1]?.trim();
  const errMsg = xml.match(/<ErrorMessage>\s*([^<]+)\s*<\/ErrorMessage>/i)?.[1]?.trim();
  const status = xml.match(/<Status>\s*([^<]+)\s*<\/Status>/i)?.[1]?.trim();

  if (errCode === '1019') {
    return {
      ready: false,
      retryable: true,
      error: errMsg || 'IBKR Flex statement is still generating (code 1019). Please try again shortly.',
    };
  }
  if (errCode || status?.toLowerCase() === 'fail' || errMsg) {
    return {
      ready: false,
      retryable: false,
      error: errMsg || `IBKR Flex error ${errCode || 'unknown'}`,
    };
  }
  return {
    ready: false,
    retryable: false,
    error: 'Unexpected IBKR Flex statement response.',
  };
}

async function syncIbkrFlex(
  summary: BrokerConnectionSummary,
  secrets: StoredBrokerSecrets
): Promise<{ positions: StockPosition[]; stocks: StockIdentifier[] }> {
  const token = encodeURIComponent(secrets.flexToken || '');
  const queryId = encodeURIComponent(summary.queryId || '');
  const sendUrl = `https://gdcdyn.interactivebrokers.com/Universal/servlet/FlexStatementService.SendRequest?t=${token}&q=${queryId}&v=3`;

  const initRes = await brokerFetch(sendUrl, {
    method: 'GET',
    headers: { 'User-Agent': 'LuminaStock/1.0' },
  });
  if (!initRes.ok) throw new Error(`IBKR Flex HTTP ${initRes.status}`);
  const initXml = await initRes.text();

  const statusMatch = initXml.match(/<Status>\s*([^<]+)\s*<\/Status>/i);
  const status = statusMatch?.[1]?.trim();
  if (status !== 'Success') {
    const errMsg = initXml.match(/<ErrorMessage>\s*([^<]+)\s*<\/ErrorMessage>/i)?.[1] || 'Flex request rejected';
    throw new Error(errMsg);
  }

  const refCode = initXml.match(/<ReferenceCode>\s*([^<]+)\s*<\/ReferenceCode>/i)?.[1]?.trim();
  if (!refCode) throw new Error('IBKR Flex missing ReferenceCode');

  const getUrl = `https://gdcdyn.interactivebrokers.com/Universal/servlet/FlexStatementService.GetStatement?t=${token}&q=${encodeURIComponent(refCode)}&v=3`;

  const backoffDelays = [900, 1500, 2000, 2500, 3000];
  let statementXml = '';
  let statementReady = false;
  let lastRetryError = '';

  for (let attempt = 0; attempt < backoffDelays.length; attempt++) {
    await sleepMs(backoffDelays[attempt]);
    const stmtRes = await brokerFetch(getUrl, {
      method: 'GET',
      headers: { 'User-Agent': 'LuminaStock/1.0' },
    });
    if (!stmtRes.ok) throw new Error(`IBKR Statement HTTP ${stmtRes.status}`);
    statementXml = await stmtRes.text();
    const check = validateIbkrStatementResponse(statementXml);
    if (check.ready) {
      statementReady = true;
      break;
    }
    if (!check.retryable) {
      throw new Error(check.error || 'IBKR Flex statement failed');
    }
    lastRetryError = check.error || lastRetryError;
  }

  if (!statementReady) {
    throw new Error(
      lastRetryError || 'IBKR Flex statement generation timed out (code 1019). Please try again shortly.'
    );
  }

  return parseIbkrFlexXml(statementXml, summary.id, summary.accountName);
}

async function syncLocalBridge(
  summary: BrokerConnectionSummary,
  secrets: StoredBrokerSecrets
): Promise<{ positions: StockPosition[]; stocks: StockIdentifier[] }> {
  const url = validateLocalBridgeUrl(summary.bridgeUrl || '');
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (secrets.bridgeToken) {
    headers.Authorization = `Bearer ${secrets.bridgeToken}`;
  }
  const res = await brokerFetch(url.toString(), { method: 'GET', headers });
  if (!res.ok) throw new Error(`Bridge HTTP ${res.status}`);
  const payload = (await res.json()) as { positions?: Array<Record<string, any>> } | Array<Record<string, any>>;
  const rows = Array.isArray(payload) ? payload : Array.isArray(payload?.positions) ? payload.positions : [];

  const positions: StockPosition[] = [];
  const stocks: StockIdentifier[] = [];
  const now = Date.now();

  for (const r of rows) {
    const sym = String(r.symbol || r.code || '').trim();
    const shares = Number(r.shares ?? r.qty ?? r.quantity ?? r.volume ?? 0);
    const avgCost = Number(r.avgCost ?? r.avg_cost ?? r.costPrice ?? r.cost_price ?? 0);
    if (!sym || !Number.isFinite(shares) || shares <= 0 || !Number.isFinite(avgCost) || avgCost <= 0) {
      continue;
    }
    const stock = normalizeBrokerSymbol(
      sym,
      r.market,
      r.exchange,
      r.currency,
      r.name || sym
    );
    stocks.push(stock);
    positions.push({
      stockId: stock.id,
      shares,
      avgCost: Number(avgCost.toFixed(4)),
      updatedAt: now,
      accountId: summary.id,
      accountName: summary.accountName,
      source: 'local-bridge',
      stockSnapshot: stock,
    });
  }

  return { positions, stocks };
}

export async function syncBrokerById(id: string): Promise<BrokerSyncResult> {
  const record = readBrokerConnectionDecrypted(id);
  if (!record) {
    throw new Error('Broker connection not found.');
  }
  const { summary, secrets } = record;
  try {
    let parsed: { positions: StockPosition[]; stocks: StockIdentifier[] };
    if (summary.provider === 'alpaca') {
      parsed = await syncAlpaca(summary, secrets);
    } else if (summary.provider === 'ibkr-flex') {
      parsed = await syncIbkrFlex(summary, secrets);
    } else {
      parsed = await syncLocalBridge(summary, secrets);
    }

    const updatedSummary =
      updateBrokerConnectionStatus(id, {
        lastSyncedAt: Date.now(),
        lastSyncCount: parsed.positions.length,
        lastError: undefined,
      }) || summary;

    return {
      ok: true,
      connection: updatedSummary,
      importedCount: parsed.positions.length,
      positions: parsed.positions,
      stocks: parsed.stocks,
    };
  } catch (err: any) {
    const message = err?.message || 'Sync failed';
    logWarn('brokerSync', `${summary.provider} (${summary.accountName}) sync failed`, message);
    const updatedSummary =
      updateBrokerConnectionStatus(id, {
        lastError: message,
      }) || summary;
    return {
      ok: false,
      connection: updatedSummary,
      importedCount: 0,
      positions: [],
      stocks: [],
      error: message,
    };
  }
}

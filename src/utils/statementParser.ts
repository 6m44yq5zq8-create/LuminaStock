import { normalizeBrokerSymbol } from '../../shared/symbolNormalizer';
import type { StockIdentifier, StockPosition } from '../../shared/types';

export interface ParsedImportHolding {
  stock: StockIdentifier;
  shares: number;
  avgCost: number;
  accountName: string;
}

export interface StatementParseResult {
  rows: ParsedImportHolding[];
  detectedBrokerHint: string;
  skippedRows: number;
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function detectDelimiter(lines: string[]): string {
  const sample = lines.slice(0, 6).join('\n');
  const tabCount = (sample.match(/\t/g) || []).length;
  const commaCount = (sample.match(/,/g) || []).length;
  const semiCount = (sample.match(/;/g) || []).length;
  if (tabCount >= commaCount && tabCount >= semiCount && tabCount > 0) return '\t';
  if (semiCount > commaCount) return ';';
  return ',';
}

function parseNumericCell(raw?: string): number {
  if (!raw) return NaN;
  const cleaned = raw
    .replace(/\u00A0/g, '')
    .replace(/[$¥￥€£₿Ξ,%\s]/g, '')
    .replace(/^(HK|US|CNY|USD|USDT|USDC|EUR|JPY|GBP|CHF|TWD|KRW)\$?/i, '')
    .replace(/(USDT|USDC|USD|BTC|ETH|CNY|HKD|EUR)$/i, '')
    .trim();
  if (!cleaned || cleaned === '-' || cleaned === '--') return NaN;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : NaN;
}

function normalizeHeaderKey(h: string): string {
  return h
    .replace(/^\uFEFF/, '')
    .toLowerCase()
    .replace(/[\s_()[\]/\\.-]+/g, '');
}

interface ColumnMap {
  symbol: number;
  name: number;
  shares: number;
  cost: number;
  marketValue: number;
  account: number;
  currency: number;
}

const SYMBOL_ALIASES = [
  'symbol',
  'ticker',
  'stockcode',
  'code',
  'coin',
  'asset',
  'token',
  'pair',
  '证券代码',
  '股票代码',
  '代码',
  '标的',
  '币种',
  '交易对',
  '代币',
  '證券代碼',
  '銘柄コード',
];
const NAME_ALIASES = ['name', 'description', 'security', 'company', '证券名称', '股票名称', '名称', '證券名稱', '銘柄名'];
const SHARES_ALIASES = [
  'shares',
  'quantity',
  'qty',
  'position',
  'units',
  'holdingqty',
  'balance',
  'amount',
  'available',
  'holding',
  '持仓数量',
  '持仓量',
  '股票余额',
  '当前持仓',
  '实际持仓',
  '可用余额',
  '可用',
  '余额',
  '持仓',
  '数量',
  '持股數',
];
const COST_ALIASES = [
  'avgcost',
  'averagecost',
  'avgprice',
  'averageprice',
  'avgentryprice',
  'avgbuyprice',
  'buyprice',
  'costbasisprice',
  'costprice',
  'cost',
  'entryprice',
  'unitcost',
  '成本价',
  '成本均价',
  '持仓成本',
  '持仓成本价',
  '买入均价',
  '开仓均价',
  '参考成本价',
  '摊薄成本价',
  '成本',
  '均价',
];
const MARKET_VAL_ALIASES = ['marketvalue', 'value', 'positionvalue', '市值', '最新市值', '参考市值'];
const ACCOUNT_ALIASES = ['account', 'accountname', 'broker', 'exchange', '账户', '资金账号', '券商', '交易所'];
const CURRENCY_ALIASES = ['currency', 'ccy', 'quote', '币种', '計價幣種', '幣種', '通貨'];

function matchColumnHeader(cells: string[]): ColumnMap | null {
  const normalized = cells.map(normalizeHeaderKey);
  const findCol = (aliases: string[]): number => {
    for (const alias of aliases) {
      const exact = normalized.indexOf(alias);
      if (exact >= 0) return exact;
    }
    for (let i = 0; i < normalized.length; i++) {
      if (!normalized[i]) continue;
      if (aliases.some((a) => normalized[i].includes(a))) return i;
    }
    return -1;
  };

  const symbol = findCol(SYMBOL_ALIASES);
  const shares = findCol(SHARES_ALIASES);
  const cost = findCol(COST_ALIASES);
  const marketValue = findCol(MARKET_VAL_ALIASES);

  if (symbol < 0) return null;
  const numericColsCount = [shares, cost, marketValue].filter((idx) => idx >= 0).length;
  if (numericColsCount < 2) return null;

  return {
    symbol,
    name: findCol(NAME_ALIASES),
    shares,
    cost,
    marketValue,
    account: findCol(ACCOUNT_ALIASES),
    currency: findCol(CURRENCY_ALIASES),
  };
}

const SKIP_SYMBOLS = new Set([
  'TOTAL',
  'SUBTOTAL',
  'CASH',
  'USD',
  'CNY',
  'HKD',
  'EUR',
  'JPY',
  'MARGIN',
  '合计',
  '总计',
  '小计',
]);

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
}

/**
 * Extracts HTML `<table>` exports (common in Chinese broker `.xls` exports) into clean TSV rows.
 */
export function extractHtmlTableToTsv(raw: string): string | null {
  if (!/<table[\s>]|<tr[\s>]/i.test(raw)) return null;
  const rows: string[] = [];
  const trRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let trMatch: RegExpExecArray | null;
  while ((trMatch = trRegex.exec(raw)) !== null) {
    const cells: string[] = [];
    const tdRegex = /<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi;
    let tdMatch: RegExpExecArray | null;
    while ((tdMatch = tdRegex.exec(trMatch[1])) !== null) {
      const stripped = decodeHtmlEntities(tdMatch[1].replace(/<[^>]+>/g, ''))
        .replace(/[\r\n\t]+/g, ' ')
        .trim();
      cells.push(stripped);
    }
    if (cells.length >= 2 && cells.some(Boolean)) {
      rows.push(cells.join('\t'));
    }
  }
  return rows.length > 0 ? rows.join('\n') : null;
}

/**
 * Parses CSV, TSV, HTML `.xls`, or pasted Excel brokerage tables into normalized holdings & StockIdentifiers.
 */
export function parseBrokerStatement(
  rawText: string,
  defaultAccountName = 'Imported'
): StatementParseResult {
  const htmlTsv = extractHtmlTableToTsv(rawText);
  const cleanText = (htmlTsv ?? rawText).replace(/^\uFEFF/, '');
  const rawLines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (rawLines.length === 0) {
    return { rows: [], detectedBrokerHint: 'Empty', skippedRows: 0 };
  }

  const delimiter = detectDelimiter(rawLines);
  const matrix = rawLines.map((line) =>
    delimiter === '\t' || line.includes(',') || line.includes(';')
      ? splitDelimitedLine(line, delimiter)
      : line.split(/\s+/).filter(Boolean)
  );

  // Locate header row within the first 10 lines (brokers often prepend title rows)
  let headerIdx = -1;
  let colMap: ColumnMap | null = null;
  for (let i = 0; i < Math.min(10, matrix.length); i++) {
    const candidate = matchColumnHeader(matrix[i]);
    if (candidate) {
      headerIdx = i;
      colMap = candidate;
      break;
    }
  }

  const headerJoined = headerIdx >= 0 ? rawLines[headerIdx] : '';
  const headerLower = headerJoined.toLowerCase();
  const isCryptoCsvHeader =
    /\b(coin|token|pair)\b|币种|交易对|代币/.test(headerLower);

  const detectedBrokerHint = htmlTsv
    ? 'HTML Table / XLS'
    : isCryptoCsvHeader
    ? 'Crypto Exchange CSV'
    : /[\u4e00-\u9fff]/.test(headerJoined)
    ? 'A-Share / CN Broker CSV'
    : colMap && (headerJoined.toLowerCase().includes('costbasis') || headerJoined.toLowerCase().includes('listing'))
    ? 'IBKR / Global Statement'
    : delimiter === '\t'
    ? 'Spreadsheet / TSV Paste'
    : colMap
    ? 'Standard CSV'
    : 'Headerless Rows (Symbol, Shares, Avg Cost)';

  const dataRows = headerIdx >= 0 ? matrix.slice(headerIdx + 1) : matrix;
  // For headerless rows, dynamically infer whether col 1 is a company name or shares quantity
  const sampleRow = dataRows[0] || [];
  const col1Numeric = Number.isFinite(parseNumericCell(sampleRow[1]));
  const inferredNoHeaderMap: ColumnMap =
    !col1Numeric && Number.isFinite(parseNumericCell(sampleRow[2]))
      ? {
          symbol: 0,
          name: 1,
          shares: 2,
          cost: 3,
          marketValue: -1,
          account: -1,
          currency: 4,
        }
      : {
          symbol: 0,
          name: -1,
          shares: 1,
          cost: 2,
          marketValue: -1,
          account: 3,
          currency: 4,
        };
  const effectiveMap: ColumnMap = colMap ?? inferredNoHeaderMap;

  const merged = new Map<string, ParsedImportHolding>();
  let skippedRows = 0;

  for (const cells of dataRows) {
    if (cells.length < 2) {
      skippedRows++;
      continue;
    }

    const rawSym = (cells[effectiveMap.symbol] || '').replace(/^['"]+|['"]+$/g, '').trim();
    const upperSym = rawSym.toUpperCase();
    if (!rawSym || SKIP_SYMBOLS.has(upperSym) || /^[-=]+$/.test(rawSym)) {
      skippedRows++;
      continue;
    }

    let shares = effectiveMap.shares >= 0 ? parseNumericCell(cells[effectiveMap.shares]) : NaN;
    let avgCost = effectiveMap.cost >= 0 ? parseNumericCell(cells[effectiveMap.cost]) : NaN;
    const marketValue =
      effectiveMap.marketValue >= 0 ? parseNumericCell(cells[effectiveMap.marketValue]) : NaN;

    if (
      (!Number.isFinite(avgCost) || avgCost <= 0) &&
      Number.isFinite(marketValue) &&
      marketValue > 0 &&
      Number.isFinite(shares) &&
      shares > 0
    ) {
      avgCost = marketValue / shares;
    }
    if (
      (!Number.isFinite(shares) || shares <= 0) &&
      Number.isFinite(marketValue) &&
      marketValue > 0 &&
      Number.isFinite(avgCost) &&
      avgCost > 0
    ) {
      shares = Number((marketValue / avgCost).toFixed(8));
    }

    if (!Number.isFinite(shares) || shares <= 0 || !Number.isFinite(avgCost) || avgCost <= 0) {
      skippedRows++;
      continue;
    }

    const name = effectiveMap.name >= 0 ? cells[effectiveMap.name] : undefined;
    const currency = effectiveMap.currency >= 0 ? cells[effectiveMap.currency] : undefined;
    const accountName =
      (effectiveMap.account >= 0 && cells[effectiveMap.account]?.trim()) ||
      defaultAccountName.trim() ||
      'Imported';

    const hintMarket = isCryptoCsvHeader ? 'CRYPTO' : undefined;
    const stock = normalizeBrokerSymbol(rawSym, hintMarket, accountName, currency, name);
    const key = `${accountName.toLowerCase()}::${stock.id}`;
    const existing = merged.get(key);
    if (existing) {
      const totalShares = Number((existing.shares + shares).toFixed(8));
      existing.avgCost = Number(
        ((existing.shares * existing.avgCost + shares * avgCost) / totalShares).toFixed(8)
      );
      existing.shares = totalShares;
    } else {
      merged.set(key, {
        stock,
        shares: Number(shares.toFixed(8)),
        avgCost: Number(avgCost.toFixed(8)),
        accountName,
      });
    }
  }

  return {
    rows: [...merged.values()],
    detectedBrokerHint,
    skippedRows,
  };
}

export function buildPositionFromImport(
  item: ParsedImportHolding,
  source: StockPosition['source'] = 'csv',
  accountId?: string
): StockPosition {
  return {
    stockId: item.stock.id,
    shares: item.shares,
    avgCost: item.avgCost,
    updatedAt: Date.now(),
    accountId: accountId || `csv:${item.accountName}`,
    accountName: item.accountName,
    source,
    stockSnapshot: item.stock,
  };
}

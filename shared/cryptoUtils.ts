import type { StockIdentifier } from './types';

export interface CryptoCatalogEntry {
  base: string;
  name: string;
  zhName: string;
  aliases: string[];
}

export const CRYPTO_CATALOG: CryptoCatalogEntry[] = [
  { base: 'BTC', name: 'Bitcoin USD', zhName: '比特币', aliases: ['bitcoin', 'xbt', '比特币', '大饼'] },
  { base: 'ETH', name: 'Ethereum USD', zhName: '以太坊', aliases: ['ethereum', 'ether', '以太坊', '以太币', '二饼'] },
  { base: 'SOL', name: 'Solana USD', zhName: '索拉纳', aliases: ['solana', '索拉纳', '索尔'] },
  { base: 'BNB', name: 'BNB USD', zhName: '币安币', aliases: ['binance', 'binance coin', '币安币', '币安'] },
  { base: 'XRP', name: 'XRP USD', zhName: '瑞波币', aliases: ['ripple', 'xrp', '瑞波币', '瑞波'] },
  { base: 'DOGE', name: 'Dogecoin USD', zhName: '狗狗币', aliases: ['dogecoin', 'doge', '狗狗币', '狗币'] },
  { base: 'ADA', name: 'Cardano USD', zhName: '艾达币', aliases: ['cardano', '艾达币', '卡尔达诺'] },
  { base: 'AVAX', name: 'Avalanche USD', zhName: '雪崩币', aliases: ['avalanche', '雪崩币', '雪崩'] },
  { base: 'LINK', name: 'Chainlink USD', zhName: '预言机 LINK', aliases: ['chainlink', '预言机'] },
  { base: 'SHIB', name: 'Shiba Inu USD', zhName: '柴犬币', aliases: ['shiba', 'shiba inu', '柴犬币', '屎币'] },
  { base: 'PEPE', name: 'Pepe USD', zhName: '佩佩币', aliases: ['pepe', '佩佩币', '佩佩蛙'] },
  { base: 'SUI', name: 'Sui USD', zhName: 'Sui', aliases: ['sui'] },
  { base: 'TON', name: 'Toncoin USD', zhName: 'Toncoin 电报币', aliases: ['toncoin', 'telegram', '电报币'] },
  { base: 'DOT', name: 'Polkadot USD', zhName: '波卡币', aliases: ['polkadot', '波卡币', '波卡'] },
  { base: 'LTC', name: 'Litecoin USD', zhName: '莱特币', aliases: ['litecoin', '莱特币', '辣条'] },
  { base: 'XNO', name: 'Nano USD', zhName: 'Nano', aliases: ['nano', 'xno', 'raiblocks'] },
  { base: 'BCH', name: 'Bitcoin Cash USD', zhName: '比特币现金', aliases: ['bitcoin cash', '比特币现金', '太子'] },
  { base: 'UNI', name: 'Uniswap USD', zhName: 'Uniswap', aliases: ['uniswap'] },
  { base: 'AAVE', name: 'Aave USD', zhName: 'Aave', aliases: ['aave'] },
  { base: 'ARB', name: 'Arbitrum USD', zhName: 'Arbitrum', aliases: ['arbitrum'] },
  { base: 'OP', name: 'Optimism USD', zhName: 'Optimism', aliases: ['optimism'] },
  { base: 'APT', name: 'Aptos USD', zhName: 'Aptos', aliases: ['aptos'] },
  { base: 'NEAR', name: 'NEAR Protocol USD', zhName: 'NEAR', aliases: ['near', 'near protocol'] },
  { base: 'ATOM', name: 'Cosmos USD', zhName: '阿童木 Cosmos', aliases: ['cosmos', '阿童木'] },
  { base: 'TRX', name: 'TRON USD', zhName: '波场 TRON', aliases: ['tron', '波场', '孙割'] },
  { base: 'XLM', name: 'Stellar USD', zhName: '恒星币', aliases: ['stellar', '恒星币'] },
  { base: 'HBAR', name: 'Hedera USD', zhName: 'Hedera', aliases: ['hedera'] },
  { base: 'FIL', name: 'Filecoin USD', zhName: 'Filecoin', aliases: ['filecoin', 'fil币'] },
  { base: 'WIF', name: 'dogwifhat USD', zhName: 'WIF 帽子狗', aliases: ['dogwifhat', '帽子狗'] },
  { base: 'BONK', name: 'Bonk USD', zhName: 'Bonk', aliases: ['bonk'] },
  { base: 'USDT', name: 'Tether USD', zhName: '泰达币', aliases: ['tether', '泰达币', 'usdt'] },
  { base: 'USDC', name: 'USD Coin', zhName: 'USDC 稳定币', aliases: ['usd coin', 'usdc', 'circle'] },
];

export const CRYPTO_CATALOG_MAP = new Map<string, CryptoCatalogEntry>(
  CRYPTO_CATALOG.map((entry) => [entry.base, entry])
);

/**
 * Bare crypto symbols that do not collide with active US/global stock tickers.
 * Ambiguous tickers like SOL, LINK, OP, ADA, UNI, ATOM, APT, ARB, FIL require
 * a quote suffix (e.g. SOL-USD, SOLUSDT, SOL/USDT) or explicit crypto hint.
 */
export const UNAMBIGUOUS_CRYPTO_BASES = new Set<string>([
  'BTC',
  'XBT',
  'ETH',
  'BNB',
  'XRP',
  'DOGE',
  'SHIB',
  'PEPE',
  'AVAX',
  'DOT',
  'LTC',
  'BCH',
  'SUI',
  'TON',
  'AAVE',
  'NEAR',
  'TRX',
  'XLM',
  'HBAR',
  'WIF',
  'BONK',
  'USDT',
  'USDC',
]);

const USD_STABLE_QUOTES = new Set(['USD', 'USDT', 'USDC', 'FDUSD', 'BUSD', 'DAI']);
const ALL_CRYPTO_QUOTES = new Set([
  'USD',
  'USDT',
  'USDC',
  'FDUSD',
  'BUSD',
  'DAI',
  'EUR',
  'GBP',
  'JPY',
  'BTC',
  'ETH',
]);

const EXCHANGE_PREFIX_RE = /^(?:CRYPTO|BINANCE|OKX|COINBASE|BYBIT|KRAKEN|GATE|BITGET):(.+)$/;
const DELIMITED_PAIR_RE = /^([A-Z0-9]{2,12})[-/_](USD|USDT|USDC|FDUSD|BUSD|DAI|EUR|GBP|JPY|BTC|ETH)$/;
const CONCAT_STABLE_RE = /^([A-Z0-9]{2,12})(USDT|USDC|FDUSD|BUSD)$/;
const CONCAT_USD_RE = /^([A-Z0-9]{2,12})USD$/;
const CRYPTO_PAIR_SYMBOL_RE = /^[A-Z0-9]{2,12}-(USD|USDT|USDC|FDUSD|BUSD|DAI|EUR|GBP|JPY|BTC|ETH)$/i;

function normalizeBaseCoin(base: string): string {
  const upper = base.toUpperCase();
  return upper === 'XBT' ? 'BTC' : upper;
}

export interface ParsedCryptoPair {
  base: string;
  quote: string;
  canonicalSymbol: string;
  currency: string;
  isStableUsdQuote: boolean;
}

export function isCryptoAsset(
  stock?: Pick<StockIdentifier, 'symbol' | 'yahooSymbol' | 'market' | 'exchange' | 'assetType'> | null
): boolean {
  if (!stock) return false;
  if (stock.assetType === 'CRYPTO' || stock.exchange === 'CRYPTO') return true;
  if (stock.market !== 'GLOBAL') return false;
  const sym = (stock.symbol || stock.yahooSymbol || '').trim().toUpperCase();
  if (!sym || sym.startsWith('^') || sym.endsWith('=F') || sym.endsWith('=X')) {
    return false;
  }
  return CRYPTO_PAIR_SYMBOL_RE.test(sym);
}

/**
 * Parses common crypto pair formats across exchanges and broker CSVs:
 * BTC-USD, BTC/USDT, BTCUSDT, BINANCE:PEPEUSDT, OKX:DOGE-USDT, CRYPTO:SOL, BTC, etc.
 */
export function parseCryptoPair(
  rawInput: string,
  opts?: { allowBareCatalog?: boolean }
): ParsedCryptoPair | null {
  let clean = String(rawInput || '')
    .trim()
    .toUpperCase()
    .replace(/^\$/, '')
    .replace(/\s+/g, '');
  if (!clean) return null;
  if (clean.startsWith('^') || clean.endsWith('=F') || clean.endsWith('=X')) {
    return null;
  }
  if (/\.(SS|SH|SZ|BJ|HK|TW|TWO|KS|KQ|AS|DE|PA|MI|MC|SW|L|T)$/.test(clean)) {
    return null;
  }

  let allowBareCatalog = Boolean(opts?.allowBareCatalog);
  const prefixMatch = clean.match(EXCHANGE_PREFIX_RE);
  if (prefixMatch) {
    clean = prefixMatch[1];
    allowBareCatalog = true;
  }
  if (!clean) return null;

  const makeResult = (rawBase: string, rawQuote: string): ParsedCryptoPair | null => {
    const base = normalizeBaseCoin(rawBase);
    const quote = rawQuote.toUpperCase();
    if (!/^[A-Z0-9]{2,12}$/.test(base) || !ALL_CRYPTO_QUOTES.has(quote)) return null;
    if (base === 'USD' || base === 'EUR' || base === 'GBP' || base === 'JPY') return null;

    const isStableUsdQuote = USD_STABLE_QUOTES.has(quote);
    const currency = isStableUsdQuote ? 'USD' : quote;
    if (base === currency && base !== 'USDT' && base !== 'USDC') return null;

    return {
      base,
      quote,
      canonicalSymbol: `${base}-${currency}`,
      currency,
      isStableUsdQuote,
    };
  };

  const delimited = clean.match(DELIMITED_PAIR_RE);
  if (delimited) {
    return makeResult(delimited[1], delimited[2]);
  }

  const concatStable = clean.match(CONCAT_STABLE_RE);
  if (concatStable) {
    return makeResult(concatStable[1], concatStable[2]);
  }

  const concatUsd = clean.match(CONCAT_USD_RE);
  if (concatUsd) {
    const base = normalizeBaseCoin(concatUsd[1]);
    if (CRYPTO_CATALOG_MAP.has(base) || UNAMBIGUOUS_CRYPTO_BASES.has(base)) {
      return makeResult(base, 'USD');
    }
  }

  if (/^[A-Z0-9]{2,10}$/.test(clean)) {
    const base = normalizeBaseCoin(clean);
    if (UNAMBIGUOUS_CRYPTO_BASES.has(base) || (allowBareCatalog && CRYPTO_CATALOG_MAP.has(base))) {
      return makeResult(base, 'USD');
    }
  }

  return null;
}

export function buildCryptoIdentifier(
  baseInput: string,
  quoteInput = 'USD',
  customName?: string
): StockIdentifier {
  const base = normalizeBaseCoin(baseInput);
  const quoteUpper = (quoteInput || 'USD').toUpperCase();
  const isStableUsd = USD_STABLE_QUOTES.has(quoteUpper);
  const currency = isStableUsd ? 'USD' : quoteUpper;
  const canonicalSymbol = `${base}-${currency}`;
  const catalogEntry = CRYPTO_CATALOG_MAP.get(base);
  const defaultName =
    currency === 'USD'
      ? catalogEntry?.name || `${base} USD`
      : catalogEntry
      ? `${catalogEntry.name.replace(/\s+USD$/, '')} ${currency}`
      : `${base} / ${currency}`;

  return {
    id: `GLOBAL:${canonicalSymbol}`,
    symbol: canonicalSymbol,
    yahooSymbol: canonicalSymbol,
    name: customName?.trim() || defaultName,
    market: 'GLOBAL',
    exchange: 'CRYPTO',
    currency,
    assetType: 'CRYPTO',
  };
}

/**
 * Converts a crypto StockIdentifier into Binance Spot symbol (e.g. BTC-USD -> BTCUSDT).
 * Returns null if asset is not crypto or has no spot pair on Binance (e.g. USDT-USD).
 */
export function toBinanceSymbol(
  stock?: Pick<StockIdentifier, 'symbol' | 'yahooSymbol' | 'market' | 'exchange' | 'assetType'> | null
): string | null {
  if (!isCryptoAsset(stock)) return null;
  const parsed = parseCryptoPair(stock!.symbol || stock!.yahooSymbol || '', {
    allowBareCatalog: true,
  });
  if (!parsed) return null;
  if (parsed.base === 'USDT' && parsed.currency === 'USD') return null;
  const quote = parsed.currency === 'USD' ? 'USDT' : parsed.currency;
  if (quote === 'JPY') return null;
  return `${parsed.base}${quote}`;
}

/**
 * Converts a crypto StockIdentifier into OKX v5 instId (e.g. BTC-USD -> BTC-USDT).
 * Returns null if asset is not crypto or is USDT-USD.
 */
export function toOkxInstId(
  stock?: Pick<StockIdentifier, 'symbol' | 'yahooSymbol' | 'market' | 'exchange' | 'assetType'> | null
): string | null {
  if (!isCryptoAsset(stock)) return null;
  const parsed = parseCryptoPair(stock!.symbol || stock!.yahooSymbol || '', {
    allowBareCatalog: true,
  });
  if (!parsed) return null;
  if (parsed.base === 'USDT' && parsed.currency === 'USD') return null;
  const quote = parsed.currency === 'USD' ? 'USDT' : parsed.currency;
  if (quote === 'JPY' || quote === 'GBP') return null;
  return `${parsed.base}-${quote}`;
}

/**
 * Searches the built-in curated crypto catalog by English name, Chinese alias, ticker, or pair,
 * and synthesizes an identifier when user types a valid altcoin pair like RENDERUSDT or INJ-USD.
 */
export function searchCryptoCatalog(rawQuery: string, limit = 10): StockIdentifier[] {
  const trimmed = String(rawQuery || '').trim();
  if (!trimmed) return [];
  const lower = trimmed.toLowerCase();
  const upper = trimmed.toUpperCase();

  const matches: Array<{ score: number; item: StockIdentifier }> = [];
  const seenIds = new Set<string>();

  const directPair = parseCryptoPair(trimmed);
  if (directPair) {
    const idObj = buildCryptoIdentifier(directPair.base, directPair.currency);
    matches.push({ score: 120, item: idObj });
    seenIds.add(idObj.id);
  }

  for (const entry of CRYPTO_CATALOG) {
    const canonicalSym = `${entry.base}-USD`;
    const pairNoDash = `${entry.base}USDT`;
    const nameLower = entry.name.toLowerCase();
    const zhLower = entry.zhName.toLowerCase();

    let score = 0;
    if (entry.base === upper || canonicalSym === upper || pairNoDash === upper) {
      score = 110;
    } else if (entry.base.startsWith(upper) || entry.aliases.some((a) => a.toLowerCase() === lower)) {
      score = 95;
    } else if (
      nameLower.includes(lower) ||
      zhLower.includes(lower) ||
      entry.aliases.some((a) => a.toLowerCase().includes(lower))
    ) {
      score = 80;
    } else if (entry.base.includes(upper) || canonicalSym.includes(upper)) {
      score = 70;
    }

    if (score > 0) {
      const idObj = buildCryptoIdentifier(entry.base, 'USD');
      if (!seenIds.has(idObj.id)) {
        matches.push({ score, item: idObj });
        seenIds.add(idObj.id);
      }
    }
  }

  return matches
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((m) => m.item);
}

/**
 * Returns precision decimals matched to price magnitude:
 * >= 1 -> 2, < 1 -> 4, < 0.01 -> 5, < 0.001 -> 6, < 0.0001 -> 8.
 */
export function getAdaptivePriceDecimals(price: number | undefined | null): number {
  if (price === undefined || price === null || !Number.isFinite(price) || price === 0) {
    return 2;
  }
  const abs = Math.abs(price);
  if (abs < 0.0001) return 8;
  if (abs < 0.001) return 6;
  if (abs < 0.01) return 5;
  if (abs < 1) return 4;
  return 2;
}

/**
 * Rounds numeric price/indicator values keeping at least `minDecimals` (default 4)
 * and expanding up to `maxDecimals` (default 8) for micro-priced crypto tokens.
 */
export function roundAdaptivePrice(
  value: number,
  minDecimals = 4,
  maxDecimals = 8
): number {
  if (!Number.isFinite(value)) return 0;
  if (value === 0) return 0;
  const adaptive = getAdaptivePriceDecimals(value);
  const abs = Math.abs(value);
  const extraMicro = abs < 0.00001 && maxDecimals >= 10 ? 10 : adaptive;
  const decimals = Math.min(maxDecimals, Math.max(minDecimals, extraMicro));
  return Number(value.toFixed(decimals));
}

/**
 * Builds a Lightweight Charts `priceFormat` option sized for the asset's price range.
 */
export function getChartPriceFormat(
  prices: number[]
): { type: 'price'; precision: number; minMove: number } {
  const positives = prices.filter((p) => Number.isFinite(p) && p > 0);
  if (positives.length === 0) {
    return { type: 'price', precision: 2, minMove: 0.01 };
  }
  const sorted = [...positives].sort((a, b) => a - b);
  const refPrice = sorted[Math.floor(sorted.length / 2)];
  const precision = getAdaptivePriceDecimals(refPrice);
  const minMove = Number((10 ** -precision).toFixed(precision));
  return { type: 'price', precision, minMove };
}

import { buildCryptoIdentifier, parseCryptoPair } from './cryptoUtils';
import type { MarketCode, StockIdentifier } from './types';

function padHkCode(code: string): string {
  const digits = code.replace(/\D/g, '');
  return digits.padStart(5, '0');
}

function toYahooHkSymbol(code5: string): string {
  const numeric = code5.replace(/^0+/, '') || '0';
  return `${numeric.padStart(4, '0')}.HK`;
}

/**
 * Normalizes a ticker / symbol string from any brokerage CSV, crypto exchange CSV, API response, or Flex XML
 * into a canonical LuminaStock StockIdentifier across US, CN, HK, EU, UK, JP, KR, TW, and Crypto markets.
 */
export function normalizeBrokerSymbol(
  rawSymbol: string,
  hintMarket?: string,
  hintExchange?: string,
  hintCurrency?: string,
  name?: string
): StockIdentifier {
  let raw = String(rawSymbol || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');

  const hintMarketUpper = (hintMarket || '').trim().toUpperCase();
  const hintExchangeUpper = (hintExchange || '').trim().toUpperCase();
  const hintCurrencyUpper = (hintCurrency || '').trim().toUpperCase();
  const hasCryptoHint =
    hintMarketUpper === 'CRYPTO' ||
    hintMarketUpper === 'GLOBAL' ||
    /BINANCE|OKX|COINBASE|BYBIT|KRAKEN|GATE|BITGET|CRYPTO|SPOT/.test(hintExchangeUpper) ||
    /^(USDT|USDC|FDUSD|BUSD|DAI)$/.test(hintCurrencyUpper);

  if (raw.startsWith('GLOBAL:')) {
    raw = raw.slice('GLOBAL:'.length);
  }

  // Crypto pairs / exchange-prefixed crypto / unambiguous coins
  const cryptoMatch = parseCryptoPair(raw, { allowBareCatalog: hasCryptoHint });
  if (cryptoMatch) {
    return buildCryptoIdentifier(cryptoMatch.base, cryptoMatch.currency, name);
  }

  // Handle common broker prefixes/formats (e.g., "SH600519", "SZ000001", "SH.600519", "HK.00700", "US.AAPL")
  if (/^(SH|SZ|BJ|HK|US)[.:](\d+|[A-Z0-9._-]+)$/.test(raw)) {
    const [, prefix, body] = raw.match(/^(SH|SZ|BJ|HK|US)[.:](.+)$/) || [];
    if (prefix === 'SH') raw = `${body}.SS`;
    else if (prefix === 'SZ') raw = `${body}.SZ`;
    else if (prefix === 'BJ') raw = `${body}.BJ`;
    else if (prefix === 'HK') raw = `${body}.HK`;
    else if (prefix === 'US') raw = body;
  } else if (/^SH6\d{5}$/.test(raw)) {
    raw = `${raw.slice(2)}.SS`;
  } else if (/^SZ[03]\d{5}$/.test(raw)) {
    raw = `${raw.slice(2)}.SZ`;
  } else if (/^BJ[489]\d{5}$/.test(raw)) {
    raw = `${raw.slice(2)}.BJ`;
  }

  let market: MarketCode = 'US';
  let symbol = raw;
  let yahooSymbol = raw;
  let eastmoneySecid: string | undefined;
  let exchange = (hintExchange || '').trim();
  let currency = (hintCurrency || '').trim();

  if (raw.endsWith('.SS') || raw.endsWith('.SH')) {
    const code = raw.replace(/\.(SS|SH)$/, '');
    market = 'SH';
    symbol = code;
    yahooSymbol = `${code}.SS`;
    eastmoneySecid = `1.${code}`;
    exchange = exchange || 'SSE';
    currency = currency || 'CNY';
  } else if (raw.endsWith('.SZ')) {
    const code = raw.replace(/\.SZ$/, '');
    market = 'SZ';
    symbol = code;
    yahooSymbol = `${code}.SZ`;
    eastmoneySecid = `0.${code}`;
    exchange = exchange || 'SZSE';
    currency = currency || 'CNY';
  } else if (raw.endsWith('.BJ')) {
    const code = raw.replace(/\.BJ$/, '');
    market = 'BJ';
    symbol = code;
    yahooSymbol = `${code}.BJ`;
    eastmoneySecid = `0.${code}`;
    exchange = exchange || 'BSE';
    currency = currency || 'CNY';
  } else if (raw.endsWith('.HK')) {
    const code5 = padHkCode(raw.replace(/\.HK$/, ''));
    market = 'HK';
    symbol = code5;
    yahooSymbol = toYahooHkSymbol(code5);
    eastmoneySecid = `116.${code5}`;
    exchange = exchange || 'HKEX';
    currency = currency || 'HKD';
  } else if (raw.endsWith('.T')) {
    market = 'JP';
    exchange = exchange || 'TSE';
    currency = currency || 'JPY';
  } else if (raw.endsWith('.L')) {
    market = 'UK';
    exchange = exchange || 'LSE';
    currency = currency || 'GBp';
  } else if (raw.endsWith('.TW') || raw.endsWith('.TWO')) {
    market = 'TW';
    exchange = exchange || 'TWSE';
    currency = currency || 'TWD';
  } else if (raw.endsWith('.KS') || raw.endsWith('.KQ')) {
    market = 'KR';
    exchange = exchange || 'KRX';
    currency = currency || 'KRW';
  } else if (/\.(AS|DE|PA|MI|MC|SW)$/.test(raw)) {
    market = 'EU';
    exchange = exchange || (raw.endsWith('.DE') ? 'XETRA' : 'EURONEXT');
    currency = currency || (raw.endsWith('.SW') ? 'CHF' : 'EUR');
  } else if (/^\d{6}$/.test(raw)) {
    // Un-suffixed 6-digit Chinese A-share ticker
    symbol = raw;
    if (raw.startsWith('6') || raw.startsWith('5')) {
      market = 'SH';
      yahooSymbol = `${raw}.SS`;
      eastmoneySecid = `1.${raw}`;
      exchange = exchange || 'SSE';
    } else if (raw.startsWith('4') || raw.startsWith('8') || raw.startsWith('92')) {
      market = 'BJ';
      yahooSymbol = `${raw}.BJ`;
      eastmoneySecid = `0.${raw}`;
      exchange = exchange || 'BSE';
    } else {
      market = 'SZ';
      yahooSymbol = `${raw}.SZ`;
      eastmoneySecid = `0.${raw}`;
      exchange = exchange || 'SZSE';
    }
    currency = currency || 'CNY';
  } else if (
    (hintMarket?.toUpperCase() === 'HK' || hintCurrency?.toUpperCase() === 'HKD' || hintExchange?.toUpperCase().includes('SEHK')) &&
    /^\d{1,5}$/.test(raw)
  ) {
    const code5 = padHkCode(raw);
    market = 'HK';
    symbol = code5;
    yahooSymbol = toYahooHkSymbol(code5);
    eastmoneySecid = `116.${code5}`;
    exchange = exchange || 'HKEX';
    currency = currency || 'HKD';
  } else if (/^\d{4}$/.test(raw) && (hintMarket?.toUpperCase() === 'JP' || hintCurrency?.toUpperCase() === 'JPY')) {
    market = 'JP';
    symbol = `${raw}.T`;
    yahooSymbol = `${raw}.T`;
    exchange = exchange || 'TSE';
    currency = currency || 'JPY';
  } else if (hintCurrency?.toUpperCase() === 'EUR' && !raw.includes('.')) {
    market = 'EU';
    symbol = raw;
    yahooSymbol = raw;
    exchange = exchange || 'EU';
    currency = 'EUR';
  } else if (
    (hintMarket?.toUpperCase() === 'UK' || hintCurrency?.toUpperCase() === 'GBP') &&
    !raw.includes('.')
  ) {
    market = 'UK';
    symbol = `${raw}.L`;
    yahooSymbol = `${raw}.L`;
    exchange = exchange || 'LSE';
    currency = hintCurrency || 'GBp';
  } else {
    // US / default equity (convert IBKR dot class share e.g. "BRK B" -> "BRK-B")
    const usSym = raw.replace(/\s+/g, '-');
    market = 'US';
    symbol = usSym;
    yahooSymbol = usSym.replace(/\./g, '-');
    exchange = exchange || 'NASDAQ/NYSE';
    currency = currency || 'USD';
  }

  return {
    id: `${market}:${symbol}`,
    symbol,
    yahooSymbol,
    eastmoneySecid,
    name: (name || symbol).trim(),
    market,
    exchange: exchange || market,
    currency: currency || 'USD',
    assetType: 'EQUITY',
  };
}

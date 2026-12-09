import type { ColorScheme, LanguageCode, ResolvedAppearance, StockQuote } from '../../shared/types';

export function formatPrice(value: number | undefined | null, currency?: string): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  const noDecimals = currency?.toUpperCase() === 'JPY' || currency?.toUpperCase() === 'KRW';
  const decimals =
    noDecimals && abs >= 1
      ? 0
      : abs > 0 && abs < 0.0001
      ? 8
      : abs > 0 && abs < 0.001
      ? 6
      : abs > 0 && abs < 0.01
      ? 5
      : abs > 0 && abs < 1
      ? 4
      : 2;
  const formatted = value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  if (currency === 'GBp') return `${formatted}p`;
  const sym = currencySymbol(currency);
  return sym ? `${sym}${formatted}` : formatted;
}

export function formatPlainPrice(value: number | undefined | null): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  const decimals =
    abs > 0 && abs < 0.0001
      ? 8
      : abs > 0 && abs < 0.001
      ? 6
      : abs > 0 && abs < 0.01
      ? 5
      : abs > 0 && abs < 1
      ? 4
      : 2;
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function currencySymbol(currency?: string): string {
  if (currency === 'GBp') return '';
  switch (currency?.toUpperCase()) {
    case 'USD':
    case 'USDT':
    case 'USDC':
    case 'FDUSD':
    case 'BUSD':
    case 'DAI':
      return '$';
    case 'CNY':
    case 'RMB':
      return '¥';
    case 'HKD':
      return 'HK$';
    case 'JPY':
      return '¥';
    case 'EUR':
      return '€';
    case 'GBP':
      return '£';
    case 'KRW':
      return '₩';
    case 'TWD':
      return 'NT$';
    case 'CHF':
      return 'CHF ';
    case 'BTC':
      return '₿';
    case 'ETH':
      return 'Ξ';
    default:
      return '';
  }
}

export function formatSigned(value: number | undefined | null, suffix = ''): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}${suffix}`;
}

export function formatSignedPrice(value: number | undefined | null): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return '—';
  if (value === 0) return '0.00';
  const abs = Math.abs(value);
  const sign = value > 0 ? '+' : '';
  if (abs >= 1) return `${sign}${value.toFixed(2)}`;
  const decimals = abs < 0.0001 ? 8 : abs < 0.001 ? 6 : abs < 0.01 ? 5 : 4;
  return `${sign}${value.toFixed(decimals)}`;
}

export function formatQuantity(value: number | undefined | null, isCrypto = false): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return '—';
  if (!isCrypto && Number.isInteger(value)) {
    return value.toLocaleString('en-US');
  }
  const abs = Math.abs(value);
  const maxDigits = abs < 0.001 ? 8 : abs < 1 ? 6 : abs < 100 ? 4 : 2;
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDigits,
  });
}

export function formatCompactNumber(value: number | undefined | null, lang: LanguageCode): string {
  if (value === undefined || value === null || !Number.isFinite(value) || value === 0) return '—';
  const abs = Math.abs(value);
  const isCJK = lang === 'zh-CN' || lang === 'zh-TW' || lang === 'ja';
  if (isCJK) {
    if (abs >= 1e12) return `${(value / 1e12).toFixed(2)}${lang === 'ja' ? '兆' : '万亿'}`;
    if (abs >= 1e8) return `${(value / 1e8).toFixed(2)}${lang === 'zh-TW' ? '億' : lang === 'ja' ? '億' : '亿'}`;
    if (abs >= 1e4) return `${(value / 1e4).toFixed(2)}${lang === 'zh-TW' ? '萬' : lang === 'ja' ? '万' : '万'}`;
    return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }
  if (abs >= 1e12) return `${(value / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${(value / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${(value / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${(value / 1e3).toFixed(2)}K`;
  return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

/**
 * Calibrated institutional financial colors (non-neon, optimized for both Light & Dark readability)
 */
export function getTrendPalette(colorScheme: ColorScheme, mode: ResolvedAppearance = 'dark') {
  const isLight = mode === 'light';
  const red = isLight ? '#d92d20' : '#f05252';
  const redSoft = isLight ? 'rgba(217, 45, 32, 0.16)' : 'rgba(240, 82, 82, 0.22)';
  const redBg = isLight ? 'rgba(217, 45, 32, 0.10)' : 'rgba(240, 82, 82, 0.14)';
  const redBorder = isLight ? 'rgba(217, 45, 32, 0.28)' : 'rgba(240, 82, 82, 0.34)';

  const green = isLight ? '#0f9d58' : '#26bd79';
  const greenSoft = isLight ? 'rgba(15, 157, 88, 0.16)' : 'rgba(38, 189, 121, 0.22)';
  const greenBg = isLight ? 'rgba(15, 157, 88, 0.10)' : 'rgba(38, 189, 121, 0.14)';
  const greenBorder = isLight ? 'rgba(15, 157, 88, 0.28)' : 'rgba(38, 189, 121, 0.34)';

  if (colorScheme === 'cn') {
    return {
      up: red,
      upSoft: redSoft,
      upBg: redBg,
      upBorder: redBorder,
      down: green,
      downSoft: greenSoft,
      downBg: greenBg,
      downBorder: greenBorder,
      flat: isLight ? '#64748b' : '#94a3b8',
    };
  }
  return {
    up: green,
    upSoft: greenSoft,
    upBg: greenBg,
    upBorder: greenBorder,
    down: red,
    downSoft: redSoft,
    downBg: redBg,
    downBorder: redBorder,
    flat: isLight ? '#64748b' : '#94a3b8',
  };
}

export function formatTimeLabel(timestampMs: number): string {
  const d = new Date(timestampMs);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function mergeQuotesPreservingSparkline(
  prev: Record<string, StockQuote>,
  incoming: Record<string, StockQuote>
): Record<string, StockQuote> {
  const next: Record<string, StockQuote> = { ...prev };
  for (const [id, q] of Object.entries(incoming)) {
    const existing = prev[id];
    const hasIncomingSpark = Array.isArray(q.sparkline) && q.sparkline.length > 0;
    const sparkline = hasIncomingSpark
      ? q.sparkline
      : existing?.sparkline && existing.sparkline.length > 0
      ? existing.sparkline
      : q.sparkline;
    next[id] = sparkline && sparkline !== q.sparkline ? { ...q, sparkline } : q;
  }
  return next;
}

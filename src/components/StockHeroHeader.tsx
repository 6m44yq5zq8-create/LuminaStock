import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Bell, Briefcase, Check, Clock, Star } from 'lucide-react';
import { isCryptoAsset } from '../../shared/cryptoUtils';
import type {
  ColorScheme,
  LanguageCode,
  MarketDataProviderId,
  PriceAdjustmentType,
  ResolvedAppearance,
  StockIdentifier,
  StockPosition,
  StockQuote,
} from '../../shared/types';
import type { FullTranslationDict } from '../i18n/extra';
import {
  formatCompactNumber,
  formatPlainPrice,
  formatPrice,
  formatQuantity,
  formatSigned,
  formatSignedPrice,
  formatTimeLabel,
  getTrendPalette,
} from '../utils/format';
import { getMarketSessionStatus } from '../utils/marketHours';
import { GlassCard, GlassPill } from './LiquidGlass';

interface StockHeroHeaderProps {
  stock: StockIdentifier;
  quote: StockQuote | null;
  fromCache?: boolean;
  cacheStale?: boolean;
  historyProvider?: MarketDataProviderId;
  hybridMerged?: boolean;
  adjustment?: PriceAdjustmentType;
  isIntraday?: boolean;
  position?: StockPosition;
  stockAlertsCount: number;
  isFavorite: boolean;
  privacyMode: boolean;
  colorScheme: ColorScheme;
  resolvedMode: ResolvedAppearance;
  language: LanguageCode;
  containerWidth?: number;
  compactVertical?: boolean;
  t: FullTranslationDict;
  onToggleFavorite: () => void;
  onOpenPosition: () => void;
  onOpenAlerts: () => void;
}

export const StockHeroHeader: React.FC<StockHeroHeaderProps> = ({
  stock,
  quote,
  fromCache = false,
  cacheStale = false,
  historyProvider,
  hybridMerged = false,
  adjustment,
  isIntraday = false,
  position,
  stockAlertsCount,
  isFavorite,
  privacyMode,
  colorScheme,
  resolvedMode,
  language,
  containerWidth,
  compactVertical = false,
  t,
  onToggleFavorite,
  onOpenPosition,
  onOpenAlerts,
}) => {
  const palette = useMemo(
    () => getTrendPalette(colorScheme, resolvedMode),
    [colorScheme, resolvedMode]
  );
  const isUp = (quote?.change ?? 0) >= 0;
  const trendColor = quote ? (isUp ? palette.up : palette.down) : palette.flat;

  const isCrypto = isCryptoAsset(stock);
  const displayName = (stock.i18nKey && t.indices[stock.i18nKey]) || quote?.name || stock.name;
  const session = getMarketSessionStatus(
    stock.market,
    new Date(),
    isCrypto ? 'CRYPTO' : stock.assetType
  );

  const prevTickRef = useRef<{ stockId: string; price: number } | null>(null);
  const [tickClass, setTickClass] = useState<'animate-tick-up' | 'animate-tick-down' | ''>('');
  const [copiedSymbol, setCopiedSymbol] = useState(false);

  useEffect(() => {
    setCopiedSymbol(false);
  }, [stock.id]);

  const handleCopySymbol = () => {
    try {
      navigator.clipboard?.writeText(stock.symbol);
      setCopiedSymbol(true);
      setTimeout(() => setCopiedSymbol(false), 1400);
    } catch {
      // ignore clipboard errors
    }
  };

  useEffect(() => {
    const curPrice = quote?.price;
    if (curPrice === undefined || curPrice === null) return;
    const prev = prevTickRef.current;
    if (prev && prev.stockId === stock.id && prev.price !== curPrice) {
      const upMove = curPrice > prev.price;
      const cls =
        colorScheme === 'cn'
          ? upMove
            ? 'animate-tick-down'
            : 'animate-tick-up'
          : upMove
          ? 'animate-tick-up'
          : 'animate-tick-down';
      setTickClass(cls);
      const timer = setTimeout(() => setTickClass(''), 660);
      prevTickRef.current = { stockId: stock.id, price: curPrice };
      return () => clearTimeout(timer);
    }
    prevTickRef.current = { stockId: stock.id, price: curPrice };
  }, [stock.id, quote?.price, colorScheme]);

  const metrics = useMemo(() => {
    const items: Array<{ label: string; value: string; tone?: string }> = [
      { label: t.open, value: quote ? formatPlainPrice(quote.open) : '—' },
      { label: t.high, value: quote ? formatPlainPrice(quote.high) : '—', tone: palette.up },
      { label: t.low, value: quote ? formatPlainPrice(quote.low) : '—', tone: palette.down },
      { label: t.prevClose, value: quote ? formatPlainPrice(quote.prevClose) : '—' },
      {
        label: isCrypto ? t.volume24h : t.volume,
        value: formatCompactNumber(quote?.volume, language),
      },
    ];
    if (quote?.amount) {
      items.push({
        label: isCrypto ? t.turnover24h : t.turnover,
        value: formatCompactNumber(quote.amount, language),
      });
    }
    if (quote?.marketCap) {
      items.push({ label: t.marketCap, value: formatCompactNumber(quote.marketCap, language) });
    }
    if (!isCrypto && quote?.peRatio) {
      items.push({ label: t.peRatio, value: quote.peRatio.toFixed(2) });
    }
    if (!isCrypto && quote?.pbRatio) {
      items.push({ label: t.pbRatio, value: quote.pbRatio.toFixed(2) });
    }
    if (!isCrypto && quote?.turnoverRate !== undefined) {
      items.push({ label: t.turnoverRate, value: `${quote.turnoverRate.toFixed(2)}%` });
    }
    if (quote?.fiftyTwoWeekLow && quote?.fiftyTwoWeekHigh) {
      items.push({
        label: t.week52Range,
        value: `${formatPlainPrice(quote.fiftyTwoWeekLow)}–${formatPlainPrice(
          quote.fiftyTwoWeekHigh
        )}`,
      });
    }
    return items;
  }, [quote, t, language, palette.up, palette.down]);

  const posSummary = useMemo(() => {
    if (!position || position.shares <= 0 || position.avgCost <= 0 || !quote) return null;
    const value = position.shares * quote.price;
    const cost = position.shares * position.avgCost;
    const totalPnl = value - cost;
    const totalPnlPct = cost > 0 ? (totalPnl / cost) * 100 : 0;
    const todayPnl = position.shares * quote.change;
    return { value, totalPnl, totalPnlPct, todayPnl };
  }, [position, quote]);

  const cw = containerWidth ?? 1000;
  const isNarrowCard = cw < 640;
  const compactCard = compactVertical || isNarrowCard;

  return (
    <GlassCard
      elevated
      data-tour="stock-hero"
      className={`rounded-[20px] flex flex-col shrink-0 ${
        compactCard ? 'px-3 py-2 gap-1.5' : 'px-3.5 py-2.5 gap-2'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 relative z-10">
        {/* Left: Symbol + Name + Session + Price + Delta */}
        <div
          key={stock.id}
          className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 min-w-0 animate-fade-scale"
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleCopySymbol}
              title={stock.symbol}
              className="group inline-flex items-center gap-1 bg-transparent border-none p-0 text-left cursor-pointer hover:opacity-80 transition-opacity active:scale-95"
            >
              <h1
                className={`font-num font-bold tracking-tight text-[var(--text-primary)] ${
                  compactVertical || cw < 620 ? 'text-lg' : 'text-xl'
                }`}
              >
                {stock.symbol}
              </h1>
              {copiedSymbol && (
                <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 animate-fade-scale" />
              )}
            </button>
            <span className="text-[13px] font-medium text-[var(--text-secondary)] truncate max-w-[160px] lg:max-w-[240px]">
              {displayName}
            </span>
            {cw >= 540 && (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-semibold glass-tile text-[var(--text-secondary)] shrink-0">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    session.isOpen ? 'bg-emerald-500 animate-pulse-live' : 'bg-slate-400/60'
                  }`}
                />
                <span>
                  {isCrypto ? t.assetFilterCrypto : t.markets[stock.market]} ·{' '}
                  {session.is24x7
                    ? t.market24x7
                    : session.isOpen
                    ? t.marketOpen
                    : t.marketClosed}
                </span>
                <span className="font-num opacity-70">
                  {session.is24x7 ? `${session.localTime} UTC` : session.localTime}
                </span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`font-num leading-none font-bold tracking-tight text-[var(--text-primary)] px-1 -mx-1 transition-colors ${
                compactVertical || cw < 620 ? 'text-xl' : 'text-2xl'
              } ${tickClass}`}
            >
              {quote ? formatPrice(quote.price, quote.currency || stock.currency) : '—'}
            </span>
            {quote && (
              <span
                className="inline-flex items-center gap-0.5 font-num text-[11.5px] font-semibold px-2 py-0.5 rounded-full border"
                style={{
                  color: trendColor,
                  backgroundColor: isUp ? palette.upBg : palette.downBg,
                  borderColor: isUp ? palette.upBorder : palette.downBorder,
                }}
              >
                {isUp ? (
                  <ArrowUpRight className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5" />
                )}
                <span>{formatSignedPrice(quote.change)}</span>
                <span>({formatSigned(quote.changePercent, '%')})</span>
              </span>
            )}
          </div>
        </div>

        {/* Right: Feed Timestamp + Adjustment Basis + Cache Status + Alert + Position + Watchlist */}
        <div className="flex items-center gap-1.5 shrink-0">
          {quote && (() => {
            const effAdj: PriceAdjustmentType =
              adjustment ??
              (isCrypto || isIntraday
                ? 'raw'
                : (historyProvider ?? quote.provider) === 'eastmoney' ||
                  (historyProvider ?? quote.provider) === 'tencent' ||
                  (historyProvider ?? quote.provider) === 'yahoo'
                ? 'qfq'
                : 'adjusted');
            const adjLabel = isCrypto
              ? t.cryptoSpot
              : effAdj === 'qfq'
              ? t.adjQfq
              : effAdj === 'raw'
              ? t.adjRaw
              : t.adjAdjusted;
            const adjTooltip = isCrypto
              ? t.cryptoSpotTooltip
              : effAdj === 'qfq'
              ? t.adjQfqTooltip
              : effAdj === 'raw'
              ? t.adjRawTooltip
              : t.adjAdjustedTooltip;
            return cw >= 820 ? (
              <div
                title={
                  [
                    quote.providerLabel ? `${quote.providerLabel} (${quote.provider})` : undefined,
                    hybridMerged ? t.hybridHistoryHint : undefined,
                    adjTooltip,
                  ]
                    .filter(Boolean)
                    .join(' · ') || undefined
                }
                className="flex items-center gap-1.5 text-[10.5px] text-[var(--text-muted)] px-2.5 py-1 rounded-full glass-tile mr-0.5"
              >
                <span className="uppercase font-medium">{quote.provider}</span>
                {hybridMerged && historyProvider && historyProvider !== quote.provider && (
                  <span className="uppercase font-medium opacity-70">+ {historyProvider}</span>
                )}
                <span
                  title={adjTooltip}
                  className="text-[9.5px] font-semibold px-1.5 py-[1px] rounded-full bg-[var(--glass-subtle)] text-[var(--text-secondary)]"
                >
                  {adjLabel}
                </span>
                {(fromCache || quote.fromCache) && (
                  <span
                    className={`text-[9.5px] font-semibold px-1.5 py-[1px] rounded-full animate-fade-scale ${
                      cacheStale
                        ? 'bg-amber-500/15 text-amber-500'
                        : 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    }`}
                  >
                    {cacheStale ? t.cacheStaleBadge : t.cacheBadge}
                  </span>
                )}
                <span>·</span>
                <Clock className="w-3 h-3" />
                <span className="font-num">{formatTimeLabel(quote.timestamp)}</span>
              </div>
            ) : (
              <div className="flex items-center gap-1">
                <span
                  title={`${quote.provider} · ${adjTooltip}`}
                  className="text-[9.5px] font-semibold px-2 py-0.5 rounded-full glass-tile text-[var(--text-secondary)]"
                >
                  {adjLabel}
                </span>
                {(fromCache || quote.fromCache) && (
                  <span
                    title={`${quote.provider} · ${formatTimeLabel(quote.timestamp)}`}
                    className={`text-[9.5px] font-semibold px-2 py-0.5 rounded-full animate-fade-scale ${
                      cacheStale
                        ? 'bg-amber-500/15 text-amber-500'
                        : 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    }`}
                  >
                    {cacheStale ? t.cacheStaleBadge : t.cacheBadge}
                  </span>
                )}
              </div>
            );
          })()}

          <GlassPill
            size="xs"
            active={stockAlertsCount > 0}
            onClick={onOpenAlerts}
            title={t.alerts}
            className="px-2.5 py-1"
          >
            <Bell className={`w-3.5 h-3.5 ${stockAlertsCount > 0 ? 'text-amber-500' : ''}`} />
            {cw >= 660 && <span>{t.alerts}</span>}
            {stockAlertsCount > 0 && (
              <span className="font-num text-[10px] font-bold text-amber-500">
                {stockAlertsCount}
              </span>
            )}
          </GlassPill>

          <GlassPill
            size="xs"
            active={Boolean(position && position.shares > 0)}
            onClick={onOpenPosition}
            title={t.position}
            className="px-2.5 py-1"
          >
            <Briefcase className="w-3.5 h-3.5" />
            {cw >= 660 && <span>{t.position}</span>}
          </GlassPill>

          <GlassPill size="xs" active={isFavorite} onClick={onToggleFavorite} className="px-2.5 py-1">
            <Star
              key={isFavorite ? 'fav-on' : 'fav-off'}
              className={`w-3.5 h-3.5 animate-star-pop ${
                isFavorite ? 'text-amber-500' : 'text-[var(--text-muted)]'
              }`}
              fill={isFavorite ? 'currentColor' : 'none'}
            />
            {cw >= 500 && <span>{isFavorite ? t.favorited : t.favorite}</span>}
          </GlassPill>
        </div>
      </div>

      {/* Single-Row Scrollable Compact Telemetry Strip — preserves vertical chart height on 720p & high-DPI screens */}
      <div className="flex items-stretch gap-1.5 overflow-x-auto no-scrollbar relative z-10">
        {metrics.map((m) => (
          <div
            key={m.label}
            className={`shrink-0 flex-1 rounded-[11px] glass-tile flex flex-col justify-between ${
              compactVertical || cw < 680 ? 'min-w-[74px] px-2 py-0.5' : 'min-w-[88px] px-2.5 py-1'
            }`}
          >
            <span className="text-[9.5px] text-[var(--text-muted)] whitespace-nowrap">{m.label}</span>
            <span
              className="font-num text-[11.5px] font-semibold text-[var(--text-primary)] whitespace-nowrap"
              style={m.tone ? { color: m.tone } : undefined}
            >
              {m.value}
            </span>
          </div>
        ))}
      </div>

      {/* Personal Holdings Inline Strip */}
      {posSummary && position && (
        <button
          type="button"
          onClick={onOpenPosition}
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-1 rounded-[11px] glass-tile hover:bg-[var(--glass-bg-hover)] transition-colors cursor-pointer text-[11px] relative z-10"
        >
          <div className="flex items-center gap-3 flex-wrap">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
              <Briefcase className="w-3 h-3 text-[var(--accent)]" />
              {t.position}
            </span>
            <span className="text-[var(--text-secondary)]">
              {isCrypto ? t.quantityLabel : t.shares}:{' '}
              <b className="font-num text-[var(--text-primary)]">
                {privacyMode ? '••••' : formatQuantity(position.shares, isCrypto)}
              </b>
            </span>
            <span className="text-[var(--text-secondary)]">
              {t.avgCost}:{' '}
              <b className="font-num text-[var(--text-primary)]">
                {privacyMode ? '••••' : formatPrice(position.avgCost, quote?.currency)}
              </b>
            </span>
            {cw >= 540 && (
              <span className="text-[var(--text-secondary)]">
                {t.marketValue}:{' '}
                <b className="font-num text-[var(--text-primary)]">
                  {privacyMode ? '••••••' : formatPrice(posSummary.value, quote?.currency)}
                </b>
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 font-num font-semibold">
            {cw >= 680 && (
              <span className="text-[var(--text-muted)] font-sans font-normal">
                {t.todayPnl}:{' '}
                <b
                  className="font-num"
                  style={{ color: posSummary.todayPnl >= 0 ? palette.up : palette.down }}
                >
                  {privacyMode ? '••••' : formatSigned(posSummary.todayPnl)}
                </b>
              </span>
            )}
            <span style={{ color: posSummary.totalPnl >= 0 ? palette.up : palette.down }}>
              {t.totalPnl}: {privacyMode ? '••••' : formatSigned(posSummary.totalPnl)} (
              {formatSigned(posSummary.totalPnlPct, '%')})
            </span>
          </div>
        </button>
      )}
    </GlassCard>
  );
};

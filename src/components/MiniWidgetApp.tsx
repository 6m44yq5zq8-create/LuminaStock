import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  List,
  Minus,
  Pin,
  RefreshCw,
  Star,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  FavoriteStock,
  ResolvedAppearance,
  StockQuote,
} from '../../shared/types';
import { getTranslations } from '../i18n/extra';
import { getThemeMeta } from '../theme/themes';
import {
  formatPlainPrice,
  formatSigned,
  getTrendPalette,
  mergeQuotesPreservingSparkline,
} from '../utils/format';
import { api } from '../services/api';
import { Sparkline } from './Sparkline';

const DEFAULT_SETTINGS: AppSettings = {
  language: 'en',
  appearance: 'system',
  theme: 'minimal-slate',
  colorScheme: 'us',
  dataSource: 'auto',
  refreshIntervalSec: 30,
  defaultChartStyle: 'candlestick',
  defaultTimeframe: 'DAY',
  closeToTray: true,
  launchAtLogin: false,
  startMinimized: false,
  globalHotkeyEnabled: true,
  baseCurrency: 'USD',
  privacyMode: false,
};

const OPACITY_STEPS = [1, 0.82, 0.62];
const WIDGET_LIST_WIDTH = 316;
const WIDGET_LIST_HEIGHT = 300;
const WIDGET_CAPSULE_WIDTH = 348;
const WIDGET_CAPSULE_HEIGHT = 62;

export const MiniWidgetApp: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [systemMode, setSystemMode] = useState<ResolvedAppearance>('dark');
  const [favorites, setFavorites] = useState<FavoriteStock[]>([]);
  const [quotes, setQuotes] = useState<Record<string, StockQuote>>({});
  const [compact, setCompact] = useState(false);
  const [tickerIdx, setTickerIdx] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [opacityIdx, setOpacityIdx] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [tickFlashes, setTickFlashes] = useState<Record<string, 'animate-tick-up' | 'animate-tick-down'>>({});

  const prevPricesRef = useRef<Record<string, number>>({});
  const dataSourceRef = useRef(settings.dataSource);
  dataSourceRef.current = settings.dataSource;

  const resolvedMode: ResolvedAppearance =
    settings.appearance === 'system' ? systemMode : settings.appearance;
  const themeMeta = useMemo(() => getThemeMeta(settings.theme), [settings.theme]);
  const t = useMemo(() => getTranslations(settings.language), [settings.language]);
  const palette = useMemo(
    () => getTrendPalette(settings.colorScheme, resolvedMode),
    [settings.colorScheme, resolvedMode]
  );

  // Sync theme attributes so CSS variables mirror the main app in real time
  useEffect(() => {
    document.documentElement.setAttribute('data-mode', resolvedMode);
    document.documentElement.setAttribute('data-theme', settings.theme);
    document.documentElement.setAttribute('data-glass', settings.glassMaterial || 'balanced');
    document.documentElement.setAttribute('data-accent', settings.accentPreset || 'auto');
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
    const root = document.getElementById('root');
    if (root) root.style.background = 'transparent';
  }, [resolvedMode, settings.theme, settings.glassMaterial, settings.accentPreset]);

  // Trigger brief live price flash whenever any quote price changes
  useEffect(() => {
    const nextFlashes: Record<string, 'animate-tick-up' | 'animate-tick-down'> = {};
    let changed = false;
    for (const [id, q] of Object.entries(quotes)) {
      if (!q || typeof q.price !== 'number') continue;
      const prev = prevPricesRef.current[id];
      if (prev !== undefined && prev !== q.price) {
        const upMove = q.price > prev;
        nextFlashes[id] =
          settings.colorScheme === 'cn'
            ? upMove
              ? 'animate-tick-down'
              : 'animate-tick-up'
            : upMove
            ? 'animate-tick-up'
            : 'animate-tick-down';
        changed = true;
      }
      prevPricesRef.current[id] = q.price;
    }
    if (!changed) return;
    setTickFlashes((prev) => ({ ...prev, ...nextFlashes }));
    const timer = setTimeout(() => {
      setTickFlashes((prev) => {
        const copy = { ...prev };
        for (const k of Object.keys(nextFlashes)) delete copy[k];
        return copy;
      });
    }, 660);
    return () => clearTimeout(timer);
  }, [quotes, settings.colorScheme]);

  const loadData = useCallback(async () => {
    setRefreshing(true);
    try {
      const [s, favs, sys] = await Promise.all([
        api.getSettings(),
        api.getFavorites(),
        api.getSystemAppearance(),
      ]);
      setSettings(s);
      setFavorites(favs);
      setSystemMode(sys);
      if (favs.length > 0) {
        const batch = await api.getBatchQuotes(favs.slice(0, 8), s.dataSource);
        setQuotes((prev) => mergeQuotesPreservingSparkline(prev, batch));
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const unsubQuotes = api.onBackgroundQuotes((q) =>
      setQuotes((prev) => mergeQuotesPreservingSparkline(prev, q))
    );
    const unsubFavs = api.onFavoritesUpdated?.(async (favs) => {
      setFavorites(favs);
      if (favs.length > 0) {
        try {
          const batch = await api.getBatchQuotes(favs.slice(0, 8), dataSourceRef.current);
          setQuotes((prev) => mergeQuotesPreservingSparkline(prev, batch));
        } catch {
          // fallback timer or background monitor will populate quotes
        }
      }
    });
    const unsubSettings = api.onSettingsUpdated((s) => setSettings(s));
    const unsubSys = api.onSystemAppearanceChange((m) => setSystemMode(m));
    const reloadFavsTimer = setInterval(async () => {
      const favs = await api.getFavorites();
      setFavorites(favs);
    }, 30000);
    return () => {
      unsubQuotes();
      unsubFavs?.();
      unsubSettings();
      unsubSys();
      clearInterval(reloadFavsTimer);
    };
  }, [loadData]);

  const sortedFavs = useMemo(() => {
    return [...favorites]
      .sort((a, b) => (Boolean(a.pinned) === Boolean(b.pinned) ? 0 : a.pinned ? -1 : 1))
      .slice(0, 6);
  }, [favorites]);

  // Auto-cycle capsule ticker every 4s unless hovered
  useEffect(() => {
    if (!compact || isHovered || sortedFavs.length <= 1) return;
    const timer = setInterval(() => {
      setTickerIdx((i) => (i + 1) % sortedFavs.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [compact, isHovered, sortedFavs.length]);

  const stepCapsule = (delta: number) => {
    if (sortedFavs.length <= 1) return;
    setTickerIdx((i) => (i + delta + sortedFavs.length) % sortedFavs.length);
  };

  const handleToggleCompact = () => {
    const next = !compact;
    setCompact(next);
    api.resizeMiniWidget(
      next ? WIDGET_CAPSULE_WIDTH : WIDGET_LIST_WIDTH,
      next ? WIDGET_CAPSULE_HEIGHT : WIDGET_LIST_HEIGHT
    );
  };

  const handleCycleOpacity = () => {
    const nextIdx = (opacityIdx + 1) % OPACITY_STEPS.length;
    setOpacityIdx(nextIdx);
    api.setMiniWidgetOpacity(OPACITY_STEPS[nextIdx]);
  };

  const renderAmbientOrbs = () =>
    themeMeta.isVivid ? (
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="mini-widget-orb mini-widget-orb-1" />
        <div className="mini-widget-orb mini-widget-orb-2" />
        <div className="mini-widget-orb mini-widget-orb-3" />
      </div>
    ) : null;

  const safeIdx = sortedFavs.length > 0 ? tickerIdx % sortedFavs.length : 0;
  const activeCapsuleItem = sortedFavs[safeIdx];
  const activeCapsuleQuote = activeCapsuleItem ? quotes[activeCapsuleItem.id] : undefined;

  if (compact) {
    const isUp = (activeCapsuleQuote?.change ?? 0) >= 0;
    const color = activeCapsuleQuote ? (isUp ? palette.up : palette.down) : palette.flat;
    return (
      <div className="h-screen w-screen p-2 select-none">
        <div
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          onWheel={(e) => {
            if (sortedFavs.length > 1 && Math.abs(e.deltaY) > 0) {
              stepCapsule(e.deltaY > 0 ? 1 : -1);
            }
          }}
          className="mini-widget-shell liquid-rim app-drag h-full w-full rounded-full animate-fade-scale"
        >
          {renderAmbientOrbs()}
          <div className="mini-widget-wash relative z-10 h-full w-full px-3 flex items-center justify-between gap-1.5">
            {activeCapsuleItem ? (
              <div className="app-no-drag flex items-center gap-1 min-w-0 flex-1">
                {sortedFavs.length > 1 && (
                  <button
                    type="button"
                    onClick={() => stepCapsule(-1)}
                    className="p-0.5 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-subtle)] transition-all active:scale-90 cursor-pointer shrink-0"
                    aria-label="Previous stock"
                  >
                    <ChevronLeft className="w-3 h-3" />
                  </button>
                )}

                <button
                  key={activeCapsuleItem.id}
                  type="button"
                  onClick={() => api.openStockInMain(activeCapsuleItem)}
                  className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden text-left cursor-pointer px-1.5 py-0.5 rounded-full hover:bg-[var(--glass-subtle)] transition-colors animate-ticker-swap"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0" />
                  <span className="font-num font-bold text-xs text-[var(--text-primary)] truncate">
                    {activeCapsuleItem.symbol}
                  </span>
                  <Sparkline
                    data={activeCapsuleQuote?.sparkline}
                    color={color}
                    width={30}
                    height={15}
                    className="shrink-0"
                  />
                  <span
                    className={`font-num font-semibold text-xs text-[var(--text-primary)] ml-auto shrink-0 ${
                      tickFlashes[activeCapsuleItem.id] ?? ''
                    }`}
                  >
                    {activeCapsuleQuote ? formatPlainPrice(activeCapsuleQuote.price) : '—'}
                  </span>
                  <span
                    className="font-num text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0"
                    style={{
                      color,
                      backgroundColor: activeCapsuleQuote
                        ? isUp
                          ? palette.upBg
                          : palette.downBg
                        : 'transparent',
                    }}
                  >
                    {activeCapsuleQuote
                      ? formatSigned(activeCapsuleQuote.changePercent, '%')
                      : '—'}
                  </span>
                </button>

                {sortedFavs.length > 1 && (
                  <button
                    type="button"
                    onClick={() => stepCapsule(1)}
                    className="p-0.5 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-subtle)] transition-all active:scale-90 cursor-pointer shrink-0"
                    aria-label="Next stock"
                  >
                    <ChevronRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            ) : (
              <span className="text-xs font-medium text-[var(--text-muted)] pl-1">
                LuminaStock
              </span>
            )}

            <div className="app-no-drag flex items-center gap-0.5 shrink-0 pl-0.5 border-l border-glass-divider">
              <button
                type="button"
                onClick={handleToggleCompact}
                title={t.widgetList}
                className="p-1 rounded-full hover:bg-[var(--glass-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all active:scale-90 cursor-pointer"
              >
                <List className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => api.toggleMiniWidget()}
                title={t.close}
                className="p-1 rounded-full hover:bg-red-500/20 text-[var(--text-muted)] hover:text-red-500 transition-all active:scale-90 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen p-2 select-none">
      <div className="mini-widget-shell liquid-rim h-full w-full rounded-[20px] animate-fade-scale">
        {renderAmbientOrbs()}
        <div className="mini-widget-wash relative z-10 h-full w-full p-2.5 flex flex-col gap-1.5">
          {/* Widget Header */}
          <div className="app-drag flex items-center justify-between px-1 pb-1.5 border-b border-glass-divider shrink-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="w-4 h-4 rounded-[5px] flex items-center justify-center bg-[var(--accent-soft)] text-[var(--accent)] shrink-0">
                <svg viewBox="0 0 20 20" fill="none" className="w-2.5 h-2.5">
                  <rect x="3" y="11" width="2.8" height="5.5" rx="0.8" fill="currentColor" opacity="0.45" />
                  <rect x="8.6" y="7.5" width="2.8" height="9" rx="0.8" fill="currentColor" opacity="0.72" />
                  <rect x="14.2" y="3.5" width="2.8" height="13" rx="0.8" fill="currentColor" />
                </svg>
              </div>
              <span className="text-[11px] font-semibold tracking-tight text-[var(--text-primary)] truncate">
                LuminaStock
              </span>
              {sortedFavs.length > 0 && (
                <span className="font-num text-[9.5px] font-semibold px-1.5 py-[1px] rounded-full glass-tile text-[var(--text-muted)]">
                  {sortedFavs.length}
                </span>
              )}
            </div>

            <div className="app-no-drag flex items-center gap-0.5">
              <button
                type="button"
                onClick={loadData}
                title={t.refreshNow}
                className="p-1 rounded-full hover:bg-[var(--glass-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all active:scale-90 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3 h-3 transition-transform ${
                    refreshing ? 'animate-spin text-[var(--accent)]' : ''
                  }`}
                />
              </button>
              <button
                type="button"
                onClick={handleCycleOpacity}
                title={`${Math.round(OPACITY_STEPS[opacityIdx] * 100)}%`}
                className="p-1 rounded-full hover:bg-[var(--glass-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all active:scale-90 cursor-pointer"
              >
                {opacityIdx === 0 ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              </button>
              <button
                type="button"
                onClick={handleToggleCompact}
                title={t.widgetCapsule}
                className="p-1 rounded-full hover:bg-[var(--glass-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all active:scale-90 cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              {sortedFavs[0] && (
                <button
                  type="button"
                  onClick={() => api.openStockInMain(sortedFavs[0])}
                  title={t.widgetExpandMain}
                  className="p-1 rounded-full hover:bg-[var(--glass-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all active:scale-90 cursor-pointer"
                >
                  <ExternalLink className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() => api.toggleMiniWidget()}
                title={t.close}
                className="p-1 rounded-full hover:bg-red-500/20 text-[var(--text-muted)] hover:text-red-500 transition-all active:scale-90 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Compact Watchlist Rows */}
          <div className="flex-1 overflow-y-auto no-scrollbar flex flex-col gap-1 min-h-0">
            {sortedFavs.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-1.5 text-center px-3">
                <Star className="w-5 h-5 text-[var(--text-muted)] opacity-50" />
                <span className="text-[11px] text-[var(--text-secondary)]">
                  {t.watchlistEmptyTitle}
                </span>
              </div>
            ) : (
              sortedFavs.map((item, idx) => {
                const q = quotes[item.id];
                const isUp = (q?.change ?? 0) >= 0;
                const color = q ? (isUp ? palette.up : palette.down) : palette.flat;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => api.openStockInMain(item)}
                    style={{ '--stagger-i': idx } as React.CSSProperties}
                    className="group flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[12px] glass-tile hover:bg-[var(--glass-bg-hover)] hover:border-[var(--glass-border-side)] active:scale-[0.985] transition-all cursor-pointer text-left animate-stagger-in"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        {item.pinned && (
                          <Pin className="w-2.5 h-2.5 text-[var(--accent)] shrink-0 -rotate-45" />
                        )}
                        <span className="font-num font-semibold text-[11.5px] text-[var(--text-primary)] truncate">
                          {item.symbol}
                        </span>
                      </div>
                      <div className="text-[9.5px] text-[var(--text-muted)] truncate">
                        {item.name}
                      </div>
                    </div>
                    <Sparkline data={q?.sparkline} color={color} width={44} height={18} />
                    <div className="text-right shrink-0 min-w-[60px]">
                      <div
                        className={`font-num font-semibold text-[11.5px] text-[var(--text-primary)] px-1 -mx-1 ${
                          tickFlashes[item.id] ?? ''
                        }`}
                      >
                        {q ? formatPlainPrice(q.price) : '—'}
                      </div>
                      <div
                        className="inline-flex items-center justify-end font-num text-[9.5px] font-semibold px-1.5 py-[1px] rounded-full"
                        style={{
                          color,
                          backgroundColor: q ? (isUp ? palette.upBg : palette.downBg) : 'transparent',
                        }}
                      >
                        {q ? formatSigned(q.changePercent, '%') : '—'}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};


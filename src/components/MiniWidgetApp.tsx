import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, Eye, EyeOff, List, Minus, RefreshCw, X } from 'lucide-react';
import type {
  AppSettings,
  FavoriteStock,
  ResolvedAppearance,
  StockQuote,
} from '../../shared/types';
import { getTranslations } from '../i18n/extra';
import { formatPlainPrice, formatSigned, getTrendPalette } from '../utils/format';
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
  defaultTimeframe: '3M',
  closeToTray: true,
  launchAtLogin: false,
  startMinimized: false,
  globalHotkeyEnabled: true,
  baseCurrency: 'USD',
  privacyMode: false,
};

const OPACITY_STEPS = [1, 0.82, 0.62];

export const MiniWidgetApp: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [systemMode, setSystemMode] = useState<ResolvedAppearance>('dark');
  const [favorites, setFavorites] = useState<FavoriteStock[]>([]);
  const [quotes, setQuotes] = useState<Record<string, StockQuote>>({});
  const [compact, setCompact] = useState(false);
  const [tickerIdx, setTickerIdx] = useState(0);
  const [opacityIdx, setOpacityIdx] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const resolvedMode: ResolvedAppearance =
    settings.appearance === 'system' ? systemMode : settings.appearance;
  const t = useMemo(() => getTranslations(settings.language), [settings.language]);
  const palette = useMemo(
    () => getTrendPalette(settings.colorScheme, resolvedMode),
    [settings.colorScheme, resolvedMode]
  );

  // Make document transparent so rounded floating glass sits cleanly over desktop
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
        setQuotes((prev) => ({ ...prev, ...batch }));
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const unsubQuotes = api.onBackgroundQuotes((q) => setQuotes((prev) => ({ ...prev, ...q })));
    const unsubSettings = api.onSettingsUpdated((s) => setSettings(s));
    const unsubSys = api.onSystemAppearanceChange((m) => setSystemMode(m));
    const reloadFavsTimer = setInterval(async () => {
      const favs = await api.getFavorites();
      setFavorites(favs);
    }, 15000);
    return () => {
      unsubQuotes();
      unsubSettings();
      unsubSys();
      clearInterval(reloadFavsTimer);
    };
  }, [loadData]);

  // Auto-cycle capsule ticker every 4s
  useEffect(() => {
    if (!compact || favorites.length <= 1) return;
    const timer = setInterval(() => {
      setTickerIdx((i) => (i + 1) % favorites.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [compact, favorites.length]);

  const sortedFavs = useMemo(() => {
    return [...favorites]
      .sort((a, b) => (Boolean(a.pinned) === Boolean(b.pinned) ? 0 : a.pinned ? -1 : 1))
      .slice(0, 6);
  }, [favorites]);

  const handleToggleCompact = () => {
    const next = !compact;
    setCompact(next);
    api.resizeMiniWidget(300, next ? 68 : 238);
  };

  const handleCycleOpacity = () => {
    const nextIdx = (opacityIdx + 1) % OPACITY_STEPS.length;
    setOpacityIdx(nextIdx);
    api.setMiniWidgetOpacity(OPACITY_STEPS[nextIdx]);
  };

  const activeCapsuleItem = sortedFavs[tickerIdx % Math.max(1, sortedFavs.length)];
  const activeCapsuleQuote = activeCapsuleItem ? quotes[activeCapsuleItem.id] : undefined;

  if (compact) {
    const isUp = (activeCapsuleQuote?.change ?? 0) >= 0;
    const color = activeCapsuleQuote ? (isUp ? palette.up : palette.down) : palette.flat;
    return (
      <div className="h-screen w-screen p-1.5 select-none">
        <div
          className="app-drag h-full w-full rounded-full px-3.5 flex items-center justify-between gap-2 liquid-popover"
          style={{
            background:
              resolvedMode === 'light'
                ? 'rgba(250, 252, 255, 0.90)'
                : 'rgba(16, 20, 28, 0.88)',
          }}
        >
          {activeCapsuleItem ? (
            <button
              type="button"
              onClick={() => api.openStockInMain(activeCapsuleItem)}
              className="app-no-drag flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
            >
              <span className="font-num font-bold text-xs text-[var(--text-primary)] shrink-0">
                {activeCapsuleItem.symbol}
              </span>
              <Sparkline
                data={activeCapsuleQuote?.sparkline}
                color={color}
                width={42}
                height={18}
              />
              <span className="font-num font-semibold text-xs text-[var(--text-primary)] ml-auto">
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
                {activeCapsuleQuote ? formatSigned(activeCapsuleQuote.changePercent, '%') : '—'}
              </span>
            </button>
          ) : (
            <span className="text-xs text-[var(--text-muted)]">LuminaStock</span>
          )}

          <div className="app-no-drag flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleCompact}
              title={t.widgetList}
              className="p-1 rounded-full hover:bg-[var(--glass-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <List className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => api.toggleMiniWidget()}
              title={t.close}
              className="p-1 rounded-full hover:bg-red-500/20 text-[var(--text-muted)] hover:text-red-500 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen p-1.5 select-none">
      <div
        className="h-full w-full rounded-[20px] p-2.5 flex flex-col gap-1.5 liquid-popover overflow-hidden"
        style={{
          background:
            resolvedMode === 'light'
              ? 'rgba(248, 250, 253, 0.90)'
              : 'rgba(15, 19, 27, 0.88)',
        }}
      >
        {/* Widget Header */}
        <div className="app-drag flex items-center justify-between px-1 pb-1 border-b border-glass-divider shrink-0">
          <span className="text-[11px] font-semibold tracking-tight text-[var(--text-primary)]">
            LuminaStock
          </span>
          <div className="app-no-drag flex items-center gap-1">
            <button
              type="button"
              onClick={loadData}
              title={t.refreshNow}
              className="p-1 rounded-full hover:bg-[var(--glass-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin text-[var(--accent)]' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleCycleOpacity}
              title={`${Math.round(OPACITY_STEPS[opacityIdx] * 100)}%`}
              className="p-1 rounded-full hover:bg-[var(--glass-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {opacityIdx === 0 ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            </button>
            <button
              type="button"
              onClick={handleToggleCompact}
              title={t.widgetCapsule}
              className="p-1 rounded-full hover:bg-[var(--glass-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Minus className="w-3 h-3" />
            </button>
            {sortedFavs[0] && (
              <button
                type="button"
                onClick={() => api.openStockInMain(sortedFavs[0])}
                title={t.widgetExpandMain}
                className="p-1 rounded-full hover:bg-[var(--glass-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <ExternalLink className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              onClick={() => api.toggleMiniWidget()}
              title={t.close}
              className="p-1 rounded-full hover:bg-red-500/20 text-[var(--text-muted)] hover:text-red-500 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Compact Watchlist Rows */}
        <div className="flex-1 overflow-y-auto flex flex-col gap-1 min-h-0">
          {sortedFavs.map((item) => {
            const q = quotes[item.id];
            const isUp = (q?.change ?? 0) >= 0;
            const color = q ? (isUp ? palette.up : palette.down) : palette.flat;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => api.openStockInMain(item)}
                className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl glass-tile hover:bg-[var(--glass-bg-hover)] transition-colors cursor-pointer text-left"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-num font-semibold text-[11.5px] text-[var(--text-primary)] truncate">
                    {item.symbol}
                  </div>
                  <div className="text-[9.5px] text-[var(--text-muted)] truncate">{item.name}</div>
                </div>
                <Sparkline data={q?.sparkline} color={color} width={44} height={18} />
                <div className="text-right shrink-0 min-w-[58px]">
                  <div className="font-num font-semibold text-[11.5px] text-[var(--text-primary)]">
                    {q ? formatPlainPrice(q.price) : '—'}
                  </div>
                  <div className="font-num text-[9.5px] font-semibold" style={{ color }}>
                    {q ? formatSigned(q.changePercent, '%') : '—'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

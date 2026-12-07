import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  Clock,
  Command,
  Copy,
  Download,
  Eye,
  EyeOff,
  Globe,
  Minus,
  Monitor,
  Moon,
  Palette,
  PanelLeft,
  PictureInPicture2,
  Pin,
  RefreshCw,
  Search,
  Settings,
  Square,
  Star,
  Sun,
  X,
} from 'lucide-react';
import type {
  AccentPreset,
  AppearanceMode,
  ColorScheme,
  DataSourceMode,
  GlassMaterial,
  GlassTheme,
  LanguageCode,
  ResolvedAppearance,
  StockIdentifier,
  UpdateStatus,
} from '../../shared/types';
import { LANGUAGES } from '../i18n/translations';
import type { FullTranslationDict } from '../i18n/extra';
import { api } from '../services/api';
import { announceMenuOpen, subscribeMenuOpen } from '../utils/menuCoordinator';
import { AnchoredPopover } from './AnchoredPopover';
import { ThemeStudio } from './ThemeStudio';

export interface CommandItem {
  id: string;
  label: string;
  shortcut?: string;
  run: () => void;
}

interface TopBarProps {
  t: FullTranslationDict;
  language: LanguageCode;
  appearance: AppearanceMode;
  resolvedMode: ResolvedAppearance;
  theme: GlassTheme;
  glassMaterial: GlassMaterial;
  accentPreset: AccentPreset;
  colorScheme: ColorScheme;
  dataSource: DataSourceMode;
  privacyMode: boolean;
  miniWidgetOpen: boolean;
  sidebarOpen: boolean;
  viewportWidth?: number;
  compactVertical?: boolean;
  popularStocks: StockIdentifier[];
  recentStocks: StockIdentifier[];
  favoriteIds: Set<string>;
  activeAlertsCount: number;
  triggeredAlertsCount: number;
  alwaysOnTop: boolean;
  isMaximized: boolean;
  isRefreshing: boolean;
  updateStatus?: UpdateStatus;
  commands: CommandItem[];
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onSelectStock: (stock: StockIdentifier) => void;
  onToggleFavorite: (stock: StockIdentifier) => void;
  onLanguageChange: (lang: LanguageCode) => void;
  onAppearanceChange: (mode: AppearanceMode) => void;
  onThemeChange: (theme: GlassTheme) => void;
  onGlassMaterialChange: (material: GlassMaterial) => void;
  onAccentPresetChange: (accent: AccentPreset) => void;
  onColorSchemeChange: (scheme: ColorScheme) => void;
  onTogglePrivacy: () => void;
  onToggleMiniWidget: () => void;
  onToggleSidebar: () => void;
  onToggleAlwaysOnTop: () => void;
  onOpenAlerts: () => void;
  onRefreshAll: () => void;
  onOpenSettings: () => void;
  onOpenUpdateModal?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  t,
  language,
  appearance,
  resolvedMode,
  theme,
  glassMaterial,
  accentPreset,
  colorScheme,
  dataSource,
  privacyMode,
  miniWidgetOpen,
  sidebarOpen,
  viewportWidth,
  compactVertical,
  popularStocks,
  recentStocks,
  favoriteIds,
  activeAlertsCount,
  triggeredAlertsCount,
  alwaysOnTop,
  isMaximized,
  isRefreshing,
  updateStatus,
  commands,
  searchInputRef,
  onSelectStock,
  onToggleFavorite,
  onLanguageChange,
  onAppearanceChange,
  onThemeChange,
  onGlassMaterialChange,
  onAccentPresetChange,
  onColorSchemeChange,
  onTogglePrivacy,
  onToggleMiniWidget,
  onToggleSidebar,
  onToggleAlwaysOnTop,
  onOpenAlerts,
  onRefreshAll,
  onOpenSettings,
  onOpenUpdateModal,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<StockIdentifier[]>([]);
  const [searching, setSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);

  const searchBoxRef = useRef<HTMLDivElement>(null);
  const langMenuRef = useRef<HTMLDivElement>(null);
  const themeMenuRef = useRef<HTMLDivElement>(null);

  const isCommandMode = query.trimStart().startsWith('>');
  const commandFilter = isCommandMode ? query.trimStart().slice(1).trim().toLowerCase() : '';

  const filteredCommands = useMemo(() => {
    if (!isCommandMode) return [];
    if (!commandFilter) return commands;
    return commands.filter((c) => c.label.toLowerCase().includes(commandFilter));
  }, [isCommandMode, commandFilter, commands]);

  const [popularFilter, setPopularFilter] = useState<'all' | 'equity' | 'crypto' | 'commodity'>('all');

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    const unsubMenu = subscribeMenuOpen('topbar-omnibar', () => setDropdownOpen(false));
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      unsubMenu();
    };
  }, []);

  useEffect(() => {
    if (dropdownOpen) announceMenuOpen('topbar-omnibar');
  }, [dropdownOpen]);

  useEffect(() => {
    if (isCommandMode) {
      setSearching(false);
      setActiveIdx(0);
      return;
    }
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setSearching(false);
      setActiveIdx(0);
      return;
    }

    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.searchStocks(trimmed, dataSource);
        if (!cancelled) {
          setResults(res);
          setActiveIdx(0);
        }
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, dataSource, isCommandMode]);

  const filteredPopularStocks = useMemo(() => {
    if (popularFilter === 'all') return popularStocks;
    if (popularFilter === 'crypto') {
      return popularStocks.filter((s) => s.assetType === 'CRYPTO' || s.exchange === 'CRYPTO');
    }
    if (popularFilter === 'commodity') {
      return popularStocks.filter((s) => s.assetType === 'COMMODITY' || s.exchange === 'COMMODITY');
    }
    return popularStocks.filter(
      (s) => s.assetType !== 'CRYPTO' && s.assetType !== 'COMMODITY'
    );
  }, [popularStocks, popularFilter]);

  const listItems = query.trim() ? results : filteredPopularStocks;

  const handleSelect = (stock: StockIdentifier) => {
    onSelectStock(stock);
    setDropdownOpen(false);
    setQuery('');
    searchInputRef.current?.blur();
  };

  const handleRunCommand = (cmd: CommandItem) => {
    cmd.run();
    setDropdownOpen(false);
    setQuery('');
    searchInputRef.current?.blur();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!dropdownOpen) {
      if (e.key === 'ArrowDown') setDropdownOpen(true);
      return;
    }
    const maxLen = isCommandMode ? filteredCommands.length : listItems.length;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, Math.max(0, maxLen - 1)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (isCommandMode && filteredCommands[activeIdx]) {
        handleRunCommand(filteredCommands[activeIdx]);
      } else if (!isCommandMode && listItems[activeIdx]) {
        handleSelect(listItems[activeIdx]);
      }
    } else if (e.key === 'Escape') {
      setDropdownOpen(false);
      searchInputRef.current?.blur();
    }
  };

  const isMac = api?.platform === 'darwin';
  const currentLangMeta = LANGUAGES.find((l) => l.code === language) ?? LANGUAGES[0];
  const vpWidth = viewportWidth ?? 1280;
  const hideBrandIcon = !isMac && vpWidth < 740;
  const compactControls = vpWidth < 780;

  const AppearanceIcon =
    appearance === 'system' ? Monitor : appearance === 'light' ? Sun : Moon;

  return (
    <header
      className={`app-drag relative z-40 flex items-center justify-between gap-1.5 sm:gap-2.5 px-2.5 sm:px-4 shrink-0 ${
        compactVertical ? 'pt-1.5 pb-1' : 'pt-2.5 pb-1.5'
      }`}
    >
      {/* Left Brand Mark + Responsive Sidebar Toggle */}
      <div className={`flex items-center gap-1.5 sm:gap-2 shrink-0 ${isMac ? 'pl-[72px]' : ''}`}>
        <button
          type="button"
          data-tour="sidebar-toggle"
          onClick={onToggleSidebar}
          title={`${t.toggleSidebar} (${isMac ? '⌘B' : 'Ctrl+B'})`}
          className={`app-no-drag liquid-pill w-8 h-8 p-0 ${
            sidebarOpen ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
          }`}
        >
          <PanelLeft className="w-3.5 h-3.5" />
        </button>
        {!hideBrandIcon && (
          <div className="w-7 h-7 rounded-[9px] liquid-glass-elevated flex items-center justify-center shrink-0">
            <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4 text-[var(--text-primary)]">
              <rect x="3" y="11" width="2.6" height="5.5" rx="0.8" fill="currentColor" opacity="0.45" />
              <rect x="8.7" y="7.5" width="2.6" height="9" rx="0.8" fill="currentColor" opacity="0.72" />
              <rect x="14.4" y="3.5" width="2.6" height="13" rx="0.8" fill="currentColor" />
            </svg>
          </div>
        )}
        <span className="text-[14px] font-semibold tracking-tight text-[var(--text-primary)] hidden lg:inline">
          {t.appName}
        </span>
      </div>

      {/* Center Omnibar: Global Stock Search + `>` Command Palette */}
      <div
        ref={searchBoxRef}
        data-tour="omnibar"
        className="app-no-drag relative flex-1 min-w-[104px] max-w-[520px] mx-0.5 sm:mx-2"
      >
        <div
          className={`flex items-center gap-2.5 px-3.5 py-1.5 rounded-full liquid-glass transition-all ${
            dropdownOpen ? 'border-[var(--accent-border)] bg-[var(--glass-bg-elevated)]' : ''
          }`}
        >
          {isCommandMode ? (
            <Command className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
          ) : (
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          )}
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onFocus={() => setDropdownOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setDropdownOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder={`${t.searchPlaceholder} (BTC-USD, GC=F)`}
            className="w-full bg-transparent border-none outline-none text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                searchInputRef.current?.focus();
              }}
              className="p-0.5 rounded-full hover:bg-[var(--glass-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <div className="hidden md:flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setQuery('>');
                  setDropdownOpen(true);
                  searchInputRef.current?.focus();
                }}
                title="Command Palette (>)"
                className="px-1.5 py-0.5 rounded-md text-[10px] font-num text-[var(--text-muted)] hover:text-[var(--text-primary)] glass-tile cursor-pointer"
              >
                &gt;
              </button>
              <kbd className="px-1.5 py-0.5 rounded-md text-[10px] font-num text-[var(--text-muted)] glass-tile">
                {isMac ? '⌘K' : 'Ctrl K'}
              </kbd>
            </div>
          )}
        </div>

        {/* Omnibar Dropdown */}
        {dropdownOpen && (
          <div className="absolute left-0 right-0 mt-2 rounded-[20px] p-2 liquid-popover z-50 max-h-[min(430px,calc(100vh-76px))] overflow-y-auto animate-popover-in">
            {isCommandMode ? (
              <div className="flex flex-col gap-0.5">
                {filteredCommands.map((cmd, idx) => (
                  <button
                    key={cmd.id}
                    type="button"
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => handleRunCommand(cmd)}
                    className={`flex items-center justify-between px-3 py-2 rounded-[13px] text-xs font-medium cursor-pointer transition-colors text-left ${
                      idx === activeIdx
                        ? 'bg-[var(--glass-bg-active)] text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--glass-subtle)]'
                    }`}
                  >
                    <span>{cmd.label}</span>
                    {cmd.shortcut && (
                      <span className="font-num text-[10px] text-[var(--text-muted)]">
                        {cmd.shortcut}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            ) : (
              <>
                {!query.trim() && recentStocks.length > 0 && (
                  <div className="px-2 pb-2 mb-1.5 border-b border-glass-divider">
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] py-1">
                      <Clock className="w-3 h-3" />
                      <span>{t.recentViewed}</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {recentStocks.slice(0, 6).map((rs) => (
                        <button
                          key={rs.id}
                          type="button"
                          onClick={() => handleSelect(rs)}
                          className="px-2.5 py-1 rounded-full text-[11px] glass-tile hover:bg-[var(--glass-bg-hover)] text-[var(--text-primary)] cursor-pointer flex items-center gap-1.5 transition-colors"
                        >
                          <span className="font-num font-semibold">{rs.symbol}</span>
                          <span className="text-[10px] text-[var(--text-muted)] max-w-[70px] truncate">
                            {rs.name}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] flex flex-wrap items-center justify-between gap-1.5">
                  <span>
                    {query.trim() ? (searching ? t.searching : `${results.length}`) : t.popularMarkets}
                  </span>
                  {!query.trim() && (
                    <div className="flex items-center gap-0.5 p-0.5 rounded-full glass-tile normal-case tracking-normal">
                      {(
                        [
                          { id: 'all', label: t.assetFilterAll },
                          { id: 'equity', label: t.assetFilterEquities },
                          { id: 'crypto', label: t.assetFilterCrypto },
                          { id: 'commodity', label: t.assetFilterCommodities },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            setPopularFilter(tab.id);
                            setActiveIdx(0);
                          }}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-medium cursor-pointer transition-colors ${
                            popularFilter === tab.id
                              ? 'liquid-pill-active text-[var(--text-primary)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  )}
                  {searching && (
                    <span className="w-3 h-3 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
                  )}
                </div>

                {!searching && query.trim() && listItems.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[var(--text-secondary)]">
                    {t.noResults}
                  </div>
                ) : (
                  <div className="flex flex-col gap-0.5">
                    {listItems.map((item, idx) => {
                      const isFav = favoriteIds.has(item.id);
                      const isSelected = idx === activeIdx;
                      return (
                        <div
                          key={item.id}
                          onMouseEnter={() => setActiveIdx(idx)}
                          onClick={() => handleSelect(item)}
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-[13px] cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[var(--glass-bg-active)]'
                              : 'hover:bg-[var(--glass-subtle)]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold glass-tile text-[var(--text-secondary)] shrink-0">
                              {item.assetType === 'CRYPTO' || item.exchange === 'CRYPTO'
                                ? t.assetFilterCrypto
                                : item.assetType === 'COMMODITY' || item.exchange === 'COMMODITY'
                                ? t.assetFilterCommodities
                                : t.markets[item.market]}
                            </span>
                            <div className="min-w-0 flex items-center gap-2">
                              <span className="font-num font-semibold text-[12.5px] text-[var(--text-primary)] shrink-0">
                                {item.symbol}
                              </span>
                              <span className="text-xs text-[var(--text-secondary)] truncate">
                                {item.name}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[10px] text-[var(--text-muted)] hidden sm:inline">
                              {item.exchange}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleFavorite(item);
                              }}
                              title={isFav ? t.removeFromWatchlist : t.addToWatchlist}
                              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                                isFav
                                  ? 'text-amber-500 bg-amber-500/12 hover:bg-amber-500/20'
                                  : 'text-[var(--text-muted)] hover:text-amber-500 hover:bg-[var(--glass-subtle)]'
                              }`}
                            >
                              <Star className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Right Utility Controls + Native Window Controls */}
      <div className="app-no-drag flex items-center gap-1.5 shrink-0">
        <div data-tour="topbar-tools" className="flex items-center gap-1.5">
        {/* Privacy Stealth Mode */}
        <button
          type="button"
          onClick={onTogglePrivacy}
          title={t.privacyMode}
          className={`liquid-pill w-8 h-8 p-0 hidden md:inline-flex ${privacyMode ? 'liquid-pill-active text-[var(--accent)]' : ''}`}
        >
          {privacyMode ? <EyeOff className="w-3.5 h-3.5 text-[var(--accent)]" /> : <Eye className="w-3.5 h-3.5" />}
        </button>

        {/* Floating Desktop Mini-Widget Toggle */}
        <button
          type="button"
          onClick={onToggleMiniWidget}
          title={`${t.miniWidget} (${isMac ? '⌥⇧M' : 'Alt+Shift+M'})`}
          className={`liquid-pill w-8 h-8 p-0 ${miniWidgetOpen ? 'liquid-pill-active text-[var(--accent)]' : ''}`}
        >
          <PictureInPicture2 className={`w-3.5 h-3.5 ${miniWidgetOpen ? 'text-[var(--accent)]' : ''}`} />
        </button>

        {/* Price Alerts Bell */}
        <button
          type="button"
          onClick={onOpenAlerts}
          title={t.alerts}
          className="liquid-pill w-8 h-8 p-0 relative"
        >
          <Bell className="w-3.5 h-3.5" />
          {(triggeredAlertsCount > 0 || activeAlertsCount > 0) && (
            <span
              className={`absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full text-[9px] font-num font-bold flex items-center justify-center ${
                triggeredAlertsCount > 0 ? 'bg-amber-500 text-white' : 'bg-[var(--accent)]'
              }`}
              style={triggeredAlertsCount > 0 ? undefined : { color: 'var(--accent-fg)' }}
            >
              {triggeredAlertsCount > 0 ? triggeredAlertsCount : activeAlertsCount}
            </span>
          )}
        </button>

        {/* Always-on-Top Pin */}
        <button
          type="button"
          onClick={onToggleAlwaysOnTop}
          title={t.alwaysOnTop}
          className={`liquid-pill w-8 h-8 p-0 hidden lg:inline-flex ${alwaysOnTop ? 'liquid-pill-active text-[var(--accent)]' : ''}`}
        >
          <Pin className={`w-3.5 h-3.5 transition-transform ${alwaysOnTop ? '-rotate-45 text-[var(--accent)]' : ''}`} />
        </button>

        {/* Refresh */}
        <button
          type="button"
          onClick={onRefreshAll}
          title={t.refreshNow}
          className="liquid-pill w-8 h-8 p-0 hidden md:inline-flex"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[var(--accent)]' : ''}`} />
        </button>

        {/* Quick Appearance & Theme Popover */}
        <div className="relative" ref={themeMenuRef}>
          <button
            type="button"
            onClick={() => {
              setLangMenuOpen(false);
              setDropdownOpen(false);
              setThemeMenuOpen((o) => !o);
            }}
            title={`${t.appearance} · ${t.theme}`}
            className={`liquid-pill px-2.5 h-8 text-xs font-medium gap-1.5 ${
              themeMenuOpen ? 'liquid-pill-active' : ''
            }`}
          >
            <AppearanceIcon className="w-3.5 h-3.5 text-[var(--text-primary)]" />
            <Palette className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          </button>

          <AnchoredPopover
            open={themeMenuOpen}
            anchorRef={themeMenuRef}
            onClose={() => setThemeMenuOpen(false)}
            menuId="topbar-theme"
            width={384}
            align="right"
            maxHeight={490}
            className="rounded-[20px] p-3.5 liquid-popover"
          >
            <ThemeStudio
              variant="popover"
              appearance={appearance}
              resolvedMode={resolvedMode}
              theme={theme}
              glassMaterial={glassMaterial}
              accentPreset={accentPreset}
              colorScheme={colorScheme}
              t={t}
              onChangeAppearance={onAppearanceChange}
              onChangeTheme={onThemeChange}
              onChangeGlassMaterial={onGlassMaterialChange}
              onChangeAccentPreset={onAccentPresetChange}
              onChangeColorScheme={onColorSchemeChange}
            />
          </AnchoredPopover>
        </div>

        {/* 10-Language Switcher */}
        <div className="relative" ref={langMenuRef}>
          <button
            type="button"
            onClick={() => {
              setThemeMenuOpen(false);
              setDropdownOpen(false);
              setLangMenuOpen((o) => !o);
            }}
            title={t.language}
            className={`liquid-pill px-2.5 h-8 text-xs font-medium gap-1.5 ${
              langMenuOpen ? 'liquid-pill-active' : ''
            }`}
          >
            <Globe className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
            <span className={compactControls ? 'hidden' : 'hidden md:inline'}>
              {currentLangMeta.shortLabel}
            </span>
          </button>

          <AnchoredPopover
            open={langMenuOpen}
            anchorRef={langMenuRef}
            onClose={() => setLangMenuOpen(false)}
            menuId="topbar-lang"
            width={264}
            align="right"
            maxHeight={360}
            className="rounded-[18px] p-1.5 liquid-popover grid grid-cols-2 gap-1"
          >
            {LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => {
                  onLanguageChange(lang.code);
                  setLangMenuOpen(false);
                }}
                className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  language === lang.code
                    ? 'liquid-pill-active text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--glass-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="truncate">{lang.nativeName}</span>
                {language === lang.code && <Check className="w-3 h-3 text-[var(--accent)] shrink-0" />}
              </button>
            ))}
          </AnchoredPopover>
        </div>

        {/* Available / Downloading Update Pill */}
        {updateStatus &&
          (updateStatus.stage === 'available' ||
            updateStatus.stage === 'downloading' ||
            updateStatus.stage === 'downloaded') && (
            <button
              type="button"
              onClick={onOpenUpdateModal}
              title={t.softwareUpdates}
              className={`liquid-pill px-2.5 h-8 text-[11px] font-semibold gap-1.5 text-emerald-500 border-emerald-500/35 animate-fade-scale ${
                updateStatus.stage === 'available' ? 'animate-update-glow' : ''
              }`}
            >
              <Download
                className={`w-3.5 h-3.5 ${updateStatus.stage === 'downloading' ? 'animate-bounce' : ''}`}
              />
              <span className="font-num hidden sm:inline">
                {updateStatus.stage === 'downloading'
                  ? `${updateStatus.progressPercent ?? 0}%`
                  : updateStatus.latestVersion
                  ? `v${updateStatus.latestVersion}`
                  : t.updateAvailable}
              </span>
            </button>
          )}

        {/* Settings */}
        <button
          type="button"
          onClick={onOpenSettings}
          title={t.settings}
          className="group liquid-pill w-8 h-8 p-0"
        >
          <Settings className="w-3.5 h-3.5 transition-transform duration-300 group-hover:rotate-45" />
        </button>
        </div>

        {!isMac && (
          <>
            <div className="w-px h-4 glass-divider mx-0.5 sm:mx-1" />

            {/* Window Controls (Windows / Linux) */}
            <button
              type="button"
              onClick={() => api.windowMinimize()}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--glass-subtle)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              aria-label="Minimize"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => api.windowMaximizeToggle()}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--glass-subtle)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              aria-label="Maximize"
            >
              {isMaximized ? <Copy className="w-3 h-3" /> : <Square className="w-3 h-3" />}
            </button>
            <button
              type="button"
              onClick={() => api.windowClose()}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-red-500/85 hover:text-white transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </>
        )}
      </div>
    </header>
  );
};

import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Bell,
  Briefcase,
  Check,
  FolderPlus,
  Grid3X3,
  LayoutGrid,
  LineChart,
  PieChart,
  Pin,
  Plus,
  Search,
  Star,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { isCryptoAsset } from '../../shared/cryptoUtils';
import type {
  ColorScheme,
  FavoriteStock,
  PriceAlert,
  ResolvedAppearance,
  StockIdentifier,
  StockPosition,
  StockQuote,
  WatchlistGroup,
  WorkspaceViewMode,
} from '../../shared/types';
import type { FullTranslationDict } from '../i18n/extra';
import { formatPlainPrice, formatSigned, formatSignedPrice, getTrendPalette } from '../utils/format';
import { AnchoredPopover } from './AnchoredPopover';
import { GlassCard, GlassPill } from './LiquidGlass';
import { Sparkline } from './Sparkline';

type SortMode = 'custom' | 'changeDesc' | 'changeAsc' | 'name';

interface WatchlistSidebarProps {
  favorites: FavoriteStock[];
  groups: WatchlistGroup[];
  quotes: Record<string, StockQuote>;
  positions: Record<string, StockPosition>;
  alerts: PriceAlert[];
  selectedId: string;
  popularStocks: StockIdentifier[];
  colorScheme: ColorScheme;
  resolvedMode: ResolvedAppearance;
  viewMode: WorkspaceViewMode;
  panelWidth?: number;
  compactVertical?: boolean;
  t: FullTranslationDict;
  onSelectStock: (stock: StockIdentifier) => void;
  onRemoveFavorite: (id: string) => void;
  onTogglePin: (id: string) => void;
  onCreateGroup: (name: string) => void;
  onDeleteGroup: (groupId: string) => void;
  onToggleFavoriteGroup: (stockId: string, groupId: string) => void;
  onChangeViewMode: (mode: WorkspaceViewMode) => void;
}

export const WatchlistSidebar: React.FC<WatchlistSidebarProps> = ({
  favorites,
  groups,
  quotes,
  positions,
  alerts,
  selectedId,
  popularStocks,
  colorScheme,
  resolvedMode,
  viewMode,
  panelWidth,
  compactVertical = false,
  t,
  onSelectStock,
  onRemoveFavorite,
  onTogglePin,
  onCreateGroup,
  onDeleteGroup,
  onToggleFavoriteGroup,
  onChangeViewMode,
}) => {
  const [filter, setFilter] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('custom');
  const [activeGroupId, setActiveGroupId] = useState<string>('all');
  const [addingGroup, setAddingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [groupMenuStockId, setGroupMenuStockId] = useState<string | null>(null);
  const groupAnchorRef = useRef<HTMLElement | null>(null);
  const filterInputRef = useRef<HTMLInputElement>(null);

  const palette = useMemo(() => getTrendPalette(colorScheme, resolvedMode), [colorScheme, resolvedMode]);
  const w = panelWidth ?? 280;
  const isCompact = w < 236;
  const isUltraNarrow = w < 210;
  const isWide = w >= 340;

  const activeAlertStockIds = useMemo(
    () => new Set(alerts.filter((a) => a.enabled && !a.triggered).map((a) => a.stockId)),
    [alerts]
  );

  const heldStockIds = useMemo(
    () =>
      new Set(
        Object.values(positions)
          .filter((p) => p && Number.isFinite(p.shares) && p.shares > 0)
          .map((p) => p.stockId)
      ),
    [positions]
  );

  const cycleSort = () => {
    const order: SortMode[] = ['custom', 'changeDesc', 'changeAsc', 'name'];
    setSortMode((cur) => order[(order.indexOf(cur) + 1) % order.length]);
  };

  const sortLabel =
    sortMode === 'changeDesc'
      ? t.sortChangeDesc
      : sortMode === 'changeAsc'
      ? t.sortChangeAsc
      : sortMode === 'name'
      ? t.sortName
      : t.sortCustom;

  const displayedFavorites = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const byGroup =
      activeGroupId === 'all'
        ? favorites
        : favorites.filter((f) => f.groupIds?.includes(activeGroupId));

    const filtered = q
      ? byGroup.filter(
          (f) =>
            f.symbol.toLowerCase().includes(q) ||
            f.name.toLowerCase().includes(q) ||
            f.market.toLowerCase().includes(q)
        )
      : [...byGroup];

    return filtered.sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      if (sortMode === 'changeDesc') {
        return (quotes[b.id]?.changePercent ?? -999) - (quotes[a.id]?.changePercent ?? -999);
      }
      if (sortMode === 'changeAsc') {
        return (quotes[a.id]?.changePercent ?? 999) - (quotes[b.id]?.changePercent ?? 999);
      }
      if (sortMode === 'name') {
        return a.symbol.localeCompare(b.symbol);
      }
      return 0;
    });
  }, [favorites, activeGroupId, filter, sortMode, quotes]);

  const discoverList = useMemo(() => {
    const favSet = new Set(favorites.map((f) => f.id));
    return popularStocks.filter((p) => !favSet.has(p.id)).slice(0, 6);
  }, [favorites, popularStocks]);

  const handleCreateGroupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newGroupName.trim();
    if (!trimmed) return;
    onCreateGroup(trimmed);
    setNewGroupName('');
    setAddingGroup(false);
  };

  return (
    <div className="h-full w-full flex flex-col gap-2.5 min-h-0">
      <GlassCard
        elevated
        className={`flex flex-col flex-1 min-h-0 rounded-[22px] ${
          isCompact || compactVertical ? 'p-2.5 gap-1.5' : 'p-3 gap-2'
        }`}
      >
        {/* Watchlist Header */}
        <div
          data-tour="watchlist-views"
          className={`flex items-center justify-between gap-1.5 px-0.5 ${
            w < 268 ? 'flex-wrap' : ''
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <h2 className="text-[13px] font-semibold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
              {t.watchlist}
            </h2>
            {!isUltraNarrow && (
              <span className="text-[10px] font-num font-semibold px-1.5 py-0.5 rounded-full glass-tile text-[var(--text-muted)] shrink-0">
                {displayedFavorites.length}
              </span>
            )}
          </div>

          <div className={`flex items-center shrink-0 ${w < 320 ? 'gap-0.5' : 'gap-1'}`}>
            <GlassPill
              size="xs"
              active={addingGroup}
              onClick={() => setAddingGroup((v) => !v)}
              title={t.newGroup}
              className={w < 320 ? 'px-1.5 py-1' : 'px-2 py-1'}
            >
              <FolderPlus className="w-3 h-3" />
            </GlassPill>
            <GlassPill
              size="xs"
              active={sortMode !== 'custom'}
              onClick={cycleSort}
              title={sortLabel}
              className={w < 320 ? 'px-1.5 py-1' : 'px-2 py-1'}
            >
              <ArrowUpDown className={`w-3 h-3 ${sortMode !== 'custom' ? 'text-[var(--accent)]' : ''}`} />
            </GlassPill>
            <GlassPill
              size="xs"
              active={viewMode === 'grid'}
              onClick={() => onChangeViewMode(viewMode === 'grid' ? 'chart' : 'grid')}
              title={viewMode === 'grid' ? t.backToChart : t.watchlistOverview}
              className={w < 320 ? 'px-1.5 py-1' : 'px-2 py-1'}
            >
              {viewMode === 'grid' ? (
                <LineChart className="w-3.5 h-3.5" />
              ) : (
                <LayoutGrid className="w-3.5 h-3.5" />
              )}
            </GlassPill>
            <GlassPill
              size="xs"
              active={viewMode === 'heatmap'}
              onClick={() => onChangeViewMode(viewMode === 'heatmap' ? 'chart' : 'heatmap')}
              title={t.heatmap}
              className={w < 320 ? 'px-1.5 py-1' : 'px-2 py-1'}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
            </GlassPill>
            <GlassPill
              size="xs"
              active={viewMode === 'portfolio'}
              onClick={() => onChangeViewMode(viewMode === 'portfolio' ? 'chart' : 'portfolio')}
              title={t.portfolioXray}
              className={w < 320 ? 'px-1.5 py-1' : 'px-2 py-1'}
            >
              <PieChart className="w-3.5 h-3.5" />
            </GlassPill>
          </div>
        </div>

        {/* Inline New Group Input */}
        {addingGroup && (
          <form onSubmit={handleCreateGroupSubmit} className="flex items-center gap-1.5 animate-fade-scale">
            <input
              type="text"
              autoFocus
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder={t.groupNamePlaceholder}
              maxLength={24}
              className="flex-1 px-2.5 py-1 rounded-full glass-tile bg-transparent outline-none text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
            <button
              type="submit"
              className="liquid-pill liquid-pill-active w-6 h-6 p-0 shrink-0"
              title={t.save}
            >
              <Plus className="w-3 h-3" />
            </button>
          </form>
        )}

        {/* Watchlist Group Filter Pills (shown whenever user created at least 1 custom group) */}
        {groups.length > 0 && (
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setActiveGroupId('all')}
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 cursor-pointer transition-colors ${
                activeGroupId === 'all'
                  ? 'liquid-pill-active text-[var(--text-primary)]'
                  : 'glass-tile text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.groupAll}
            </button>
            {groups.map((g) => (
              <div
                key={g.id}
                className={`group/tab inline-flex items-center gap-1 pl-2.5 pr-1.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 transition-colors ${
                  activeGroupId === g.id
                    ? 'liquid-pill-active text-[var(--text-primary)]'
                    : 'glass-tile text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveGroupId(g.id)}
                  className="cursor-pointer bg-transparent border-none p-0 text-inherit"
                >
                  {g.name}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (activeGroupId === g.id) setActiveGroupId('all');
                    onDeleteGroup(g.id);
                  }}
                  title={t.deleteGroup}
                  className="opacity-40 hover:opacity-100 hover:text-red-500 cursor-pointer bg-transparent border-none p-0"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Mini Filter */}
        <div
          className={`flex items-center gap-2 rounded-full glass-tile focus-within:border-[var(--accent-border)] ${
            isCompact ? 'px-2.5 py-1' : 'px-3 py-1.5'
          }`}
        >
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          <input
            ref={filterInputRef}
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && filter) {
                setFilter('');
              }
            }}
            placeholder={t.filterWatchlist}
            className="w-full bg-transparent border-none outline-none text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
          {filter && (
            <button
              type="button"
              onClick={() => {
                setFilter('');
                filterInputRef.current?.focus();
              }}
              aria-label="Clear filter"
              className="p-0.5 rounded-full hover:bg-[var(--glass-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer animate-fade-scale"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Watchlist Items */}
        <div className="flex-1 overflow-y-auto pr-0.5 flex flex-col gap-1.5 min-h-0">
          {displayedFavorites.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-10 px-4 gap-2">
              <Star className="w-7 h-7 text-[var(--text-muted)] opacity-40" />
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                {t.watchlistEmptyTitle}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                {t.watchlistEmptyDesc}
              </div>
            </div>
          ) : (
            displayedFavorites.map((fav) => {
              const q = quotes[fav.id];
              const isSelected = fav.id === selectedId && viewMode === 'chart';
              const isUp = (q?.change ?? 0) >= 0;
              const trendColor = q ? (isUp ? palette.up : palette.down) : palette.flat;
              const hasPos = heldStockIds.has(fav.id);
              const hasAlert = activeAlertStockIds.has(fav.id);

              return (
                <div
                  key={fav.id}
                  onClick={() => {
                    setGroupMenuStockId(null);
                    onSelectStock(fav);
                  }}
                  className={`group relative rounded-[15px] cursor-pointer transition-all duration-180 border hover:-translate-y-[1px] ${
                    isCompact || compactVertical ? 'px-2 py-1.5' : 'px-3 py-2.5'
                  } ${
                    isSelected
                      ? 'liquid-pill-active border-[var(--glass-border-side)]'
                      : 'glass-tile hover:bg-[var(--glass-bg-hover)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {fav.pinned && (
                          <Pin className="w-2.5 h-2.5 text-[var(--accent)] shrink-0 -rotate-45" />
                        )}
                        <span
                          className={`font-num font-semibold text-[var(--text-primary)] truncate ${
                            isCompact ? 'text-[11.5px]' : 'text-[12.5px]'
                          }`}
                        >
                          {fav.symbol}
                        </span>
                        {!isUltraNarrow && (
                          <span className="text-[9px] font-semibold px-1.5 py-[1px] rounded glass-tile text-[var(--text-muted)] shrink-0">
                            {isCryptoAsset(fav) ? t.assetFilterCrypto : t.markets[fav.market]}
                          </span>
                        )}
                        {hasPos && (
                          <Briefcase className="w-2.5 h-2.5 text-[var(--accent)] shrink-0" />
                        )}
                        {hasAlert && (
                          <Bell className="w-2.5 h-2.5 text-amber-500 shrink-0" />
                        )}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                        {fav.name}
                      </div>
                    </div>

                    {!isCompact && (
                      <Sparkline
                        data={q?.sparkline}
                        color={trendColor}
                        width={isWide ? 70 : 48}
                        height={isWide ? 24 : 22}
                      />
                    )}

                    <div
                      className={`text-right shrink-0 ${
                        isCompact ? 'min-w-[54px]' : isWide ? 'min-w-[82px]' : 'min-w-[66px]'
                      }`}
                    >
                      <div
                        className={`font-num font-semibold text-[var(--text-primary)] ${
                          isCompact ? 'text-[11.5px]' : 'text-[12.5px]'
                        }`}
                      >
                        {q ? formatPlainPrice(q.price) : '—'}
                      </div>
                      <div className="flex items-center justify-end gap-1 mt-0.5">
                        {isWide && q && (
                          <span
                            className="font-num text-[10px] font-medium opacity-80"
                            style={{ color: trendColor }}
                          >
                            {formatSignedPrice(q.change)}
                          </span>
                        )}
                        <span
                          className="inline-flex items-center justify-end font-num text-[10px] font-semibold px-1.5 py-[1px] rounded-full"
                          style={{
                            color: trendColor,
                            backgroundColor: q ? (isUp ? palette.upBg : palette.downBg) : 'transparent',
                          }}
                        >
                          {q ? formatSigned(q.changePercent, '%') : '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Hover Actions */}
                  <div
                    className={`flex items-center gap-0.5 p-0.5 rounded-full liquid-popover z-10 absolute right-1.5 top-1.5 transition-all duration-150 ${
                      groupMenuStockId === fav.id
                        ? 'opacity-100 scale-100 pointer-events-auto'
                        : 'opacity-0 scale-95 pointer-events-none group-hover:opacity-100 group-hover:scale-100 group-hover:pointer-events-auto'
                    }`}
                  >
                    {groups.length > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          groupAnchorRef.current = e.currentTarget;
                          setGroupMenuStockId((cur) => (cur === fav.id ? null : fav.id));
                        }}
                        title={t.assignGroups}
                        className="p-1 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-subtle)] cursor-pointer"
                      >
                        <Tag className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onTogglePin(fav.id);
                      }}
                      title={fav.pinned ? t.unpin : t.pinTop}
                      className={`p-1 rounded-full cursor-pointer transition-colors ${
                        fav.pinned
                          ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-subtle)]'
                      }`}
                    >
                      <Pin className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveFavorite(fav.id);
                      }}
                      title={t.removeFromWatchlist}
                      className="p-1 rounded-full text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Group Assignment Mini-Popover (Portal) */}
                  <AnchoredPopover
                    open={groupMenuStockId === fav.id && groups.length > 0}
                    anchorRef={groupAnchorRef}
                    onClose={() => setGroupMenuStockId(null)}
                    menuId="watchlist-group"
                    width={164}
                    align="right"
                    maxHeight={220}
                    className="rounded-xl p-1.5 liquid-popover flex flex-col gap-0.5"
                  >
                    {groups.map((g) => {
                      const checked = Boolean(fav.groupIds?.includes(g.id));
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => onToggleFavoriteGroup(fav.id, g.id)}
                          className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg text-[11px] hover:bg-[var(--glass-subtle)] text-[var(--text-primary)] cursor-pointer"
                        >
                          <span className="truncate">{g.name}</span>
                          {checked && <Check className="w-3 h-3 text-[var(--accent)] shrink-0" />}
                        </button>
                      );
                    })}
                  </AnchoredPopover>
                </div>
              );
            })
          )}
        </div>

        {/* Global Quick Picks */}
        {discoverList.length > 0 && (
          <div className="pt-2 border-t border-glass-divider">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] px-1 mb-1.5">
              {t.popularMarkets}
            </div>
            <div className="flex flex-wrap gap-1">
              {discoverList.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectStock(s)}
                  className="px-2 py-1 rounded-lg text-[10.5px] font-medium glass-tile hover:bg-[var(--glass-bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer flex items-center gap-1"
                >
                  <span className="font-num font-semibold text-[var(--text-primary)]">{s.symbol}</span>
                  {!isCompact && (
                    <span className={`opacity-70 truncate ${isWide ? 'max-w-[96px]' : 'max-w-[54px]'}`}>
                      {s.name}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </GlassCard>
    </div>
  );
};

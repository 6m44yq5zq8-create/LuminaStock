import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Newspaper,
  RefreshCw,
  X,
} from 'lucide-react';
import type { NewsApiProvider, StockIdentifier, StockNewsItem } from '../../shared/types';
import type { FullTranslationDict } from '../i18n/extra';
import { api } from '../services/api';
import { GlassCard } from './LiquidGlass';

interface NewsPanelProps {
  stock: StockIdentifier;
  items: StockNewsItem[];
  loading: boolean;
  errorMessage?: string | null;
  activeSource?: 'builtin' | NewsApiProvider;
  configuredProvider?: NewsApiProvider | null;
  t: FullTranslationDict;
  onRefresh: () => void;
  onClose: () => void;
}

function formatNewsTime(tsMs: number): string {
  const diffMin = Math.max(1, Math.floor((Date.now() - tsMs) / 60000));
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const d = new Date(tsMs);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function getProviderLabel(provider: NewsApiProvider, t: FullTranslationDict): string {
  if (provider === 'finnhub') return 'Finnhub';
  if (provider === 'marketaux') return 'Marketaux';
  if (provider === 'alphavantage') return 'Alpha Vantage';
  if (provider === 'alphai') return 'AlphAI';
  return t.newsProviderCustomHttp;
}

export const NewsPanel: React.FC<NewsPanelProps> = ({
  stock,
  items,
  loading,
  errorMessage = null,
  activeSource = 'builtin',
  configuredProvider = null,
  t,
  onRefresh,
  onClose,
}) => {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setExpandedIds({});
  }, [stock.id]);

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const activeProviderLabel =
    activeSource && activeSource !== 'builtin' ? getProviderLabel(activeSource, t) : null;
  const showManualHint = Boolean(configuredProvider && activeSource === 'builtin' && !errorMessage);

  return (
    <GlassCard elevated className="flex flex-col h-full w-full rounded-[22px] p-3.5 gap-2.5 overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-0.5 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Newspaper className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          <h2 className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
            {t.news} · {stock.symbol}
          </h2>
          {activeProviderLabel && (
            <span className="text-[9.5px] font-medium px-1.5 py-0.5 rounded-full glass-tile text-[var(--text-muted)] shrink-0">
              {activeProviderLabel}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            title={t.refreshNow}
            aria-label={t.refreshNow}
            className="liquid-pill w-7 h-7 p-0 disabled:opacity-60"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin text-[var(--accent)]' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onClose}
            title={t.close}
            aria-label={t.close}
            className="liquid-pill w-7 h-7 p-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showManualHint && configuredProvider && (
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="text-left text-[10.5px] px-2.5 py-1.5 rounded-xl glass-tile text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
        >
          {t.newsManualRefreshHint.replace('{provider}', getProviderLabel(configuredProvider, t))}
        </button>
      )}

      {errorMessage && (
        <div className="flex items-start gap-2 px-2.5 py-2 rounded-xl text-[10.5px] bg-amber-500/10 border border-amber-500/25 text-amber-600 dark:text-amber-400 shrink-0">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span className="leading-snug break-words">{errorMessage}</span>
        </div>
      )}

      <div className="flex-1 overflow-y-auto pr-0.5 flex flex-col gap-2 min-h-0">
        {loading && items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 gap-2.5 text-xs text-[var(--text-muted)]">
            <div className="w-6 h-6 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
            <span>{t.newsLoading}</span>
          </div>
        ) : items.length === 0 ? (
          <div className="py-12 px-4 text-center text-xs text-[var(--text-muted)]">
            {t.newsEmpty}
          </div>
        ) : (
          items.map((item) => {
            const relatedItems = item.relatedItems || [];
            const relatedCount = item.relatedCount ?? 1;
            const canExpand = relatedCount > 1 && relatedItems.length > 0;
            const isExpanded = Boolean(expandedIds[item.id]);
            const sourcePreview =
              item.relatedSources && item.relatedSources.length > 0
                ? item.relatedSources.slice(0, 4).join(', ')
                : undefined;

            return (
              <div
                key={item.id}
                className="rounded-[14px] glass-tile flex flex-col overflow-hidden transition-colors"
              >
                <button
                  type="button"
                  onClick={() => api.openExternalUrl(item.link)}
                  title={t.openArticle}
                  className="group text-left p-3 hover:bg-[var(--glass-bg-hover)] transition-colors cursor-pointer flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
                    <span className="font-medium truncate">{item.publisher}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="font-num">{formatNewsTime(item.publishedAt)}</span>
                      <ExternalLink className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  </div>
                  <div className="text-[12px] font-medium leading-snug text-[var(--text-primary)] line-clamp-3">
                    {item.title}
                  </div>
                  {item.summary && item.summary !== item.title && (
                    <p className="text-[11px] leading-relaxed text-[var(--text-secondary)] line-clamp-2 m-0">
                      {item.summary}
                    </p>
                  )}
                </button>

                {canExpand && (
                  <div className="border-t border-[var(--glass-border)]">
                    <button
                      type="button"
                      onClick={() => toggleExpanded(item.id)}
                      title={sourcePreview}
                      className="w-full flex items-center justify-between gap-2 px-3 py-1.5 text-[10px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)] transition-colors cursor-pointer"
                    >
                      <span className="truncate">
                        {isExpanded
                          ? t.newsHideRelated
                          : t.newsRelatedCount.replace('{count}', String(relatedCount))}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-3 h-3 shrink-0" />
                      ) : (
                        <ChevronDown className="w-3 h-3 shrink-0" />
                      )}
                    </button>

                    {isExpanded && (
                      <div className="flex flex-col border-t border-[var(--glass-border)]">
                        {relatedItems.map((rel, idx) => (
                          <button
                            key={`${item.id}-rel-${idx}`}
                            type="button"
                            onClick={() => api.openExternalUrl(rel.url)}
                            title={t.openArticle}
                            className="group text-left px-3 py-2 flex flex-col gap-0.5 hover:bg-[var(--glass-bg-hover)] transition-colors cursor-pointer border-b last:border-b-0 border-[var(--glass-border)]"
                          >
                            <div className="flex items-center justify-between gap-2 text-[9.5px] text-[var(--text-muted)]">
                              <span className="font-medium truncate">{rel.source}</span>
                              <div className="flex items-center gap-1 shrink-0">
                                <span className="font-num">{formatNewsTime(rel.publishedAt)}</span>
                                <ExternalLink className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                              </div>
                            </div>
                            <span className="text-[11px] leading-snug text-[var(--text-secondary)] line-clamp-2">
                              {rel.title}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </GlassCard>
  );
};

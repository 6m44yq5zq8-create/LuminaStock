import React from 'react';
import { ExternalLink, Newspaper, RefreshCw, X } from 'lucide-react';
import type { StockIdentifier, StockNewsItem } from '../../shared/types';
import type { FullTranslationDict } from '../i18n/extra';
import { api } from '../services/api';
import { GlassCard } from './LiquidGlass';

interface NewsPanelProps {
  stock: StockIdentifier;
  items: StockNewsItem[];
  loading: boolean;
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

export const NewsPanel: React.FC<NewsPanelProps> = ({
  stock,
  items,
  loading,
  t,
  onRefresh,
  onClose,
}) => {
  return (
    <GlassCard elevated className="flex flex-col h-full w-full rounded-[22px] p-3.5 gap-2.5 overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-0.5 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Newspaper className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          <h2 className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
            {t.news} · {stock.symbol}
          </h2>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            title={t.refreshNow}
            className="liquid-pill w-7 h-7 p-0"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin text-[var(--accent)]' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onClose}
            title={t.close}
            className="liquid-pill w-7 h-7 p-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pr-0.5 flex flex-col gap-2 min-h-0">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 gap-2.5 text-xs text-[var(--text-muted)]">
            <div className="w-6 h-6 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
            <span>{t.newsLoading}</span>
          </div>
        ) : items.length === 0 ? (
          <div className="py-12 px-4 text-center text-xs text-[var(--text-muted)]">
            {t.newsEmpty}
          </div>
        ) : (
          items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => api.openExternalUrl(item.link)}
              title={t.openArticle}
              className="group text-left rounded-[14px] p-3 glass-tile hover:bg-[var(--glass-bg-hover)] transition-colors cursor-pointer flex flex-col gap-1.5"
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
          ))
        )}
      </div>
    </GlassCard>
  );
};

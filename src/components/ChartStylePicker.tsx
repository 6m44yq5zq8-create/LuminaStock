import React from 'react';
import type { ChartStyle } from '../../shared/types';
import type { TranslationDict } from '../i18n/translations';
import { ChartStyleIcon } from './ChartStyleIcon';

export const OHLC_STYLES: ChartStyle[] = [
  'candlestick',
  'hollow-candlestick',
  'heikin-ashi',
  'bar',
  'hlc-ribbon',
];

export const TREND_STYLES: ChartStyle[] = [
  'area',
  'line',
  'curved-line',
  'baseline',
  'step-line',
  'histogram',
];

interface ChartStyleMenuBodyProps {
  chartStyle: ChartStyle;
  t: TranslationDict;
  onSelect: (style: ChartStyle) => void;
}

export const ChartStyleMenuBody: React.FC<ChartStyleMenuBodyProps> = ({
  chartStyle,
  t,
  onSelect,
}) => {
  const renderButton = (st: ChartStyle) => {
    const active = chartStyle === st;
    return (
      <button
        key={st}
        type="button"
        title={t.chartStyles[st]}
        onClick={() => onSelect(st)}
        className={`flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer text-left min-w-0 ${
          active
            ? 'liquid-pill-active text-[var(--text-primary)]'
            : 'text-[var(--text-secondary)] hover:bg-[var(--glass-subtle)] hover:text-[var(--text-primary)]'
        }`}
      >
        <ChartStyleIcon
          styleType={st}
          className={`w-4 h-4 shrink-0 ${active ? 'text-[var(--accent)]' : ''}`}
        />
        <span className="truncate">{t.chartStyles[st]}</span>
      </button>
    );
  };

  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)] px-2 pb-1.5">
        {t.chartStyleGroups.ohlc}
      </div>
      <div className="grid grid-cols-2 gap-1 mb-2.5">{OHLC_STYLES.map(renderButton)}</div>

      <div className="h-px glass-divider my-1.5" />

      <div className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)] px-2 py-1.5">
        {t.chartStyleGroups.trend}
      </div>
      <div className="grid grid-cols-2 gap-1">{TREND_STYLES.map(renderButton)}</div>
    </div>
  );
};

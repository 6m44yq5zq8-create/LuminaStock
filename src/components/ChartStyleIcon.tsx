import React from 'react';
import type { ChartStyle } from '../../shared/types';

export const ChartStyleIcon: React.FC<{ styleType: ChartStyle; className?: string }> = ({
  styleType,
  className = 'w-4 h-4',
}) => {
  switch (styleType) {
    case 'candlestick':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className}>
          <path d="M5 3v14M10 5v10M15 2v15" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <rect x="3.5" y="6" width="3" height="7" rx="0.8" fill="currentColor" />
          <rect x="8.5" y="8" width="3" height="5" rx="0.8" fill="currentColor" opacity="0.5" />
          <rect x="13.5" y="4.5" width="3" height="7.5" rx="0.8" fill="currentColor" />
        </svg>
      );
    case 'hollow-candlestick':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className}>
          <path d="M5 3v3M5 13v4M10 5v2.5M10 13.5V16M15 2v2.5M15 12v5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <rect x="3.5" y="6" width="3" height="7" rx="0.8" stroke="currentColor" strokeWidth="1.4" />
          <rect x="8.5" y="7.5" width="3" height="6" rx="0.8" fill="currentColor" />
          <rect x="13.5" y="4.5" width="3" height="7.5" rx="0.8" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case 'heikin-ashi':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className}>
          <path d="M4.5 11v6M10 7v10M15.5 3v11" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <rect x="3" y="11" width="3" height="4.5" rx="0.8" fill="currentColor" opacity="0.6" />
          <rect x="8.5" y="7.5" width="3" height="5.5" rx="0.8" fill="currentColor" opacity="0.85" />
          <rect x="14" y="4" width="3" height="6" rx="0.8" fill="currentColor" />
        </svg>
      );
    case 'bar':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className}>
          <path
            d="M5 4v12M3 7h2M5 12h2M10 6v10M8 13h2M10 8h2M15 3v12M13 10h2M15 6h2"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'hlc-ribbon':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className}>
          <path d="M2 8l5-3 6 4 5-5v8l-5 4-6-3-5 2V8z" fill="currentColor" opacity="0.22" />
          <path d="M2 8l5-3 6 4 5-5" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 2" />
          <path d="M2 15l5-2 6 3 5-4" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 2" />
          <path d="M2 11.5l5-2.5 6 3.5 5-4.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
    case 'line':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className}>
          <path
            d="M2.5 14L7 9.5L11 12L17.5 5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'curved-line':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className}>
          <path
            d="M2.5 14C5.5 14 5.5 8 9.5 9.5C13 11 14 5.5 17.5 5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'area':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className}>
          <path d="M2.5 14L7 9L11.5 11.5L17.5 5V16.5H2.5V14Z" fill="currentColor" opacity="0.26" />
          <path
            d="M2.5 14L7 9L11.5 11.5L17.5 5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'baseline':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className}>
          <line x1="2" y1="10.5" x2="18" y2="10.5" stroke="currentColor" strokeWidth="1.1" strokeDasharray="2 2" opacity="0.6" />
          <path d="M2.5 14L6 10.5L10.5 6L14 10.5L17.5 7.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'step-line':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className}>
          <path
            d="M2.5 14H6.5V10H10.5V12H14V6H17.5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'histogram':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className}>
          <rect x="2.5" y="11" width="2.6" height="5.5" rx="0.7" fill="currentColor" opacity="0.65" />
          <rect x="6.7" y="8" width="2.6" height="8.5" rx="0.7" fill="currentColor" />
          <rect x="10.9" y="10" width="2.6" height="6.5" rx="0.7" fill="currentColor" opacity="0.65" />
          <rect x="15.1" y="4.5" width="2.6" height="12" rx="0.7" fill="currentColor" />
        </svg>
      );
  }
};

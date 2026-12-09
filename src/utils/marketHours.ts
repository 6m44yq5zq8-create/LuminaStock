import type { MarketCode } from '../../shared/types';

interface ExchangeSchedule {
  timeZone: string;
  sessions: Array<[number, number]>; // minutes from midnight [start, end]
}

const MARKET_SCHEDULES: Record<MarketCode, ExchangeSchedule> = {
  US: { timeZone: 'America/New_York', sessions: [[9 * 60 + 30, 16 * 60]] },
  UK: { timeZone: 'Europe/London', sessions: [[8 * 60, 16 * 60 + 30]] },
  EU: { timeZone: 'Europe/Berlin', sessions: [[9 * 60, 17 * 60 + 30]] },
  JP: {
    timeZone: 'Asia/Tokyo',
    sessions: [
      [9 * 60, 11 * 60 + 30],
      [12 * 60 + 30, 15 * 60 + 30],
    ],
  },
  KR: { timeZone: 'Asia/Seoul', sessions: [[9 * 60, 15 * 60 + 30]] },
  TW: { timeZone: 'Asia/Taipei', sessions: [[9 * 60, 13 * 60 + 30]] },
  HK: {
    timeZone: 'Asia/Hong_Kong',
    sessions: [
      [9 * 60 + 30, 12 * 60],
      [13 * 60, 16 * 60],
    ],
  },
  SH: {
    timeZone: 'Asia/Shanghai',
    sessions: [
      [9 * 60 + 30, 11 * 60 + 30],
      [13 * 60, 15 * 60],
    ],
  },
  SZ: {
    timeZone: 'Asia/Shanghai',
    sessions: [
      [9 * 60 + 30, 11 * 60 + 30],
      [13 * 60, 15 * 60],
    ],
  },
  BJ: {
    timeZone: 'Asia/Shanghai',
    sessions: [
      [9 * 60 + 30, 11 * 60 + 30],
      [13 * 60, 15 * 60],
    ],
  },
  GLOBAL: { timeZone: 'America/New_York', sessions: [[9 * 60 + 30, 16 * 60]] },
};

export interface MarketSessionStatus {
  isOpen: boolean;
  localTime: string;
  is24x7?: boolean;
}

/**
 * Evaluates whether a given exchange is currently in regular trading hours
 * using IANA timezones (automatically DST-accurate across US/EU/UK/Asia).
 * Cryptocurrency assets trade 24/7 year-round (UTC clock).
 */
export function getMarketSessionStatus(
  market: MarketCode,
  now = new Date(),
  assetType?: string
): MarketSessionStatus {
  if (assetType === 'CRYPTO') {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'UTC',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(now);
      const hour = Number(parts.find((p) => p.type === 'hour')?.value || '0') % 24;
      const minute = Number(parts.find((p) => p.type === 'minute')?.value || '0');
      const hh = String(hour).padStart(2, '0');
      const mm = String(minute).padStart(2, '0');
      return { isOpen: true, localTime: `${hh}:${mm}`, is24x7: true };
    } catch {
      return { isOpen: true, localTime: '--:--', is24x7: true };
    }
  }

  const sched = MARKET_SCHEDULES[market] ?? MARKET_SCHEDULES.US;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: sched.timeZone,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);

    const weekday = parts.find((p) => p.type === 'weekday')?.value || 'Mon';
    const hour = Number(parts.find((p) => p.type === 'hour')?.value || '0') % 24;
    const minute = Number(parts.find((p) => p.type === 'minute')?.value || '0');
    const mins = hour * 60 + minute;

    const isWeekend = weekday === 'Sat' || weekday === 'Sun';
    const isOpen =
      !isWeekend && sched.sessions.some(([start, end]) => mins >= start && mins < end);

    const hh = String(hour).padStart(2, '0');
    const mm = String(minute).padStart(2, '0');
    return { isOpen, localTime: `${hh}:${mm}` };
  } catch {
    return { isOpen: false, localTime: '--:--' };
  }
}

import { addDays, monthKey, shiftMonth, weekStart, type IsoDay } from '../../../shared/dates';
import { instantOf, nyClock } from './time';
import { closedTrades, type Trade } from './trades';
import type { TradeLimits, UsdCents } from './types';

/** Stats periods: a week (Monday–Sunday), a month, or everything. */
export type Period = 'week' | 'month' | 'all';

export interface PeriodRange {
  period: Period;
  /** Both included; null for 'all'. */
  from: IsoDay | null;
  to: IsoDay | null;
}

/** The period that contains `today`, moved `offset` periods back (−1) or forward (+1). */
export function periodRange(period: Period, today: IsoDay, offset = 0): PeriodRange {
  if (period === 'all') return { period, from: null, to: null };
  if (period === 'week') {
    const from = addDays(weekStart(today), offset * 7);
    return { period, from, to: addDays(from, 6) };
  }
  const key = shiftMonth(monthKey(today), offset);
  const next = shiftMonth(key, 1);
  return { period, from: `${key}-01`, to: addDays(`${next}-01`, -1) };
}

export const inRange = (day: IsoDay | null, r: PeriodRange): boolean => day !== null && (r.from === null || day >= r.from) && (r.to === null || day <= r.to);

/** Trades of the period: closed ones by exit day, open ones by entry day. */
export function tradesIn(trades: Trade[], r: PeriodRange): Trade[] {
  return trades.filter((t) => inRange(t.exitDay ?? t.entryDay, r));
}

export interface Drawdown {
  /** Largest drop of the cumulative result from a previous high (≥ 0). */
  cents: UsdCents;
  /** Exit day of the trade at the high before the drop (null: from the start) and at the low. */
  fromDay: IsoDay | null;
  toDay: IsoDay | null;
}

/** Max drawdown of the closed trades, in the order they closed, starting from 0. */
export function maxDrawdown(trades: Trade[]): Drawdown {
  const closed = closedTrades(trades).slice().sort((a, b) => instantOf(a.closedAt ?? '') - instantOf(b.closedAt ?? '') || a.id.localeCompare(b.id));
  let total = 0;
  let peak = 0;
  let peakDay: IsoDay | null = null;
  const worst: Drawdown = { cents: 0, fromDay: null, toDay: null };
  for (const t of closed) {
    total += t.pnlCents ?? 0;
    if (total > peak) {
      peak = total;
      peakDay = t.exitDay;
    } else if (peak - total > worst.cents) {
      worst.cents = peak - total;
      worst.fromDay = peakDay;
      worst.toDay = t.exitDay;
    }
  }
  return worst;
}

export interface Discipline {
  /** Trades opened in the period (open ones included). */
  trades: number;
  withStop: number;
  /** Closed trades that lost more than the per-trade limit. */
  overTradeLoss: Trade[];
  /** New York days whose closed result is below −daily limit. */
  daysOverLoss: { day: IsoDay; pnlCents: UsdCents }[];
  /** New York days with more entries than allowed. */
  daysOverTrades: { day: IsoDay; count: number }[];
  /** Entries before `noEntriesBefore` or after `noEntriesAfter` (New York time). */
  outsideWindow: Trade[];
}

/** How the trades kept to the limits (the skill's rules, editable in the app). */
export function discipline(trades: Trade[], limits: Pick<TradeLimits, 'maxLossPerTradeCents' | 'maxDailyLossCents' | 'maxTradesPerDay' | 'noEntriesBefore' | 'noEntriesAfter'>): Discipline {
  const lossByDay = new Map<IsoDay, number>();
  for (const t of closedTrades(trades)) lossByDay.set(t.exitDay as IsoDay, (lossByDay.get(t.exitDay as IsoDay) ?? 0) + (t.pnlCents ?? 0));
  const entriesByDay = new Map<IsoDay, number>();
  for (const t of trades) entriesByDay.set(t.entryDay, (entriesByDay.get(t.entryDay) ?? 0) + 1);
  const byDay = <T extends { day: IsoDay }>(xs: T[]) => xs.sort((a, b) => b.day.localeCompare(a.day));
  return {
    trades: trades.length,
    withStop: trades.filter((t) => t.hasStop).length,
    overTradeLoss: closedTrades(trades).filter((t) => (t.pnlCents ?? 0) < -limits.maxLossPerTradeCents),
    daysOverLoss: byDay([...lossByDay].filter(([, p]) => p < -limits.maxDailyLossCents).map(([day, pnlCents]) => ({ day, pnlCents }))),
    daysOverTrades: byDay([...entriesByDay].filter(([, n]) => n > limits.maxTradesPerDay).map(([day, count]) => ({ day, count }))),
    outsideWindow: trades.filter((t) => {
      const clock = nyClock(t.openedAt);
      return clock < limits.noEntriesBefore || clock > limits.noEntriesAfter;
    }),
  };
}

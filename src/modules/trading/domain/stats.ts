import type { IsoDay } from '../../../shared/dates';
import { closedTrades, type Trade } from './trades';
import type { UsdCents } from './types';

export interface TradeSummary {
  count: number;
  wins: number;
  losses: number;
  /** Wins over trades that were not break-even; null with no trades. */
  winRate: number | null;
  pnlCents: UsdCents;
  avgWinCents: UsdCents | null;
  avgLossCents: UsdCents | null;
  /** Gross profit / gross loss; null when there is no loss. */
  profitFactor: number | null;
  /** Average P&L per trade. */
  expectancyCents: UsdCents | null;
  /** Average R over trades with a plan. */
  avgR: number | null;
  withR: number;
  bestCents: UsdCents | null;
  worstCents: UsdCents | null;
}

const avg = (xs: number[]): number | null => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

/** Summary of the closed trades; open trades are ignored. */
export function summarize(all: Trade[]): TradeSummary {
  const trades = closedTrades(all);
  const pnls = trades.map((t) => t.pnlCents ?? 0);
  const wins = pnls.filter((p) => p > 0);
  const losses = pnls.filter((p) => p < 0);
  const gross = wins.reduce((s, p) => s + p, 0);
  const grossLoss = -losses.reduce((s, p) => s + p, 0);
  const rs = trades.map((t) => t.r).filter((r): r is number => r !== null);
  const decided = wins.length + losses.length;
  const round = (n: number | null) => (n === null ? null : Math.round(n));
  return {
    count: trades.length,
    wins: wins.length,
    losses: losses.length,
    winRate: decided ? wins.length / decided : null,
    pnlCents: gross - grossLoss,
    avgWinCents: round(avg(wins)),
    avgLossCents: round(avg(losses)),
    profitFactor: grossLoss > 0 ? gross / grossLoss : null,
    expectancyCents: round(avg(pnls)),
    avgR: avg(rs),
    withR: rs.length,
    bestCents: pnls.length ? Math.max(...pnls) : null,
    worstCents: pnls.length ? Math.min(...pnls) : null,
  };
}

export interface SetupRow {
  setup: string;
  summary: TradeSummary;
}

/** One row per setup (the note's, else the plan's; none goes under ""), most trades first. */
export function bySetup(all: Trade[]): SetupRow[] {
  const groups = new Map<string, Trade[]>();
  for (const t of closedTrades(all)) {
    const key = t.setup.trim().toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }
  return [...groups.entries()]
    .map(([setup, trades]) => ({ setup, summary: summarize(trades) }))
    .sort((a, b) => b.summary.count - a.summary.count || a.setup.localeCompare(b.setup));
}

/** Cumulative realised P&L at the end of each day with closed trades, oldest first. */
export function equityCurve(all: Trade[]): { day: IsoDay; pnlCents: UsdCents; totalCents: UsdCents }[] {
  const perDay = new Map<IsoDay, number>();
  for (const t of closedTrades(all)) perDay.set(t.exitDay as IsoDay, (perDay.get(t.exitDay as IsoDay) ?? 0) + (t.pnlCents ?? 0));
  let total = 0;
  return [...perDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, pnlCents]) => {
      total += pnlCents;
      return { day, pnlCents, totalCents: total };
    });
}

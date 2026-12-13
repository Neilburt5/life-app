import type { IsoDay } from '../../../shared/dates';

/** Paper and real are two separate accounts; nothing ever adds them up. */
export type TradeAccount = 'paper' | 'real';
export const ACCOUNTS: readonly TradeAccount[] = ['paper', 'real'];

export type Side = 'buy' | 'sell';

/** USD cents (integer). */
export type UsdCents = number;

/** One execution, imported from day-trader-skill's trader/state/broker.json ("filled" records). */
export interface Fill {
  /** Built from the record itself, so importing the same file twice adds nothing. */
  id: string;
  account: TradeAccount;
  /** Trading day in New York, as the skill wrote it. */
  day: IsoDay;
  /** New York wall clock with offset, e.g. "2026-10-19T10:15:00-04:00". */
  at: string;
  symbol: string;
  side: Side;
  /** Shares; may be fractional. */
  qty: number;
  priceCents: UsdCents;
  importedAt: string;
}

/** What the Time Machine gave the plan before entering (trader/timemachine.json). */
export interface PlanOdds {
  replays: number;
  pTarget: number;
  pStop: number;
  pGreen: number;
  avgR: number;
}

/** A trade plan from trader-exit (trader/plan.json) or the Time Machine; gives each trade its R and setup. */
export interface TradePlan {
  /** `${day}|${symbol}|${side}|${entryTime}` */
  id: string;
  day: IsoDay;
  symbol: string;
  side: Side;
  /** e.g. "orb", "flag", "bounce". */
  setup: string;
  entryTime: string;
  entryCents: UsdCents;
  stopCents: UsdCents;
  targetCents: UsdCents;
  riskPerShareCents: UsdCents;
  targetR: number;
  odds: PlanOdds | null;
  importedAt: string;
}

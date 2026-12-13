import type { IsoDay } from '../../../shared/dates';

/** Paper and real are two separate accounts; nothing ever adds them up. */
export type TradeAccount = 'paper' | 'real';
export const ACCOUNTS: readonly TradeAccount[] = ['paper', 'real'];

export type Side = 'buy' | 'sell';

/** USD cents (integer). */
export type UsdCents = number;

/** Where a fill comes from: the skill's broker.json, or typed by hand (a manual trade). */
export type FillSource = 'skill' | 'manual';

/** One execution, imported from day-trader-skill's trader/state/broker.json ("filled" records), or of a manual trade. */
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
  /** Added in v10; fills imported before read as 'skill'. */
  source: FillSource;
  /** EUR per USD typed at import (v10); null when unknown. A trade's own rate (TradeNote) wins. */
  eurPerUsd: number | null;
  importedAt: string;
}

/**
 * A decision from broker.json (v10): the owner's yes ('approved', with the planned max loss and stop),
 * a no ('declined'), and what happened after the broker's card ('placed', 'denied', 'failed').
 * 'declined', 'denied' and 'failed' are shown as events; 'approved' gives trades their R.
 */
export type DecisionStatus = 'approved' | 'declined' | 'placed' | 'denied' | 'failed';
export const DECISION_STATUSES: readonly DecisionStatus[] = ['approved', 'declined', 'placed', 'denied', 'failed'];
export const EVENT_STATUSES: readonly DecisionStatus[] = ['declined', 'denied', 'failed'];

export interface TradeDecision {
  /** Built from the record, like fill ids, so a second import adds nothing. */
  id: string;
  account: TradeAccount;
  /** Trading day in New York. */
  day: IsoDay;
  /** New York wall clock with offset. */
  at: string;
  status: DecisionStatus;
  symbol: string;
  side: Side | null;
  qty: number | null;
  /** Dollars lost if the stop fills at the stop (approved records). */
  maxLossCents: UsdCents | null;
  stopCents: UsdCents | null;
  /** The skill's plain-English line, e.g. "BUY 8 TSLA…". */
  text: string;
  importedAt: string;
}

/** What the owner adds to one trade (v10). Keyed by the trade id (its opening fill). */
export interface TradeNote {
  tradeId: string;
  note: string;
  /** e.g. "orb"; '' = none (the plan's setup, if any, is used). */
  setup: string;
  /** EUR per USD for this trade; null = the rate of its fills. */
  eurPerUsd: number | null;
  /** Planned max loss, typed for manual trades; null = from the skill's approval or plan. */
  maxLossCents: UsdCents | null;
  updatedAt: string;
}

/** The last trader/portfolio.json of an account (v10): cash and shares at cost. One row per account. */
export interface TradePortfolio {
  account: TradeAccount;
  cashCents: UsdCents;
  positions: { symbol: string; shares: number; costCents: UsdCents }[];
  /** EUR per USD typed at import. */
  eurPerUsd: number;
  importedAt: string;
}

/**
 * Discipline limits (v10), one row with id 'limits'. Defaults are the owner's skill config (T64):
 * 5 $ per trade, 15 $ per day, 3 trades per day; no entries before 09:45 or after 15:30 New York time.
 */
export interface TradeLimits {
  id: 'limits';
  maxLossPerTradeCents: UsdCents;
  maxDailyLossCents: UsdCents;
  maxTradesPerDay: number;
  /** 'HH:MM', New York time. */
  noEntriesBefore: string;
  noEntriesAfter: string;
  updatedAt: string;
}

export const DEFAULT_LIMITS: Omit<TradeLimits, 'updatedAt'> = {
  id: 'limits',
  maxLossPerTradeCents: 500,
  maxDailyLossCents: 1500,
  maxTradesPerDay: 3,
  noEntriesBefore: '09:45',
  noEntriesAfter: '15:30',
};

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

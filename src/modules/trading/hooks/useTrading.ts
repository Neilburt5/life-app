import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db } from '../../../data/db';
import { buildTrades, type TradeBook } from '../domain/trades';
import { DEFAULT_LIMITS, type Fill, type TradeAccount, type TradeDecision, type TradeLimits, type TradeNote, type TradePlan } from '../domain/types';

export function useFills(account: TradeAccount | undefined): Fill[] | undefined {
  return useLiveQuery(async () => (account ? db.tradeFills.where('account').equals(account).toArray() : undefined), [account]);
}

export function usePlans(): TradePlan[] | undefined {
  return useLiveQuery(() => db.tradePlans.toArray(), []);
}

export function useDecisions(account: TradeAccount | undefined): TradeDecision[] | undefined {
  return useLiveQuery(async () => (account ? db.tradeDecisions.where('account').equals(account).toArray() : undefined), [account]);
}

export function useTradeNotes(): TradeNote[] | undefined {
  return useLiveQuery(() => db.tradeNotes.toArray(), []);
}

/** The discipline limits; the defaults (the owner's skill config) until edited. */
export function useTradeLimits(): TradeLimits | undefined {
  return useLiveQuery(async () => (await db.tradeSettings.get('limits')) ?? { ...DEFAULT_LIMITS, updatedAt: '' }, []);
}

/** Trades of one account, rebuilt from its fills, the plans, its approvals and the owner's notes. */
export function useTradeBook(account: TradeAccount | undefined): TradeBook | undefined {
  const fills = useFills(account);
  const plans = usePlans();
  const decisions = useDecisions(account);
  const notes = useTradeNotes();
  return useMemo(
    () => (fills && plans && decisions && notes ? buildTrades(fills, plans, { decisions, notes }) : undefined),
    [fills, plans, decisions, notes],
  );
}

/** How many fills each account has (for the empty states and the account switch). */
export function useFillCounts(): Record<TradeAccount, number> | undefined {
  return useLiveQuery(async () => ({
    paper: await db.tradeFills.where('account').equals('paper').count(),
    real: await db.tradeFills.where('account').equals('real').count(),
  }), []);
}

import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db } from '../../../data/db';
import { buildTrades, type TradeBook } from '../domain/trades';
import type { Fill, TradeAccount, TradePlan } from '../domain/types';

export function useFills(account: TradeAccount | undefined): Fill[] | undefined {
  return useLiveQuery(async () => (account ? db.tradeFills.where('account').equals(account).toArray() : undefined), [account]);
}

export function usePlans(): TradePlan[] | undefined {
  return useLiveQuery(() => db.tradePlans.toArray(), []);
}

/** Trades of one account, rebuilt from its fills and the plans. */
export function useTradeBook(account: TradeAccount | undefined): TradeBook | undefined {
  const fills = useFills(account);
  const plans = usePlans();
  return useMemo(() => (fills && plans ? buildTrades(fills, plans) : undefined), [fills, plans]);
}

/** How many fills each account has (for the empty states and the account switch). */
export function useFillCounts(): Record<TradeAccount, number> | undefined {
  return useLiveQuery(async () => ({
    paper: await db.tradeFills.where('account').equals('paper').count(),
    real: await db.tradeFills.where('account').equals('real').count(),
  }), []);
}

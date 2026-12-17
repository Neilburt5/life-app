import type { IsoDay } from '../../../shared/dates';
import type { Cents, Transaction } from './types';

export interface PeriodTotals {
  income: Cents;
  expense: Cents;
  /** income − expense. */
  net: Cents;
  count: number;
}

/** Income and spending of [from, to]; transfers between own accounts are neither (as summarizeMonth). */
export function periodTotals(transactions: Transaction[], from: IsoDay, to: IsoDay): PeriodTotals {
  let income = 0, expense = 0, count = 0;
  for (const t of transactions) {
    if (t.date < from || t.date > to) continue;
    count += 1;
    if (t.type === 'income') income += t.amount;
    else if (t.type === 'expense') expense += t.amount;
  }
  return { income, expense, net: income - expense, count };
}

import type { LifeDatabase } from '../../../data/db';
import { addDays, weekStart, type IsoDay } from '../../../shared/dates';
import { loadSourceFacts } from '../../habits/data/sourceFacts';
import { groupLogs } from '../../habits/domain/schedule';
import { effectiveValues } from '../../habits/domain/sources';
import type { DayValues } from '../../habits/domain/types';
import { GOAL_ID } from '../../nutrition/domain/types';
import type { SummaryInput } from '../domain/summary';

const EMPTY: DayValues = new Map();

/**
 * What the Hoy summary needs, read for a live query (it re-runs when any of these tables change:
 * a habit ticked, a meal, a review, a movement). Habit logs from Monday on, enough for "X per week".
 */
export async function loadSummaryInput(db: LifeDatabase, today: IsoDay, now: Date): Promise<SummaryInput> {
  const [habits, logs, routines, meals, goal, decks, cards, todayLogs, accounts] = await Promise.all([
    db.habits.toArray(),
    db.habitLogs.where('day').between(weekStart(today), addDays(today, 1)).toArray(),
    db.routines.toArray(),
    db.meals.where('day').equals(today).toArray(),
    db.nutritionSettings.get(GOAL_ID),
    db.zhDecks.toArray(),
    db.zhCards.toArray(),
    db.zhReviews.where('day').equals(today).toArray(),
    db.financeAccounts.count(),
  ]);
  const facts = await loadSourceFacts(db, habits, today);
  // As Hoy: no Finanzas card before the first account.
  const transactions = accounts > 0 ? await db.financeTransactions.where('date').startsWith(today.slice(0, 7)).toArray() : null;
  const logged = groupLogs(logs);
  const values = new Map(habits.map((h) => [h.id, effectiveValues(h, logged.get(h.id) ?? EMPTY, facts, today)]));
  return {
    now, today, habits, valuesOf: (id) => values.get(id) ?? EMPTY, routines, meals, goal: goal ?? null,
    decks, cards, todayLogs, transactions,
  };
}

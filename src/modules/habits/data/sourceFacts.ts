import type { LifeDatabase } from '../../../data/db';
import type { IsoDay } from '../../../shared/dates';
import { buildQueue, queueCounts } from '../../chinese/domain/queue';
import { buildSourceFacts, NO_FACTS, type SourceFacts } from '../domain/sources';
import type { Habit } from '../domain/types';

/**
 * Reads, for a live query, only what the habits' sources need (nothing when no habit has one),
 * so Dexie re-runs the query only when those tables change.
 */
export async function loadSourceFacts(db: LifeDatabase, habits: Habit[], today: IsoDay): Promise<SourceFacts> {
  const types = new Set(habits.filter((h) => !h.archived && h.source).map((h) => h.source!.type));
  if (types.size === 0) return NO_FACTS;
  const chinese = types.has('chinese');
  const [workouts, reviewDays, chineseLeftToday, transactionDays, meals, healthDays, guitarDays] = await Promise.all([
    types.has('training') ? db.workouts.where('status').equals('done').toArray() : undefined,
    chinese ? (db.zhReviews.orderBy('day').uniqueKeys() as Promise<IsoDay[]>) : undefined,
    chinese ? chineseLeft(db, today) : undefined,
    types.has('finance') ? (db.financeTransactions.orderBy('date').uniqueKeys() as Promise<IsoDay[]>) : undefined,
    types.has('meals') ? db.meals.toArray() : undefined,
    types.has('steps') ? db.healthDays.toArray() : undefined,
    types.has('guitar') ? (db.guitarSessions.orderBy('day').uniqueKeys() as Promise<IsoDay[]>) : undefined,
  ]);
  return buildSourceFacts({ workouts, reviewDays, chineseLeftToday, transactionDays, meals, healthDays, guitarDays });
}

/** Chinese cards left today; null without cards. */
export async function chineseLeft(db: LifeDatabase, today: IsoDay): Promise<number | null> {
  const [decks, cards, logs] = await Promise.all([db.zhDecks.toArray(), db.zhCards.toArray(), db.zhReviews.where('day').equals(today).toArray()]);
  if (cards.length === 0) return null;
  return queueCounts(buildQueue(cards, decks, logs, new Date())).total;
}

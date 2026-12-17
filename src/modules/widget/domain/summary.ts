/**
 * The Hoy summary for the iPhone widget (phase 14), built from what Hoy already computes.
 * Pure: rows and `now` in, summary out. Never carries single movements, notes, merchants,
 * accounts or meal texts: only the totals of TodaySummary.
 */
import type { SummaryHabit, TodaySummary } from '../../../../sync-worker/src/protocol';
import { monthKey, type IsoDay } from '../../../shared/dates';
import { buildQueue, queueCounts } from '../../chinese/domain/queue';
import type { Card, Deck, ReviewLog } from '../../chinese/domain/types';
import { summarizeMonth } from '../../finance/domain/monthly';
import type { Transaction } from '../../finance/domain/types';
import { expectedTime, isDone, isDueOn, sortByTime } from '../../habits/domain/schedule';
import type { DayValues, Habit } from '../../habits/domain/types';
import { dayTotals } from '../../nutrition/domain/totals';
import type { NutritionGoal } from '../../nutrition/domain/types';
import type { Meal, Routine } from '../../training/domain/types';
import { routinesForDay } from '../../training/domain/workout';

export interface SummaryInput {
  now: Date;
  today: IsoDay;
  habits: Habit[];
  /** habitId -> day -> value, with the days the habit's source marks (as Hoy). */
  valuesOf: (habitId: string) => DayValues;
  routines: Routine[];
  /** Today's meals. */
  meals: Pick<Meal, 'kcal' | 'proteinG'>[];
  goal: NutritionGoal | null;
  /** Chino; today's review logs are enough for the daily limits. */
  decks: Deck[];
  cards: Card[];
  todayLogs: ReviewLog[];
  /** null when Finanzas has no account yet (Hoy hides its card then). */
  transactions: Transaction[] | null;
}

export const REST_DAY_TITLE = 'Descanso';

/** Cents to euros with 2 decimals, as a number. */
const euros = (cents: number) => Math.round(cents) / 100;

export function buildSummary(input: SummaryInput): TodaySummary {
  const { today } = input;

  // Hábitos: the ones due today, in Hoy's order.
  const due = sortByTime(input.habits.filter((h) => !h.archived && isDueOn(h, input.valuesOf(h.id), today)));
  const habits: SummaryHabit[] = due.map((h) => ({ name: h.name, done: isDone(h, input.valuesOf(h.id).get(today)), time: expectedTime(h) }));

  // Entreno: today's planned routines; rest day when others are scheduled but none today.
  const planned = routinesForDay(input.routines, today);
  const scheduled = input.routines.some((r) => r.days.length > 0);
  const workout = planned.length > 0
    ? { title: planned.map((r) => r.name).join(' · '), isRestDay: false }
    : scheduled ? { title: REST_DAY_TITLE, isRestDay: true } : null;

  const totals = dayTotals(input.meals);

  const counts = input.cards.length > 0 ? queueCounts(buildQueue(input.cards, input.decks, input.todayLogs, input.now)) : null;

  const month = monthKey(today);
  const summary = input.transactions ? summarizeMonth(input.transactions, month) : null;

  return {
    at: input.now.toISOString(),
    date: today,
    habits,
    habitsDone: habits.filter((h) => h.done).length,
    habitsTotal: habits.length,
    workout,
    meals: { kcal: totals.kcal, kcalGoal: input.goal?.kcal ?? null, protein: totals.proteinG, proteinGoal: input.goal?.proteinG ?? null, count: totals.meals },
    chinese: counts ? { dueCards: counts.learning + counts.review, newCards: counts.fresh } : null,
    finance: summary
      ? { month, spent: euros(summary.expense), income: summary.income > 0 ? euros(summary.income) : null, budget: null, currency: 'EUR' }
      : null,
  };
}

/** Bytes of the JSON as it is sent. */
export const summaryBytes = (s: TodaySummary): number => new TextEncoder().encode(JSON.stringify(s)).length;

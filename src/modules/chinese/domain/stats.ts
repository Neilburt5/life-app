import { addDays, type IsoDay } from '../../../shared/dates';
import { dueDay } from './queue';
import { MATURE_DAYS } from './constants';
import type { Card, Deck, ReviewLog } from './types';

/** Cards of the directions each deck studies (disabled directions are left out of every count). */
export function activeCards(cards: Card[], decks: Deck[]): Card[] {
  const enabled = new Map(decks.map((d) => [d.id, new Set(d.directions)]));
  return cards.filter((c) => enabled.get(c.deckId)?.has(c.direction) ?? false);
}

export interface TodayStats {
  reviews: number;
  /** Answers other than "Otra vez", 0–100; null with no reviews. */
  correctPct: number | null;
  /** New cards seen for the first time today. */
  newSeen: number;
}

export function todayStats(logs: ReviewLog[], today: IsoDay): TodayStats {
  const day = logs.filter((l) => l.day === today);
  const correct = day.filter((l) => l.grade > 1).length;
  return {
    reviews: day.length,
    correctPct: day.length ? Math.round((correct / day.length) * 100) : null,
    newSeen: day.filter((l) => l.stateBefore === 'new').length,
  };
}

/** Consecutive days with at least one review, ending today (or yesterday while today is still open). */
export function streak(logs: Pick<ReviewLog, 'day'>[], today: IsoDay): number {
  const days = new Set(logs.map((l) => l.day));
  let day = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

export interface StateCounts {
  fresh: number;
  /** Learning, relearning and young review cards (interval under 21 days). */
  learning: number;
  mature: number;
}

export function stateCounts(cards: Card[]): StateCounts {
  const counts: StateCounts = { fresh: 0, learning: 0, mature: 0 };
  for (const c of cards) {
    if (c.state === 'new') counts.fresh++;
    else if (c.state === 'review' && c.scheduledDays >= MATURE_DAYS) counts.mature++;
    else counts.learning++;
  }
  return counts;
}

/** Cards already started that come due on each of the next `days` days; today includes overdue ones. */
export function forecast(cards: Card[], today: IsoDay, days = 7): { day: IsoDay; count: number }[] {
  const out = Array.from({ length: days }, (_, i) => ({ day: addDays(today, i), count: 0 }));
  for (const c of cards) {
    if (c.state === 'new') continue;
    const d = dueDay(c);
    const i = d <= today ? 0 : out.findIndex((o) => o.day === d);
    if (i >= 0) out[i].count++;
  }
  return out;
}

/** Number of reviews on each day from `from` to `to`, both included. */
export function reviewsByDay(logs: ReviewLog[], from: IsoDay, to: IsoDay): { day: IsoDay; count: number }[] {
  const counts = new Map<IsoDay, number>();
  for (const l of logs) if (l.day >= from && l.day <= to) counts.set(l.day, (counts.get(l.day) ?? 0) + 1);
  const out: { day: IsoDay; count: number }[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push({ day: d, count: counts.get(d) ?? 0 });
  return out;
}

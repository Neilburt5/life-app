import type { IsoDay } from '../../../shared/dates';
import { completionCounts } from './stats';
import type { DayValues, Habit } from './types';

export interface HabitsWeek {
  /** Share of what was planned that got done, 0–1; null when nothing was planned. */
  rate: number | null;
  done: number;
  expected: number;
}

/**
 * Tu semana: every active habit's planned days in [from, to] added up, with the values the
 * sources mark ("X per week" pro rata, as completionRate). Today counts only once done.
 */
export function habitsWeek(habits: Habit[], valuesOf: (id: string) => DayValues, from: IsoDay, to: IsoDay, today: IsoDay): HabitsWeek {
  let done = 0;
  let expected = 0;
  for (const h of habits) {
    if (h.archived) continue;
    const c = completionCounts(h, valuesOf(h.id), from, to, today);
    done += c.done;
    expected += c.expected;
  }
  return { rate: expected > 0 ? done / expected : null, done, expected };
}

import { addDays, type IsoDay } from '../../../shared/dates';
import { isDone, isScheduledDay, weekStart } from './schedule';
import type { DayValues, Habit } from './types';

/**
 * Streaks are always in days.
 * - Daily / weekday habits: consecutive planned days done. Days off do not break it;
 *   today, while still pending, does not break it either.
 * - "X per week": days done, in a row of weeks that met the quota. Only a finished week
 *   below the quota breaks it; the current week and the (partial) first week never do.
 */
export interface Streaks {
  current: number;
  best: number;
}

type HabitShape = Pick<Habit, 'frequency' | 'target' | 'startDate'>;

const doneOn = (habit: HabitShape, values: DayValues, day: IsoDay) => isDone(habit, values.get(day) ?? 0);

export function streaks(habit: HabitShape, values: DayValues, today: IsoDay): Streaks {
  if (today < habit.startDate) return { current: 0, best: 0 };
  return habit.frequency.type === 'perWeek' ? weeklyStreaks(habit, values, today, habit.frequency.times) : dailyStreaks(habit, values, today);
}

function dailyStreaks(habit: HabitShape, values: DayValues, today: IsoDay): Streaks {
  let best = 0;
  let run = 0;
  for (let d = habit.startDate; d <= today; d = addDays(d, 1)) {
    if (!isScheduledDay(habit, d)) continue;
    if (doneOn(habit, values, d)) best = Math.max(best, ++run);
    else if (d !== today) run = 0;
  }
  // The run that reaches today (or yesterday, if today is pending) is the current streak.
  return { current: run, best };
}

function weeklyStreaks(habit: HabitShape, values: DayValues, today: IsoDay, times: number): Streaks {
  const firstWeek = weekStart(habit.startDate);
  const thisWeek = weekStart(today);
  let best = 0;
  let run = 0;
  for (let w = firstWeek; w <= thisWeek; w = addDays(w, 7)) {
    let done = 0;
    for (let i = 0; i < 7; i++) {
      const d = addDays(w, i);
      if (d >= habit.startDate && d <= today && doneOn(habit, values, d)) done += 1;
    }
    const failed = w !== firstWeek && w !== thisWeek && done < times;
    run = failed ? 0 : run + done;
    best = Math.max(best, run);
  }
  return { current: run, best };
}

/**
 * Share of the last 30 days (today included, never before startDate) that went as planned.
 * Today counts only once done, so a pending day never lowers it. null when there is nothing to measure.
 */
export function completionRate(habit: HabitShape, values: DayValues, today: IsoDay, days = 30): number | null {
  const windowStart = addDays(today, 1 - days);
  const from = habit.startDate > windowStart ? habit.startDate : windowStart;
  let planned = 0;
  let done = 0;
  let span = 0;
  for (let d = from; d <= today; d = addDays(d, 1)) {
    const isDoneDay = doneOn(habit, values, d);
    if (d === today && !isDoneDay) continue;
    span += 1;
    if (habit.frequency.type === 'perWeek') {
      if (isDoneDay) done += 1;
    } else if (isScheduledDay(habit, d)) {
      planned += 1;
      if (isDoneDay) done += 1;
    }
  }
  if (habit.frequency.type === 'perWeek') {
    const expected = (habit.frequency.times * span) / 7;
    return expected > 0 ? Math.min(1, done / expected) : null;
  }
  return planned > 0 ? done / planned : null;
}

/** How a calendar day looks. */
export type DayStatus = 'future' | 'before' | 'done' | 'extra' | 'partial' | 'missed' | 'pending' | 'off';

export function dayStatus(habit: HabitShape, values: DayValues, day: IsoDay, today: IsoDay): DayStatus {
  if (day > today) return 'future';
  if (day < habit.startDate) return 'before';
  const value = values.get(day) ?? 0;
  const scheduled = isScheduledDay(habit, day);
  const weekly = habit.frequency.type === 'perWeek';
  if (isDone(habit, value)) return scheduled || weekly ? 'done' : 'extra';
  if (value > 0) return 'partial';
  if (!scheduled || weekly) return 'off';
  return day === today ? 'pending' : 'missed';
}

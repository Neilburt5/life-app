import { addDays, type IsoDay } from '../../../shared/dates';
import { isDone, isOver, isScheduledDay, weekStart } from './schedule';
import type { DayValues, Habit } from './types';

/**
 * Streaks are always in days.
 * - Daily / weekday habits: consecutive planned days done. Days off do not break it;
 *   today, while still pending, does not break it either.
 * - "X per week": days done, in a row of weeks that met the quota. Only a finished week
 *   below the quota breaks it; the current week and the (partial) first week never do.
 * - 'limit': only a day logged over the limit breaks it (today too); a day with nothing logged
 *   neither adds nor breaks (owner's choice, T67).
 */
export interface Streaks {
  current: number;
  best: number;
}

type HabitShape = Pick<Habit, 'kind' | 'frequency' | 'target' | 'startDate'>;

const doneOn = (habit: HabitShape, values: DayValues, day: IsoDay) => isDone(habit, values.get(day));
/** Whether a planned day that is not done breaks the streak. */
const breaks = (habit: HabitShape, values: DayValues, day: IsoDay, today: IsoDay) =>
  habit.kind === 'limit' ? isOver(habit, values.get(day)) : day !== today;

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
    else if (breaks(habit, values, d, today)) run = 0;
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
 * Today counts only once done (or, for limits, once over), so a pending day never lowers it.
 * A limit day with nothing logged counts as not done. null when there is nothing to measure.
 */
export function completionRate(habit: HabitShape, values: DayValues, today: IsoDay, days = 30): number | null {
  const { done, expected } = completionCounts(habit, values, addDays(today, 1 - days), today, today);
  return expected > 0 ? Math.min(1, done / expected) : null;
}

/**
 * The pieces of completionRate over [from, to] (never before startDate nor after today), so several
 * habits can be added up (Tu semana). `expected` is planned days, or for "X per week" the quota
 * pro rata; `done` never exceeds it for those.
 */
export function completionCounts(habit: HabitShape, values: DayValues, from: IsoDay, to: IsoDay, today: IsoDay): { done: number; expected: number } {
  const start = habit.startDate > from ? habit.startDate : from;
  const end = to < today ? to : today;
  let planned = 0;
  let done = 0;
  let span = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const isDoneDay = doneOn(habit, values, d);
    if (d === today && !isDoneDay && !isOver(habit, values.get(d))) continue;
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
    return { done: Math.min(done, expected), expected };
  }
  return { done, expected: planned };
}

/** How a calendar day looks. 'over' and 'unlogged' are for limits: ✕, and grey "sin apuntar". */
export type DayStatus = 'future' | 'before' | 'done' | 'extra' | 'partial' | 'missed' | 'pending' | 'off' | 'over' | 'unlogged';

export function dayStatus(habit: HabitShape, values: DayValues, day: IsoDay, today: IsoDay): DayStatus {
  if (day > today) return 'future';
  if (day < habit.startDate) return 'before';
  const scheduled = isScheduledDay(habit, day);
  const weekly = habit.frequency.type === 'perWeek';
  if (habit.kind === 'limit') {
    const logged = values.get(day);
    if (logged === undefined) return !scheduled ? 'off' : day === today ? 'pending' : 'unlogged';
    if (isOver(habit, logged)) return 'over';
    return scheduled || weekly ? 'done' : 'extra';
  }
  const value = values.get(day) ?? 0;
  if (isDone(habit, value)) return scheduled || weekly ? 'done' : 'extra';
  if (value > 0) return 'partial';
  if (!scheduled || weekly) return 'off';
  return day === today ? 'pending' : 'missed';
}

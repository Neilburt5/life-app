import { addDays, weekdayOf, weekStart, type IsoDay } from '../../../shared/dates';
import type { ClockTime, DayValues, Habit, HabitLog } from './types';

export { weekdayOf, weekStart };

/**
 * `value` is the day's value, undefined when nothing was logged.
 * 'limit': done when logged and at most the target (0 counts). Others: value ≥ target.
 */
export function isDone(habit: Pick<Habit, 'kind' | 'target'>, value: number | undefined): boolean {
  if (habit.kind === 'limit') return value !== undefined && value <= habit.target;
  return (value ?? 0) >= habit.target;
}

/** 'limit' only: logged above the maximum (failed ✕). */
export function isOver(habit: Pick<Habit, 'kind' | 'target'>, value: number | undefined): boolean {
  return habit.kind === 'limit' && value !== undefined && value > habit.target;
}

/** Whether `day` is one of the habit's planned days (any day for "X per week"). */
export function isScheduledDay(habit: Pick<Habit, 'frequency'>, day: IsoDay): boolean {
  const f = habit.frequency;
  if (f.type === 'weekdays') return f.days.includes(weekdayOf(day));
  return true;
}

/** Days in the week of `day` (Monday..`upTo`, inclusive) on which the habit was done. */
export function doneInWeek(habit: Pick<Habit, 'kind' | 'target'>, values: DayValues, day: IsoDay, upTo: IsoDay = addDays(weekStart(day), 6)): number {
  let n = 0;
  for (let d = weekStart(day); d <= upTo; d = addDays(d, 1)) {
    if (isDone(habit, values.get(d))) n += 1;
  }
  return n;
}

/**
 * Whether the habit belongs on the list for `day`:
 * daily and weekday habits on their days; "X per week" while the week's quota is not met yet,
 * or if it was done that very day (so it stays visible as done).
 */
export function isDueOn(habit: Habit, values: DayValues, day: IsoDay): boolean {
  if (habit.archived || day < habit.startDate) return false;
  const f = habit.frequency;
  if (f.type !== 'perWeek') return isScheduledDay(habit, day);
  if (isDone(habit, values.get(day))) return true;
  return doneInWeek(habit, values, day, addDays(day, -1)) < f.times;
}

function minutes(time: ClockTime): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function isClockTime(value: unknown): value is ClockTime {
  if (typeof value !== 'string' || !/^\d{2}:\d{2}$/.test(value)) return false;
  const [h, m] = value.split(':').map(Number);
  return h < 24 && m < 60;
}

/** The habit's time: its own, else its earliest reminder, else null ("any time"). */
export function expectedTime(habit: Pick<Habit, 'time' | 'reminders'>): ClockTime | null {
  if (habit.time) return habit.time;
  const starts = habit.reminders.map((r) => (r.type === 'at' ? r.time : r.from)).sort((a, b) => minutes(a) - minutes(b));
  return starts[0] ?? null;
}

/** By expected time; habits without a time last; ties by creation. */
export function sortByTime<T extends Pick<Habit, 'time' | 'reminders' | 'createdAt'>>(habits: T[]): T[] {
  return [...habits].sort((a, b) => {
    const ta = expectedTime(a);
    const tb = expectedTime(b);
    if (ta !== tb) {
      if (ta === null) return 1;
      if (tb === null) return -1;
      return minutes(ta) - minutes(tb);
    }
    return a.createdAt.localeCompare(b.createdAt);
  });
}

/** All logs grouped: habitId -> (day -> value). */
export function groupLogs(logs: HabitLog[]): Map<string, DayValues> {
  const out = new Map<string, DayValues>();
  for (const log of logs) {
    let values = out.get(log.habitId);
    if (!values) out.set(log.habitId, (values = new Map()));
    values.set(log.day, log.value);
  }
  return out;
}

/** Times an "every N hours from..to" reminder fires in a day: 09:00, 11:00 … ≤ 21:00. */
export function reminderTimes(reminder: { hours: number; from: ClockTime; to: ClockTime }): ClockTime[] {
  const out: ClockTime[] = [];
  const end = minutes(reminder.to);
  for (let t = minutes(reminder.from); t <= end && reminder.hours > 0; t += reminder.hours * 60) {
    out.push(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
  }
  return out;
}


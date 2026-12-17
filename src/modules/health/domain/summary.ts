import { addDays, type IsoDay } from '../../../shared/dates';
import type { HealthDay } from './types';

export type HealthField = 'steps' | 'sleepMin' | 'restingHr' | 'activeKcal';

/** Days in [from, to] with a value for `field`, oldest first. */
export function seriesOf(days: HealthDay[], field: HealthField, from: IsoDay, to: IsoDay): { day: IsoDay; value: number }[] {
  return days
    .filter((d) => d.day >= from && d.day <= to && d[field] !== null)
    .map((d) => ({ day: d.day, value: d[field] as number }))
    .sort((a, b) => a.day.localeCompare(b.day));
}

/** Rounded mean of the days that have a value, or null when none do. */
export function averageOf(days: HealthDay[], field: HealthField, from: IsoDay, to: IsoDay): { value: number; days: number } | null {
  const s = seriesOf(days, field, from, to);
  if (s.length === 0) return null;
  return { value: Math.round(s.reduce((sum, p) => sum + p.value, 0) / s.length), days: s.length };
}

/** The last 7 days (today included) against the 7 before, for the summary at the top. */
export function weekAverages(days: HealthDay[], today: IsoDay) {
  const from = addDays(today, -6);
  const prevTo = addDays(today, -7);
  const prevFrom = addDays(today, -13);
  const fields: HealthField[] = ['steps', 'sleepMin', 'restingHr', 'activeKcal'];
  return Object.fromEntries(
    fields.map((f) => [f, { now: averageOf(days, f, from, today), before: averageOf(days, f, prevFrom, prevTo) }]),
  ) as Record<HealthField, { now: { value: number; days: number } | null; before: { value: number; days: number } | null }>;
}

/** The newest imported day, to say how fresh the data is. */
export function lastDay(days: HealthDay[]): IsoDay | null {
  return days.reduce<IsoDay | null>((last, d) => (last === null || d.day > last ? d.day : last), null);
}

/** Tu semana: mean steps and sleep over [from, to]. */
export function healthWeek(days: HealthDay[], from: IsoDay, to: IsoDay) {
  return { steps: averageOf(days, 'steps', from, to), sleepMin: averageOf(days, 'sleepMin', from, to) };
}

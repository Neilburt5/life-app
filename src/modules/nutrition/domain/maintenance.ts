/**
 * Maintenance estimate, MacroFactor style (T66). Pure: days in, numbers out.
 *
 * - Weight trend: exponential moving average of the weigh-ins, one step per calendar day
 *   (a day without a weigh-in keeps the trend), alpha 0.1, so one odd day barely moves it.
 * - Estimate on day D: window D−20..D (21 days). Average kcal of the complete days in the window,
 *   minus the energy that went into (or came out of) body mass:
 *     maintenance = avgKcal − (trend(D) − trend(D−21)) kg × 7 700 / 21
 * - Only with enough data: 14 complete days in the window and ≥ 2 weigh-ins in each of its 3 weeks.
 */
import { addDays, daysBetween, type IsoDay } from '../../../shared/dates';
import type { WeightGoal } from './types';

export const TREND_ALPHA = 0.1;
export const KCAL_PER_KG = 7_700;
export const WINDOW_DAYS = 21;
export const MIN_COMPLETE_DAYS = 14;
export const MIN_WEIGHINS_PER_WEEK = 2;

export interface WeighIn {
  day: IsoDay;
  grams: number;
}

/** Trend per calendar day (grams, unrounded) from the first weigh-in to `until`. */
export function weightTrend(weighIns: WeighIn[], until: IsoDay): Map<IsoDay, number> {
  const byDay = new Map(weighIns.map((w) => [w.day, w.grams]));
  const days = [...byDay.keys()].sort();
  const out = new Map<IsoDay, number>();
  if (days.length === 0 || days[0] > until) return out;
  let trend = byDay.get(days[0])!;
  for (let d = days[0]; d <= until; d = addDays(d, 1)) {
    const w = byDay.get(d);
    if (w !== undefined) trend += TREND_ALPHA * (w - trend);
    out.set(d, trend);
  }
  return out;
}

export type EstimateResult =
  | {
      ok: true;
      day: IsoDay;
      /** kcal per day. */
      maintenance: number;
      avgKcal: number;
      /** Trend change in grams per week (negative = losing). */
      trendPerWeekG: number;
      completeDays: number;
    }
  | {
      ok: false;
      day: IsoDay;
      /** Complete days with kcal in the window, and how many are still needed. */
      completeDays: number;
      daysMissing: number;
      /** Weigh-ins in each week of the window (oldest first) and whether any week is short. */
      weighInsPerWeek: number[];
      needsWeighIns: boolean;
    };

/**
 * The estimate on `day`. `completeKcal` holds the kcal of each day marked complete (days with
 * 0 kcal are ignored: a complete day with nothing logged is not a real day of eating).
 */
export function estimateOn(day: IsoDay, completeKcal: Map<IsoDay, number>, weighIns: WeighIn[], trend?: Map<IsoDay, number>): EstimateResult {
  const start = addDays(day, -(WINDOW_DAYS - 1));
  const kcals: number[] = [];
  for (let d = start; d <= day; d = addDays(d, 1)) {
    const k = completeKcal.get(d);
    if (k !== undefined && k > 0) kcals.push(k);
  }
  const weighInsPerWeek = [0, 0, 0];
  for (const w of weighIns) {
    if (w.day < start || w.day > day) continue;
    weighInsPerWeek[Math.min(2, Math.floor(daysBetween(start, w.day) / 7))] += 1;
  }
  const needsWeighIns = weighInsPerWeek.some((n) => n < MIN_WEIGHINS_PER_WEEK);
  const t = trend ?? weightTrend(weighIns, day);
  const end = t.get(day);
  // Trend the day before the window; if the history starts inside it, its first value.
  const before = t.get(addDays(start, -1)) ?? t.get(start);
  if (kcals.length < MIN_COMPLETE_DAYS || needsWeighIns || end === undefined || before === undefined) {
    return { ok: false, day, completeDays: kcals.length, daysMissing: Math.max(0, MIN_COMPLETE_DAYS - kcals.length), weighInsPerWeek, needsWeighIns };
  }
  const avgKcal = kcals.reduce((a, b) => a + b, 0) / kcals.length;
  const changeG = end - before;
  const maintenance = avgKcal - ((changeG / 1000) * KCAL_PER_KG) / WINDOW_DAYS;
  return {
    ok: true, day, maintenance: Math.round(maintenance), avgKcal: Math.round(avgKcal),
    trendPerWeekG: Math.round((changeG / WINDOW_DAYS) * 7), completeDays: kcals.length,
  };
}

/** One estimate per day from `from` to `to` (only the days with enough data), for the history chart. */
export function estimateHistory(from: IsoDay, to: IsoDay, completeKcal: Map<IsoDay, number>, weighIns: WeighIn[]): { day: IsoDay; maintenance: number }[] {
  const trend = weightTrend(weighIns, to);
  const out: { day: IsoDay; maintenance: number }[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const e = estimateOn(d, completeKcal, weighIns, trend);
    if (e.ok) out.push({ day: d, maintenance: e.maintenance });
  }
  return out;
}

/**
 * Daily kcal for a weight goal: maintenance ± pace × 7 700 / 7, rounded to 10 kcal.
 * Never below 1 200 kcal (a floor, not advice; the screen says so).
 */
export const MIN_SUGGESTED_KCAL = 1_200;
export function suggestedKcal(maintenance: number, goal: WeightGoal, paceG: number): number {
  const sign = goal === 'lose' ? -1 : goal === 'gain' ? 1 : 0;
  const kcal = maintenance + (sign * (paceG / 1000) * KCAL_PER_KG) / 7;
  return Math.max(MIN_SUGGESTED_KCAL, Math.round(kcal / 10) * 10);
}

/** Complete days with their kcal: the days marked complete, looked up in the per-day kcal. */
export function completeDayKcal(completeDays: Iterable<IsoDay>, kcalByDay: Map<IsoDay, number>): Map<IsoDay, number> {
  const out = new Map<IsoDay, number>();
  for (const d of completeDays) out.set(d, kcalByDay.get(d) ?? 0);
  return out;
}

import type { IsoDay } from '../../../shared/dates';
import type { Meal } from '../../training/domain/types';
import type { NutritionGoal } from './types';

export interface DayTotals {
  kcal: number;
  proteinG: number;
  /** Meals that day, and how many carry kcal. */
  meals: number;
  mealsWithKcal: number;
}

/** What a day adds up to. Meals without kcal or protein add nothing to that total. */
export function dayTotals(meals: Pick<Meal, 'kcal' | 'proteinG'>[]): DayTotals {
  let kcal = 0, proteinG = 0, mealsWithKcal = 0;
  for (const m of meals) {
    if (m.kcal !== null && m.kcal !== undefined) { kcal += m.kcal; mealsWithKcal += 1; }
    if (m.proteinG !== null && m.proteinG !== undefined) proteinG += m.proteinG;
  }
  return { kcal, proteinG, meals: meals.length, mealsWithKcal };
}

/** Kcal per day from meals, for the days that have at least one meal with kcal. */
export function kcalByDay(meals: Pick<Meal, 'day' | 'kcal'>[]): Map<IsoDay, number> {
  const out = new Map<IsoDay, number>();
  for (const m of meals) if (m.kcal !== null && m.kcal !== undefined) out.set(m.day, (out.get(m.day) ?? 0) + m.kcal);
  return out;
}

export interface Progress {
  done: number;
  goal: number;
  /** Still to eat (never negative), and how much over the goal. */
  left: number;
  over: number;
  /** 0..1 for a bar. */
  fraction: number;
}

/** Progress towards a daily goal, or null without a goal. */
export function progress(done: number, goal: number | null): Progress | null {
  if (goal === null || goal <= 0) return null;
  return { done, goal, left: Math.max(0, goal - done), over: Math.max(0, done - goal), fraction: Math.min(1, done / goal) };
}

export const dayProgress = (totals: DayTotals, goal: Pick<NutritionGoal, 'kcal' | 'proteinG'> | null | undefined) => ({
  kcal: progress(totals.kcal, goal?.kcal ?? null),
  protein: progress(totals.proteinG, goal?.proteinG ?? null),
});

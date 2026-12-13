/**
 * Nutrition (phase 8): saved meals ("Mis comidas"), days the owner marks complete, and goals.
 * Meals themselves live in Entreno (training `meals`, with kcal and protein since v8).
 * Energy is whole kcal, protein whole grams, weights grams, like the rest of the app.
 */
import type { IsoDay } from '../../../shared/dates';
import type { MealType } from '../../training/domain/types';

/** A usual meal, added to a day with one tap. Sorted by use (derived from `uses` and `lastUsedAt`). */
export interface SavedMeal {
  id: string;
  name: string;
  /** Meal type to use when added; null = guess from the time. */
  type: MealType | null;
  /** Description copied into the meal. */
  text: string;
  kcal: number | null;
  proteinG: number | null;
  /** Times it was added; counts up, the owner never types it. */
  uses: number;
  lastUsedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * A day the owner marked "Día completo" (everything eaten is logged). Only complete days count
 * in the maintenance estimate (owner's choice b, T65). Unmarking keeps the row with complete = false.
 */
export interface NutritionDay {
  day: IsoDay;
  complete: boolean;
  updatedAt: string;
}

export type WeightGoal = 'lose' | 'keep' | 'gain';

/** The single goals row (id 'goal'). */
export interface NutritionGoal {
  id: 'goal';
  /** Daily targets; null = none. */
  kcal: number | null;
  proteinG: number | null;
  /** Weight direction for the suggested kcal; null = not chosen. */
  weightGoal: WeightGoal | null;
  /** Pace in grams per week (always positive; the direction comes from weightGoal). 0 when keeping. */
  paceG: number;
  updatedAt: string;
}

export const GOAL_ID = 'goal' as const;

import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../../data/db';
import type { IsoDay } from '../../../shared/dates';
import type { Meal } from '../../training/domain/types';
import { dayTotals, type DayTotals } from '../domain/totals';
import { GOAL_ID, type NutritionGoal } from '../domain/types';

export interface NutritionDayData {
  meals: Meal[];
  totals: DayTotals;
  goal: NutritionGoal | null;
  complete: boolean;
}

/** One day's meals, totals, goals and the "Día completo" mark; undefined while loading. */
export function useNutritionDay(day: IsoDay): NutritionDayData | undefined {
  return useLiveQuery(async () => {
    const [meals, goal, mark] = await Promise.all([
      db.meals.where('day').equals(day).toArray(),
      db.nutritionSettings.get(GOAL_ID),
      db.nutritionDays.get(day),
    ]);
    return { meals, totals: dayTotals(meals), goal: goal ?? null, complete: mark?.complete ?? false };
  }, [day]);
}

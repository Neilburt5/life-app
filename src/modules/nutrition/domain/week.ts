import { addDays, type IsoDay } from '../../../shared/dates';
import type { Meal } from '../../training/domain/types';
import { estimateOn, weightTrend, type WeighIn } from './maintenance';

export interface NutritionWeek {
  /** Mean kcal of the days with kcal logged, and how many days. null without any. */
  avgKcal: number | null;
  kcalDays: number;
  /** Mean protein (g) of the days with protein logged. */
  avgProteinG: number | null;
  /** Weight trend (grams) at the end of the week, and its change over the week. null without weigh-ins. */
  trendG: number | null;
  trendChangeG: number | null;
  /** Maintenance estimate on the last day (kcal), when there is enough data (T66). */
  maintenance: number | null;
}

/** Tu semana: kcal and protein means, weight trend and the maintenance estimate over [from, to]. */
export function nutritionWeek(meals: Pick<Meal, 'day' | 'kcal' | 'proteinG'>[], weighIns: WeighIn[], completeKcal: Map<IsoDay, number>, from: IsoDay, to: IsoDay): NutritionWeek {
  const kcal = new Map<IsoDay, number>();
  const protein = new Map<IsoDay, number>();
  for (const m of meals) {
    if (m.day < from || m.day > to) continue;
    if (m.kcal !== null && m.kcal !== undefined) kcal.set(m.day, (kcal.get(m.day) ?? 0) + m.kcal);
    if (m.proteinG !== null && m.proteinG !== undefined) protein.set(m.day, (protein.get(m.day) ?? 0) + m.proteinG);
  }
  const mean = (values: Iterable<number>) => {
    const list = [...values].filter((v) => v > 0);
    return list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : null;
  };
  const trend = weightTrend(weighIns, to);
  const end = trend.get(to);
  const start = trend.get(addDays(from, -1));
  const estimate = estimateOn(to, completeKcal, weighIns, trend);
  return {
    avgKcal: mean(kcal.values()),
    kcalDays: [...kcal.values()].filter((v) => v > 0).length,
    avgProteinG: mean(protein.values()),
    trendG: end === undefined ? null : Math.round(end),
    trendChangeG: end === undefined || start === undefined ? null : Math.round(end - start),
    maintenance: estimate.ok ? estimate.maintenance : null,
  };
}

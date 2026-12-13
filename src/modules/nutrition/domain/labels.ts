import type { WeightGoal } from './types';

export const WEIGHT_GOAL_LABELS: Record<WeightGoal, string> = { lose: 'Perder', keep: 'Mantener', gain: 'Ganar' };

/** Paces offered per direction, grams per week (owner's choice, T65). */
export const PACES: Record<WeightGoal, number[]> = { lose: [250, 500, 750], keep: [0], gain: [250, 500] };

/** '0,5 kg/semana' */
export function formatPace(paceG: number): string {
  return `${(paceG / 1000).toLocaleString('es-ES', { maximumFractionDigits: 2 })} kg/semana`;
}

import { isIsoDay } from '../../../shared/dates';
import { MAX_MEAL_KCAL, MAX_MEAL_PROTEIN_G, MEAL_TYPES } from '../../training/domain/media';
import { PACES } from './labels';
import { GOAL_ID, type NutritionDay, type NutritionGoal, type SavedMeal, type WeightGoal } from './types';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isIntIn = (v: unknown, min: number, max: number) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const isOptInt = (v: unknown, max: number) => v === null || isIntIn(v, 0, max);

/** Daily goal bounds. */
export const MAX_DAY_KCAL = 20_000;
export const MAX_DAY_PROTEIN_G = 2_000;

export const isWeightGoal = (v: unknown): v is WeightGoal => v === 'lose' || v === 'keep' || v === 'gain';

export function isSavedMeal(v: unknown): v is SavedMeal {
  return (
    isObj(v) && isStr(v.id) && isStr(v.name) && v.name.trim() !== '' && v.name.length <= 80 &&
    (v.type === null || (MEAL_TYPES as unknown[]).includes(v.type)) && isStr(v.text) && v.text.length <= 1000 &&
    isOptInt(v.kcal, MAX_MEAL_KCAL) && isOptInt(v.proteinG, MAX_MEAL_PROTEIN_G) && isIntIn(v.uses, 0, 10_000_000) &&
    (v.lastUsedAt === null || isStr(v.lastUsedAt)) && isStr(v.createdAt) && isStr(v.updatedAt)
  );
}

export function isNutritionDay(v: unknown): v is NutritionDay {
  return isObj(v) && isIsoDay(v.day) && typeof v.complete === 'boolean' && isStr(v.updatedAt);
}

export function isNutritionGoal(v: unknown): v is NutritionGoal {
  return (
    isObj(v) && v.id === GOAL_ID && isOptInt(v.kcal, MAX_DAY_KCAL) && isOptInt(v.proteinG, MAX_DAY_PROTEIN_G) &&
    (v.weightGoal === null || isWeightGoal(v.weightGoal)) && isIntIn(v.paceG, 0, 2_000) && isStr(v.updatedAt)
  );
}

export type SavedMealDraft = Pick<SavedMeal, 'name' | 'type' | 'text' | 'kcal' | 'proteinG'>;

/** Form check for a saved meal; Spanish messages. */
export function validateSavedMeal(d: SavedMealDraft): string[] {
  const errors: string[] = [];
  if (d.name.trim() === '') errors.push('Ponle un nombre.');
  if (d.name.length > 80) errors.push('El nombre es demasiado largo.');
  if (d.text.length > 1000) errors.push('La descripción es demasiado larga.');
  if (d.kcal !== null && !isIntIn(d.kcal, 0, MAX_MEAL_KCAL)) errors.push(`Las kcal deben ser un número entero entre 0 y ${MAX_MEAL_KCAL.toLocaleString('es-ES')}.`);
  if (d.proteinG !== null && !isIntIn(d.proteinG, 0, MAX_MEAL_PROTEIN_G)) errors.push(`La proteína debe ser un número entero de gramos entre 0 y ${MAX_MEAL_PROTEIN_G}.`);
  return errors;
}

export type GoalDraft = Pick<NutritionGoal, 'kcal' | 'proteinG' | 'weightGoal' | 'paceG'>;

/** Form check for the goals; the pace must be one of the offered ones for the direction. */
export function validateGoal(d: GoalDraft): string[] {
  const errors: string[] = [];
  if (d.kcal !== null && !isIntIn(d.kcal, 500, MAX_DAY_KCAL)) errors.push(`El objetivo de kcal debe estar entre 500 y ${MAX_DAY_KCAL.toLocaleString('es-ES')}.`);
  if (d.proteinG !== null && !isIntIn(d.proteinG, 1, MAX_DAY_PROTEIN_G)) errors.push(`El objetivo de proteína debe estar entre 1 y ${MAX_DAY_PROTEIN_G} g.`);
  if (d.weightGoal !== null && !PACES[d.weightGoal].includes(d.paceG)) errors.push('Elige un ritmo de la lista.');
  return errors;
}

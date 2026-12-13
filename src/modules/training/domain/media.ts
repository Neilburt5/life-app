import { blobToDataUrl, dataUrlToBlob, isDataUrl } from '../../../shared/blobCodec';
import { isIsoDay } from '../../../shared/dates';
import type { ExportOptions } from '../../../data/backupFormat';
import type { Meal, MealType, ProgressPhoto } from './types';

/** Long side of stored photos, px. */
export const PHOTO_MAX_SIDE = 1080;
export const PHOTO_QUALITY = 0.8;

/** Size that fits in `max` on the long side, keeping the aspect ratio (never enlarges). */
export function fitSize(width: number, height: number, max: number = PHOTO_MAX_SIDE): { width: number; height: number } {
  const long = Math.max(width, height);
  if (long <= max) return { width, height };
  const k = max / long;
  return { width: Math.round(width * k), height: Math.round(height * k) };
}

export const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];
export const MEAL_LABELS: Record<MealType, string> = { breakfast: 'Desayuno', lunch: 'Comida', dinner: 'Cena', snack: 'Picoteo' };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isClock = (v: unknown) => isStr(v) && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const isSide = (v: unknown) => Number.isInteger(v) && (v as number) > 0 && (v as number) <= 10_000;

/** Upper bounds for one meal (a typo guard, not nutrition advice). */
export const MAX_MEAL_KCAL = 10_000;
export const MAX_MEAL_PROTEIN_G = 1_000;
const isIntIn = (v: unknown, max: number) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max;
/** null, or missing in backups older than v8. */
const isOptIntIn = (v: unknown, max: number) => v === undefined || v === null || isIntIn(v, max);

/* ---------- Backup form: photos as data URLs ---------- */

export function isProgressPhotoRow(v: unknown): boolean {
  return (
    isObj(v) && isStr(v.id) && isIsoDay(v.day) && isDataUrl(v.blob) && isSide(v.width) && isSide(v.height) &&
    isStr(v.note) && isStr(v.createdAt) && isStr(v.updatedAt)
  );
}

export function isMealRow(v: unknown): boolean {
  return (
    isObj(v) && isStr(v.id) && isIsoDay(v.day) && (v.time === null || isClock(v.time)) &&
    (MEAL_TYPES as unknown[]).includes(v.type) && isStr(v.text) && v.text.length <= 1000 &&
    (v.photo === null || isDataUrl(v.photo)) && isOptIntIn(v.kcal, MAX_MEAL_KCAL) && isOptIntIn(v.proteinG, MAX_MEAL_PROTEIN_G) &&
    isStr(v.createdAt) && isStr(v.updatedAt)
  );
}

export async function photoToBackup(row: unknown, options: ExportOptions): Promise<unknown | null> {
  if (!options.photos) return null;
  const p = row as ProgressPhoto;
  return { ...p, blob: await blobToDataUrl(p.blob) };
}

export function photoFromBackup(row: unknown): unknown {
  const p = row as Omit<ProgressPhoto, 'blob'> & { blob: string };
  return { ...p, blob: dataUrlToBlob(p.blob) };
}

export async function mealToBackup(row: unknown, options: ExportOptions): Promise<unknown> {
  const m = row as Meal;
  return { ...m, photo: m.photo && options.photos ? await blobToDataUrl(m.photo) : null };
}

export function mealFromBackup(row: unknown): unknown {
  const m = row as Omit<Meal, 'photo' | 'kcal' | 'proteinG'> & { photo: string | null; kcal?: number | null; proteinG?: number | null };
  return { ...m, photo: m.photo ? dataUrlToBlob(m.photo) : null, kcal: m.kcal ?? null, proteinG: m.proteinG ?? null };
}

/** Meal form check. */
export function validateMeal(d: Pick<Meal, 'day' | 'time' | 'text' | 'photo'> & Partial<Pick<Meal, 'kcal' | 'proteinG'>>): string[] {
  const errors: string[] = [];
  if (!isIsoDay(d.day)) errors.push('La fecha no es válida.');
  if (d.time !== null && !isClock(d.time)) errors.push('La hora no es válida.');
  if (d.text.trim() === '' && !d.photo) errors.push('Escribe qué has comido o añade una foto.');
  if (d.text.length > 1000) errors.push('La descripción es demasiado larga.');
  if (d.kcal != null && !isIntIn(d.kcal, MAX_MEAL_KCAL)) errors.push(`Las kcal deben ser un número entero entre 0 y ${MAX_MEAL_KCAL.toLocaleString('es-ES')}.`);
  if (d.proteinG != null && !isIntIn(d.proteinG, MAX_MEAL_PROTEIN_G)) errors.push(`La proteína debe ser un número entero de gramos entre 0 y ${MAX_MEAL_PROTEIN_G}.`);
  return errors;
}

/** The likely meal for a time of day: before 11:30 breakfast, before 17:00 lunch, from 20:00 dinner, else snack. */
export function defaultMealType(clock: string): MealType {
  if (clock < '11:30') return 'breakfast';
  if (clock < '17:00') return 'lunch';
  if (clock >= '20:00') return 'dinner';
  return 'snack';
}

const TYPE_ORDER: Record<MealType, number> = { breakfast: 0, lunch: 1, snack: 2, dinner: 3 };

/** Meals of a day: those with a time first, by time; then the ones without time, by meal type. */
export function sortMeals<T extends Pick<Meal, 'time' | 'type' | 'createdAt'>>(meals: T[]): T[] {
  return [...meals].sort((a, b) => {
    if (a.time && b.time) return a.time.localeCompare(b.time) || a.createdAt.localeCompare(b.createdAt);
    if (a.time !== b.time) return a.time ? -1 : 1;
    return TYPE_ORDER[a.type] - TYPE_ORDER[b.type] || a.createdAt.localeCompare(b.createdAt);
  });
}

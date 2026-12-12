import { isIsoDay } from '../../../shared/dates';
import { EQUIPMENTS, LOG_TYPES, MUSCLES } from './catalog';
import type { BodyWeight, CustomExercise, Exercise, Routine, RoutineExercise, RoutineSet, SetValues, Workout, WorkoutExercise, WorkoutSet } from './types';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const isStr = (v: unknown): v is string => typeof v === 'string';
const intOrNull = (v: unknown, max: number) => v === null || isInt(v, 0, max);

/** Limits: 1 t, 10 000 reps, 24 h, 1 000 km. */
export const MAX_WEIGHT_G = 1_000_000;
export const MAX_REPS = 10_000;
export const MAX_SECONDS = 86_400;
export const MAX_METERS = 1_000_000;
/** Body weight: 20–400 kg. */
export const MIN_BODY_G = 20_000;
export const MAX_BODY_G = 400_000;

export type ExerciseDraft = Pick<Exercise, 'name' | 'muscle' | 'equipment' | 'logType'>;

export function validateExercise(d: ExerciseDraft, existingNames: string[] = []): string[] {
  const errors: string[] = [];
  const name = d.name.trim();
  if (name === '') errors.push('Ponle un nombre al ejercicio.');
  if (name.length > 60) errors.push('El nombre es demasiado largo.');
  if (name !== '' && existingNames.some((n) => n.trim().toLowerCase() === name.toLowerCase())) errors.push('Ya hay un ejercicio con ese nombre.');
  return errors;
}

export function validateRoutine(d: Pick<Routine, 'name' | 'exercises'>): string[] {
  const errors: string[] = [];
  if (d.name.trim() === '') errors.push('Ponle un nombre a la rutina.');
  if (d.name.length > 60) errors.push('El nombre es demasiado largo.');
  if (d.exercises.length === 0) errors.push('Añade al menos un ejercicio.');
  return errors;
}

export function validateBodyWeight(grams: number | null): string[] {
  if (grams === null) return ['Escribe tu peso, por ejemplo 72,5.'];
  if (grams < MIN_BODY_G || grams > MAX_BODY_G) return ['El peso tiene que estar entre 20 y 400 kg.'];
  return [];
}

/* ---------- Backup row validators ---------- */

function isSetValues(v: Record<string, unknown>): v is Record<string, unknown> & SetValues {
  return intOrNull(v.weightG, MAX_WEIGHT_G) && intOrNull(v.reps, MAX_REPS) && intOrNull(v.seconds, MAX_SECONDS) && intOrNull(v.meters, MAX_METERS);
}

const isSetKind = (v: unknown) => v === 'normal' || v === 'drop';

function isExerciseFields(v: Record<string, unknown>): boolean {
  return (
    isStr(v.id) && isStr(v.name) && (MUSCLES as unknown[]).includes(v.muscle) &&
    (EQUIPMENTS as unknown[]).includes(v.equipment) && (LOG_TYPES as unknown[]).includes(v.logType)
  );
}

export function isCustomExercise(v: unknown): v is CustomExercise {
  return isObj(v) && isExerciseFields(v) && typeof v.archived === 'boolean' && isStr(v.createdAt) && isStr(v.updatedAt);
}

function isRoutineSet(v: unknown): v is RoutineSet {
  return isObj(v) && isSetKind(v.kind) && isSetValues(v);
}

function isRoutineExercise(v: unknown): v is RoutineExercise {
  return isObj(v) && isStr(v.id) && isStr(v.exerciseId) && isInt(v.restSec, 0, 3600) && Array.isArray(v.sets) && v.sets.every(isRoutineSet);
}

export function isRoutine(v: unknown): v is Routine {
  return (
    isObj(v) && isStr(v.id) && isStr(v.name) &&
    Array.isArray(v.days) && v.days.every((d) => isInt(d, 1, 7)) && new Set(v.days).size === v.days.length &&
    Array.isArray(v.exercises) && v.exercises.every(isRoutineExercise) &&
    Number.isFinite(v.position) && isStr(v.createdAt) && isStr(v.updatedAt)
  );
}

function isWorkoutSet(v: unknown): v is WorkoutSet {
  return isObj(v) && isStr(v.id) && isSetKind(v.kind) && isSetValues(v) && typeof v.done === 'boolean';
}

function isWorkoutExercise(v: unknown): v is WorkoutExercise {
  return (
    isObj(v) && isStr(v.id) && isStr(v.exerciseId) && isInt(v.restSec, 0, 3600) && isStr(v.note) &&
    Array.isArray(v.sets) && v.sets.every(isWorkoutSet)
  );
}

const isTimestamp = (v: unknown): v is string => isStr(v) && !Number.isNaN(Date.parse(v));

export function isWorkout(v: unknown): v is Workout {
  return (
    isObj(v) && isStr(v.id) && (v.status === 'active' || v.status === 'done') && isStr(v.name) &&
    (v.routineId === null || isStr(v.routineId)) && isIsoDay(v.day) && isTimestamp(v.startedAt) &&
    (v.endedAt === null || isTimestamp(v.endedAt)) && isStr(v.note) &&
    Array.isArray(v.exercises) && v.exercises.every(isWorkoutExercise) && isStr(v.createdAt) && isStr(v.updatedAt)
  );
}

export function isBodyWeight(v: unknown): v is BodyWeight {
  return isObj(v) && isIsoDay(v.day) && isInt(v.grams, MIN_BODY_G, MAX_BODY_G) && isStr(v.updatedAt);
}

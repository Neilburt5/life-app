import { isIsoDay } from '../../../shared/dates';
import { isClockTime } from './schedule';
import type { Frequency, Habit, HabitLog, HabitSource, Reminder } from './types';

export type HabitDraft = Pick<Habit, 'name' | 'icon' | 'color' | 'kind' | 'target' | 'unit' | 'step' | 'frequency' | 'time' | 'reminders' | 'source' | 'startDate'>;

export const MAX_MEALS_SOURCE = 10;
export const MAX_STEPS_SOURCE = 100_000;

const isInt = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function isFrequency(v: unknown): v is Frequency {
  if (!isObj(v)) return false;
  if (v.type === 'daily') return true;
  if (v.type === 'weekdays') return Array.isArray(v.days) && v.days.length > 0 && v.days.every((d) => isInt(d, 1, 7)) && new Set(v.days).size === v.days.length;
  if (v.type === 'perWeek') return isInt(v.times, 1, 7);
  return false;
}

export function isReminder(v: unknown): v is Reminder {
  if (!isObj(v) || typeof v.id !== 'string') return false;
  if (v.type === 'at') return isClockTime(v.time);
  if (v.type === 'every') return isInt(v.hours, 1, 12) && isClockTime(v.from) && isClockTime(v.to) && v.from <= v.to;
  return false;
}

export function isHabitSource(v: unknown): v is HabitSource {
  if (!isObj(v)) return false;
  switch (v.type) {
    case 'training':
      return v.routineId === null || typeof v.routineId === 'string';
    case 'chinese':
    case 'finance':
    case 'guitar':
      return true;
    case 'meals':
      return isInt(v.count, 1, MAX_MEALS_SOURCE);
    case 'steps':
      return isInt(v.min, 1, MAX_STEPS_SOURCE);
    default:
      return false;
  }
}

/** Messages in Spanish for the form; empty when valid. */
export function validateHabit(d: HabitDraft): string[] {
  const errors: string[] = [];
  if (d.name.trim() === '') errors.push('Ponle un nombre al hábito.');
  if (d.name.length > 60) errors.push('El nombre es demasiado largo.');
  if (d.kind === 'count') {
    if (!isInt(d.target, 1, 100_000)) errors.push('El objetivo tiene que ser un número entero mayor que 0.');
    if (!isInt(d.step, 1, 100_000)) errors.push('Lo que suma cada toque tiene que ser un número entero mayor que 0.');
  }
  if (d.kind === 'limit' && !isInt(d.target, 0, 100_000)) errors.push('El límite tiene que ser un número entero, 0 o más.');
  if (d.kind === 'limit' && d.frequency.type === 'perWeek') errors.push('Un límite se cuenta por día: elige cada día o unos días concretos.');
  if (d.source !== null && d.kind !== 'check') errors.push('Solo los hábitos Sí / No se pueden marcar solos.');
  else if (d.source !== null && !isHabitSource(d.source)) {
    errors.push((d.source as { type: string }).type === 'steps' ? 'Los pasos tienen que ser un número entero entre 1 y 100.000.' : 'Revisa con qué se marca solo.');
  }
  const freqType: string = d.frequency.type;
  if (!isFrequency(d.frequency)) errors.push(freqType === 'weekdays' ? 'Elige al menos un día.' : 'La frecuencia no es válida.');
  if (d.time !== null && !isClockTime(d.time)) errors.push('La hora no es válida.');
  if (!d.reminders.every(isReminder)) errors.push('Revisa los recordatorios: la hora de inicio tiene que ser anterior a la de fin.');
  if (!isIsoDay(d.startDate)) errors.push('La fecha de inicio no es válida.');
  return errors;
}

const isTarget = (kind: unknown, target: unknown) =>
  kind === 'limit' ? isInt(target, 0, 100_000) : (kind === 'check' || kind === 'count') && isInt(target, 1, 100_000);

/** Backup row validators. `source` may be missing (backups before v9): read as null by habitFromBackup. */
export function isHabit(v: unknown): v is Habit {
  return (
    isObj(v) && typeof v.id === 'string' && typeof v.name === 'string' && typeof v.icon === 'string' && typeof v.color === 'string' &&
    isTarget(v.kind, v.target) && typeof v.unit === 'string' && isInt(v.step, 1, 100_000) &&
    isFrequency(v.frequency) && (v.time === null || isClockTime(v.time)) && Array.isArray(v.reminders) && v.reminders.every(isReminder) &&
    (v.source === undefined || v.source === null || (v.kind === 'check' && isHabitSource(v.source))) &&
    isIsoDay(v.startDate) && typeof v.archived === 'boolean' && typeof v.createdAt === 'string' && typeof v.updatedAt === 'string'
  );
}

export function habitFromBackup(row: unknown): Habit {
  const h = row as Habit;
  return { ...h, source: h.source ?? null };
}

export function isHabitLog(v: unknown): v is HabitLog {
  return (
    isObj(v) && typeof v.id === 'string' && typeof v.habitId === 'string' && isIsoDay(v.day) && v.id === `${v.habitId}|${v.day}` &&
    isInt(v.value, 0, 10_000_000) && typeof v.updatedAt === 'string'
  );
}

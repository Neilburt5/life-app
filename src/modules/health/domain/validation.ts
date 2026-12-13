import { isIsoDay } from '../../../shared/dates';
import { MAX_ACTIVE_KCAL, MAX_HR, MAX_SLEEP_MIN, MAX_STEPS, MIN_HR, type HealthDay } from './types';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const optInt = (v: unknown, min: number, max: number) => v === null || (Number.isInteger(v) && (v as number) >= min && (v as number) <= max);

export function isHealthDay(v: unknown): v is HealthDay {
  return (
    isObj(v) && isIsoDay(v.day) && optInt(v.steps, 0, MAX_STEPS) && optInt(v.sleepMin, 0, MAX_SLEEP_MIN) &&
    optInt(v.restingHr, MIN_HR, MAX_HR) && optInt(v.activeKcal, 0, MAX_ACTIVE_KCAL) && typeof v.importedAt === 'string'
  );
}

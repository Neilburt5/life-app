import type { IsoDay } from '../../../shared/dates';

/**
 * One day of iPhone Health data, imported from the Shortcuts file salud.txt (phase 11).
 * Sleep on day D is the night that ends on the morning of D (the 23:30 automation reads it on D).
 * Every field is optional: what the iPhone did not record stays null.
 */
export interface HealthDay {
  day: IsoDay;
  steps: number | null;
  /** Minutes asleep. */
  sleepMin: number | null;
  /** Resting heart rate, beats per minute. */
  restingHr: number | null;
  activeKcal: number | null;
  importedAt: string;
}

/** Bounds for a plausible day. */
export const MAX_STEPS = 200_000;
export const MAX_SLEEP_MIN = 24 * 60;
export const MIN_HR = 20;
export const MAX_HR = 250;
export const MAX_ACTIVE_KCAL = 20_000;

/** Sleep ↔ performance split (the brief): nights of at least 7 h. */
export const GOOD_SLEEP_MIN = 7 * 60;

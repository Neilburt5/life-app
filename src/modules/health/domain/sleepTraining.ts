import type { IsoDay } from '../../../shared/dates';
import { GOOD_SLEEP_MIN } from './types';

/** What the comparison needs from a finished workout (the training module computes it). */
export interface WorkoutFacts {
  day: IsoDay;
  volumeG: number;
  minutes: number;
  records: number;
}

export interface SleepGroup {
  workouts: number;
  /** Means per workout, rounded; null when the group is empty. */
  volumeG: number | null;
  minutes: number | null;
  records: number | null;
}

const mean = (xs: number[]) => (xs.length === 0 ? null : xs.reduce((s, x) => s + x, 0) / xs.length);

function group(ws: WorkoutFacts[]): SleepGroup {
  const r = mean(ws.map((w) => w.records));
  return {
    workouts: ws.length,
    volumeG: ws.length === 0 ? null : Math.round(mean(ws.map((w) => w.volumeG))!),
    minutes: ws.length === 0 ? null : Math.round(mean(ws.map((w) => w.minutes))!),
    records: r === null ? null : Math.round(r * 10) / 10,
  };
}

/**
 * Workouts after a good night (≥ 7 h, the night that ends on the workout's morning) against the
 * rest. Workouts without sleep data are counted apart and left out of both groups.
 */
export function sleepVsTraining(workouts: WorkoutFacts[], sleepByDay: Map<IsoDay, number>): { good: SleepGroup; short: SleepGroup; unknown: number } {
  const good: WorkoutFacts[] = [];
  const short: WorkoutFacts[] = [];
  let unknown = 0;
  for (const w of workouts) {
    const sleep = sleepByDay.get(w.day);
    if (sleep === undefined) unknown++;
    else (sleep >= GOOD_SLEEP_MIN ? good : short).push(w);
  }
  return { good: group(good), short: group(short), unknown };
}

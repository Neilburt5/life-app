import { addDays, type IsoDay } from '../../../shared/dates';
import { doneSets, history, type PersonalRecord } from './metrics';
import type { Muscle, Routine, Workout } from './types';
import { routinesForDay } from './workout';

export interface TrainingWeek {
  /** Finished workouts in the week. */
  done: number;
  /** Routine sessions the schedule asks for in [from, to]; null when no routine is scheduled. */
  planned: number | null;
  /** Done sets per muscle group, most first. */
  setsByMuscle: { muscle: Muscle; sets: number }[];
  /** Records set in the week's workouts, and the exercises that set them (first record order). */
  records: number;
  recordExercises: string[];
}

/**
 * Tu semana: workouts done in [from, to] against today's routine schedule (the schedule is not
 * versioned, so past weeks use the current one), sets per muscle and records.
 */
export function trainingWeek(
  workouts: Workout[], routines: Routine[], muscleOf: (exerciseId: string) => Muscle,
  records: Map<string, PersonalRecord[]>, from: IsoDay, to: IsoDay,
): TrainingWeek {
  const week = history(workouts).filter((w) => w.day >= from && w.day <= to).reverse();
  const scheduled = routines.some((r) => r.days.length > 0);
  let planned = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) planned += routinesForDay(routines, d).length;

  const sets = new Map<Muscle, number>();
  const recordExercises: string[] = [];
  let recordCount = 0;
  for (const w of week) {
    for (const { exerciseId } of doneSets(w)) {
      const m = muscleOf(exerciseId);
      sets.set(m, (sets.get(m) ?? 0) + 1);
    }
    for (const r of records.get(w.id) ?? []) {
      recordCount += 1;
      if (!recordExercises.includes(r.exerciseId)) recordExercises.push(r.exerciseId);
    }
  }
  return {
    done: week.length,
    planned: scheduled ? planned : null,
    setsByMuscle: [...sets].map(([muscle, n]) => ({ muscle, sets: n })).sort((a, b) => b.sets - a.sets || a.muscle.localeCompare(b.muscle)),
    records: recordCount,
    recordExercises,
  };
}

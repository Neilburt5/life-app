import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db } from '../../../data/db';
import { exerciseIndex, unknownExercise } from '../domain/catalog';
import type { CustomExercise, Exercise, Routine, Workout } from '../domain/types';

export interface TrainingData {
  custom: CustomExercise[];
  /** Sorted by position. */
  routines: Routine[];
  /** All workouts, the live draft included. */
  workouts: Workout[];
  active: Workout | undefined;
  exercise: (id: string) => Exercise;
}

/** Everything the training screens need, live. Years of workouts are a few hundred rows. */
export function useTrainingData(): TrainingData | undefined {
  const raw = useLiveQuery(async () => {
    const [custom, routines, workouts] = await Promise.all([db.exercises.toArray(), db.routines.toArray(), db.workouts.toArray()]);
    return { custom, routines, workouts };
  }, []);
  return useMemo(() => {
    if (!raw) return undefined;
    const index = exerciseIndex(raw.custom);
    const active = raw.workouts.filter((w) => w.status === 'active').sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
    return {
      custom: raw.custom,
      routines: [...raw.routines].sort((a, b) => a.position - b.position),
      workouts: raw.workouts,
      active,
      exercise: (id: string) => index.get(id) ?? unknownExercise(id),
    };
  }, [raw]);
}

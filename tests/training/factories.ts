import type { Routine, Workout, WorkoutExercise, WorkoutSet } from '../../src/modules/training/domain/types';

let n = 0;
const id = (p: string) => `${p}${++n}`;

/** A done weighted set: kg and reps. */
export function set(kg: number, reps: number, over: Partial<WorkoutSet> = {}): WorkoutSet {
  return { id: id('s'), kind: 'normal', weightG: Math.round(kg * 1000), reps, seconds: null, meters: null, done: true, ...over };
}

export function exercise(exerciseId: string, sets: WorkoutSet[], over: Partial<WorkoutExercise> = {}): WorkoutExercise {
  return { id: id('e'), exerciseId, restSec: 90, note: '', sets, ...over };
}

/** A finished workout starting at 18:00 UTC on `day`. */
export function workout(day: string, exercises: WorkoutExercise[], over: Partial<Workout> = {}): Workout {
  return {
    id: id('w'), status: 'done', name: 'Entreno', routineId: null, day,
    startedAt: `${day}T18:00:00.000Z`, endedAt: `${day}T19:05:00.000Z`, note: '', exercises,
    createdAt: `${day}T18:00:00.000Z`, updatedAt: `${day}T19:05:00.000Z`, ...over,
  };
}

export function routine(over: Partial<Routine> = {}): Routine {
  return {
    id: id('r'), name: 'Pecho', days: [], position: 0,
    exercises: [{ id: id('re'), exerciseId: 'lib-press-banca', restSec: 120, sets: [
      { kind: 'normal', weightG: 60000, reps: 8, seconds: null, meters: null },
      { kind: 'drop', weightG: 40000, reps: 10, seconds: null, meters: null },
    ] }],
    createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', ...over,
  };
}

import { toIsoDay, WEEKDAY_SHORT, weekdayOf, type IsoDay, type Weekday } from '../../../shared/dates';
import type { Routine, RoutineExercise, RoutineSet, SetValues, Workout, WorkoutExercise, WorkoutSet } from './types';

export type NewId = () => string;

export const DEFAULT_REST_SEC = 90;

/** Rest options offered in routines and workouts, seconds. */
export const REST_CHOICES = [0, 30, 45, 60, 90, 120, 150, 180, 240, 300];

export const emptyValues = (): SetValues => ({ weightG: null, reps: null, seconds: null, meters: null });

const pickValues = (s: SetValues): SetValues => ({ weightG: s.weightG, reps: s.reps, seconds: s.seconds, meters: s.meters });

/** Routines planned for `day`, in list order. */
export function routinesForDay(routines: Routine[], day: IsoDay): Routine[] {
  const wd = weekdayOf(day);
  return routines.filter((r) => r.days.includes(wd)).sort((a, b) => a.position - b.position);
}

/** A live workout from a routine (its sets as targets, not done) or empty. */
export function startWorkout(routine: Routine | null, now: Date, newId: NewId): Workout {
  const iso = now.toISOString();
  return {
    id: newId(),
    status: 'active',
    name: routine?.name ?? 'Entreno',
    routineId: routine?.id ?? null,
    day: toIsoDay(now),
    startedAt: iso,
    endedAt: null,
    note: '',
    exercises: (routine?.exercises ?? []).map((re) => ({
      id: newId(),
      exerciseId: re.exerciseId,
      restSec: re.restSec,
      note: '',
      sets: re.sets.map((s) => ({ id: newId(), kind: s.kind, ...pickValues(s), done: false })),
    })),
    createdAt: iso,
    updatedAt: iso,
  };
}

/** A new set for an exercise: copies the previous set's values so the next one is one tap away. */
export function nextSet(exercise: WorkoutExercise, newId: NewId, kind: WorkoutSet['kind'] = 'normal'): WorkoutSet {
  const last = exercise.sets[exercise.sets.length - 1];
  return { id: newId(), kind, ...(last ? pickValues(last) : emptyValues()), done: false };
}

/** Keeps only done sets and exercises that have any; sets the end time. */
export function finishWorkout(workout: Workout, now: Date): Workout {
  const iso = now.toISOString();
  return {
    ...workout,
    status: 'done',
    endedAt: iso,
    updatedAt: iso,
    exercises: workout.exercises
      .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) }))
      .filter((e) => e.sets.length > 0),
  };
}

/** Whether a finished workout has anything worth keeping. */
export const hasDoneSets = (workout: Workout): boolean => workout.exercises.some((e) => e.sets.some((s) => s.done));

/** The routine updated with what was done: exercises, order, sets and rest from the workout. */
export function routineFromWorkout(routine: Routine, workout: Workout, now: Date): Routine {
  const exercises: RoutineExercise[] = workout.exercises
    .filter((e) => e.sets.some((s) => s.done))
    .map((e) => ({
      id: e.id,
      exerciseId: e.exerciseId,
      restSec: e.restSec,
      sets: e.sets.filter((s) => s.done).map((s): RoutineSet => ({ kind: s.kind, ...pickValues(s) })),
    }));
  return { ...routine, exercises, updatedAt: now.toISOString() };
}

/** A copy of a routine with a new name, placed last. */
export function duplicateRoutine(routine: Routine, position: number, now: Date, newId: NewId): Routine {
  const iso = now.toISOString();
  return {
    ...routine,
    id: newId(),
    name: `${routine.name} (copia)`,
    position,
    exercises: routine.exercises.map((e) => ({ ...e, id: newId(), sets: e.sets.map((s) => ({ ...s })) })),
    createdAt: iso,
    updatedAt: iso,
  };
}

/** Moves item `index` one place up (-1) or down (+1). Out-of-range moves return the same array. */
export function move<T>(items: T[], index: number, delta: -1 | 1): T[] {
  const to = index + delta;
  if (index < 0 || index >= items.length || to < 0 || to >= items.length) return items;
  const out = [...items];
  [out[index], out[to]] = [out[to], out[index]];
  return out;
}

/** 'L · J', 'Sin día fijo'. */
export function describeDays(days: Weekday[]): string {
  if (days.length === 0) return 'Sin día fijo';
  if (days.length === 7) return 'Todos los días';
  return [...days].sort((a, b) => a - b).map((d) => WEEKDAY_SHORT[d - 1]).join(' · ');
}

/** '4 ejercicios · 14 series' */
export function describeRoutine(r: Pick<Routine, 'exercises'>): string {
  const sets = r.exercises.reduce((n, e) => n + e.sets.length, 0);
  const ex = r.exercises.length;
  return `${ex} ${ex === 1 ? 'ejercicio' : 'ejercicios'} · ${sets} ${sets === 1 ? 'serie' : 'series'}`;
}

/* ---------- Live workout edits (pure; the page saves the result as the draft) ---------- */

const mapExercise = (w: Workout, exId: string, fn: (e: WorkoutExercise) => WorkoutExercise): Workout => ({
  ...w,
  exercises: w.exercises.map((e) => (e.id === exId ? fn(e) : e)),
});

export function patchSet(w: Workout, exId: string, setId: string, patch: Partial<WorkoutSet>): Workout {
  return mapExercise(w, exId, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }));
}

export function addSetTo(w: Workout, exId: string, newId: NewId): Workout {
  return mapExercise(w, exId, (e) => ({ ...e, sets: [...e.sets, nextSet(e, newId)] }));
}

export function removeSet(w: Workout, exId: string, setId: string): Workout {
  return mapExercise(w, exId, (e) => ({ ...e, sets: e.sets.filter((s) => s.id !== setId) }));
}

/** Undo of removeSet: puts the set back at its old position (or last, if the list got shorter). */
export function restoreSet(w: Workout, exId: string, set: WorkoutSet, index: number): Workout {
  return mapExercise(w, exId, (e) => {
    if (e.sets.some((s) => s.id === set.id)) return e;
    const sets = [...e.sets];
    sets.splice(Math.min(index, sets.length), 0, set);
    return { ...e, sets };
  });
}

export function patchExercise(w: Workout, exId: string, patch: Partial<Pick<WorkoutExercise, 'restSec' | 'note'>>): Workout {
  return mapExercise(w, exId, (e) => ({ ...e, ...patch }));
}

/** Adds exercises at the end, each with one empty set. */
export function addExercises(w: Workout, exerciseIds: string[], newId: NewId, restSec: number = DEFAULT_REST_SEC): Workout {
  const added = exerciseIds.map((exerciseId): WorkoutExercise => ({
    id: newId(), exerciseId, restSec, note: '', sets: [{ id: newId(), kind: 'normal', ...emptyValues(), done: false }],
  }));
  return { ...w, exercises: [...w.exercises, ...added] };
}

export function removeExercise(w: Workout, exId: string): Workout {
  return { ...w, exercises: w.exercises.filter((e) => e.id !== exId) };
}

/** Undo of removeExercise: puts the exercise back at its old position. */
export function restoreExercise(w: Workout, exercise: WorkoutExercise, index: number): Workout {
  if (w.exercises.some((e) => e.id === exercise.id)) return w;
  const exercises = [...w.exercises];
  exercises.splice(Math.min(index, exercises.length), 0, exercise);
  return { ...w, exercises };
}

export function moveExercise(w: Workout, index: number, delta: -1 | 1): Workout {
  return { ...w, exercises: move(w.exercises, index, delta) };
}

/** Counts for the live header and the finish screen. */
export function setCounts(w: Workout): { done: number; pending: number } {
  let done = 0;
  let pending = 0;
  for (const e of w.exercises) for (const s of e.sets) if (s.done) done += 1; else pending += 1;
  return { done, pending };
}

/* ---------- Editing a finished workout ---------- */

/** 'HH:MM' local start time of a workout. */
export function startClock(w: Pick<Workout, 'startedAt'>): string {
  const d = new Date(w.startedAt);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Whole minutes from start to end (0 while active). */
export function durationMinutes(w: Pick<Workout, 'startedAt' | 'endedAt'>): number {
  if (!w.endedAt) return 0;
  return Math.max(0, Math.round((Date.parse(w.endedAt) - Date.parse(w.startedAt)) / 60_000));
}

/** Sets day, local start time and length (minutes). */
export function withTimes(w: Workout, day: IsoDay, clock: string, minutes: number): Workout {
  const [y, m, d] = day.split('-').map(Number);
  const [h, mi] = clock.split(':').map(Number);
  const start = new Date(y, m - 1, d, h, mi);
  return { ...w, day, startedAt: start.toISOString(), endedAt: new Date(start.getTime() + minutes * 60_000).toISOString() };
}

/**
 * An edited finished workout as it is saved: every set with its values filled in counts as done,
 * sets missing values are dropped, and exercises left without sets too.
 */
export function cleanEdited(w: Workout, isComplete: (exerciseId: string, s: WorkoutSet) => boolean, now: Date): Workout {
  return {
    ...w,
    updatedAt: now.toISOString(),
    exercises: w.exercises
      .map((e) => ({ ...e, sets: e.sets.filter((s) => isComplete(e.exerciseId, s)).map((s) => ({ ...s, done: true })) }))
      .filter((e) => e.sets.length > 0),
  };
}

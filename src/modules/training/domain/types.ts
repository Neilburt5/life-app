import type { IsoDay, Weekday } from '../../../shared/dates';

/**
 * Units are integers everywhere, like money in cents:
 * weight in grams, distance in metres, time in seconds.
 */

/** How a set is recorded. */
export type LogType = 'weightReps' | 'reps' | 'time' | 'distanceTime';

export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'kettlebell' | 'bodyweight' | 'cardio' | 'other';

export type Muscle =
  | 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps' | 'forearms'
  | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 'core' | 'fullBody' | 'cardio';

export interface Exercise {
  /** Library exercises: 'lib-…' (shipped with the app, not stored). Own exercises: a UUID. */
  id: string;
  name: string;
  muscle: Muscle;
  equipment: Equipment;
  logType: LogType;
}

/** An own exercise, stored in `exercises`. */
export interface CustomExercise extends Exercise {
  /** Hidden from the picker; kept because past workouts use it. */
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

/** 'normal' or a drop set (lighter weight straight after the previous set). Both count for volume and records. */
export type SetKind = 'normal' | 'drop';

/** The values of a set; which ones apply depends on the exercise's LogType. */
export interface SetValues {
  weightG: number | null;
  reps: number | null;
  seconds: number | null;
  meters: number | null;
}

/** A planned set in a routine (orientative targets). */
export interface RoutineSet extends SetValues {
  kind: SetKind;
}

export interface RoutineExercise {
  id: string;
  exerciseId: string;
  /** Rest after each set, seconds. 0 = no timer. */
  restSec: number;
  sets: RoutineSet[];
}

export interface Routine {
  id: string;
  name: string;
  /** Weekdays it is planned for (Hoy proposes it). Empty = not scheduled. */
  days: Weekday[];
  exercises: RoutineExercise[];
  /** Order in the routine list. */
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface WorkoutSet extends SetValues {
  id: string;
  kind: SetKind;
  done: boolean;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  restSec: number;
  note: string;
  sets: WorkoutSet[];
}

/**
 * A workout. 'active' is the live draft (at most one), saved on every change so it survives
 * closing the app. 'done' workouts are the history.
 */
export interface Workout {
  id: string;
  status: 'active' | 'done';
  name: string;
  routineId: string | null;
  /** Local day the workout belongs to. */
  day: IsoDay;
  /** ISO timestamps. Duration = endedAt − startedAt (derived). */
  startedAt: string;
  endedAt: string | null;
  note: string;
  exercises: WorkoutExercise[];
  createdAt: string;
  updatedAt: string;
}

/** One body-weight entry per day; `day` is the key. */
export interface BodyWeight {
  day: IsoDay;
  grams: number;
  updatedAt: string;
}

/** A progress photo: JPEG, long side 1080 px, stored as a Blob. In the backup, a data URL. */
export interface ProgressPhoto {
  id: string;
  day: IsoDay;
  blob: Blob;
  width: number;
  height: number;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

/** A meal: what and when, optional photo, optional kcal and protein (phase 8). */
export interface Meal {
  id: string;
  day: IsoDay;
  /** 'HH:MM' or null. */
  time: string | null;
  type: MealType;
  text: string;
  photo: Blob | null;
  /** Whole kcal, or null when not counted. Rows from before v8 / backup v8 are read as null. */
  kcal: number | null;
  /** Whole grams of protein, or null. */
  proteinG: number | null;
  createdAt: string;
  updatedAt: string;
}

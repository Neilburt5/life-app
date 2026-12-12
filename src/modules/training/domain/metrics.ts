import { addDays, type IsoDay } from '../../../shared/dates';
import type { BodyWeight, LogType, SetValues, Workout, WorkoutSet } from './types';

/** Estimated one-rep max (Epley): w × (1 + reps / 30). One rep = the weight itself. Grams. */
export function epley1RM(weightG: number, reps: number): number {
  if (weightG <= 0 || reps <= 0) return 0;
  if (reps === 1) return weightG;
  return Math.round(weightG * (1 + reps / 30));
}

/** Weight × reps for weighted sets, else 0. Grams. */
export function setVolume(set: SetValues): number {
  return (set.weightG ?? 0) * (set.reps ?? 0);
}

/** Completed sets of a workout (done only). */
export function doneSets(workout: Workout): { exerciseId: string; set: WorkoutSet }[] {
  return workout.exercises.flatMap((e) => e.sets.filter((s) => s.done).map((set) => ({ exerciseId: e.exerciseId, set })));
}

export function workoutVolume(workout: Workout): number {
  return doneSets(workout).reduce((sum, { set }) => sum + setVolume(set), 0);
}

/** Seconds from start to end (or to `now` while active). */
export function workoutSeconds(workout: Workout, now: Date): number {
  const end = workout.endedAt ? Date.parse(workout.endedAt) : now.getTime();
  return Math.max(0, Math.round((end - Date.parse(workout.startedAt)) / 1000));
}

/** Done workouts, newest first (by start time). */
export function history(workouts: Workout[]): Workout[] {
  return workouts.filter((w) => w.status === 'done').sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

/**
 * "Last time": the done sets of the exercise in the most recent finished workout that started
 * before `before` and has at least one done set of it. Empty if never done.
 */
export function lastPerformance(workouts: Workout[], exerciseId: string, before: string): WorkoutSet[] {
  for (const w of history(workouts)) {
    if (w.startedAt >= before) continue;
    const sets = w.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets.filter((s) => s.done));
    if (sets.length > 0) return sets;
  }
  return [];
}

/** Bests of one exercise over a set of sets. Fields that do not apply to the log type stay 0. */
export interface ExerciseBests {
  /** Heaviest weight lifted (g). */
  weightG: number;
  /** Best estimated 1RM (g). */
  oneRmG: number;
  /** Most reps in one set (reps-only exercises, or overall). */
  reps: number;
  /** Longest set (s). */
  seconds: number;
  /** Longest distance (m). */
  meters: number;
  /** For each weight (g): most reps done with it. */
  repsAtWeight: Map<number, number>;
}

export function emptyBests(): ExerciseBests {
  return { weightG: 0, oneRmG: 0, reps: 0, seconds: 0, meters: 0, repsAtWeight: new Map() };
}

export function addToBests(b: ExerciseBests, s: SetValues): void {
  const w = s.weightG ?? 0;
  const r = s.reps ?? 0;
  if (w > 0 && r > 0) {
    b.weightG = Math.max(b.weightG, w);
    b.oneRmG = Math.max(b.oneRmG, epley1RM(w, r));
    b.repsAtWeight.set(w, Math.max(b.repsAtWeight.get(w) ?? 0, r));
  }
  b.reps = Math.max(b.reps, r);
  b.seconds = Math.max(b.seconds, s.seconds ?? 0);
  b.meters = Math.max(b.meters, s.meters ?? 0);
}

/** Bests per exercise over the done sets of the given workouts. */
export function bestsByExercise(workouts: Workout[]): Map<string, ExerciseBests> {
  const out = new Map<string, ExerciseBests>();
  for (const w of workouts) {
    for (const { exerciseId, set } of doneSets(w)) {
      let b = out.get(exerciseId);
      if (!b) out.set(exerciseId, (b = emptyBests()));
      addToBests(b, set);
    }
  }
  return out;
}

export type RecordKind = 'weight' | 'oneRm' | 'repsAtWeight' | 'reps' | 'seconds' | 'meters';

export interface PersonalRecord {
  exerciseId: string;
  kind: RecordKind;
  /** The new value: grams, reps, seconds or metres. */
  value: number;
  /** Previous best (0 if none for that weight). */
  previous: number;
  /** For 'repsAtWeight': the weight (g). */
  weightG?: number;
}

/**
 * Records set by `workout` compared with every other done workout that started before it.
 * An exercise done for the first time sets no records (nothing to beat).
 * Reps at a weight count only for weights already lifted before (a new heavier weight is a weight record).
 */
export function workoutRecords(workout: Workout, workouts: Workout[], logTypeOf: (exerciseId: string) => LogType): PersonalRecord[] {
  const before = bestsByExercise(history(workouts).filter((w) => w.id !== workout.id && w.startedAt < workout.startedAt));
  return recordsAgainst(before, workout, logTypeOf);
}

/** Records of every finished workout (id -> records), in one chronological pass. */
export function recordsByWorkout(workouts: Workout[], logTypeOf: (exerciseId: string) => LogType): Map<string, PersonalRecord[]> {
  const out = new Map<string, PersonalRecord[]>();
  const running = new Map<string, ExerciseBests>();
  for (const w of [...history(workouts)].reverse()) {
    out.set(w.id, recordsAgainst(running, w, logTypeOf));
    for (const { exerciseId, set } of doneSets(w)) {
      let b = running.get(exerciseId);
      if (!b) running.set(exerciseId, (b = emptyBests()));
      addToBests(b, set);
    }
  }
  return out;
}

function recordsAgainst(before: Map<string, ExerciseBests>, workout: Workout, logTypeOf: (exerciseId: string) => LogType): PersonalRecord[] {
  const now = bestsByExercise([{ ...workout, status: 'done' }]);
  const records: PersonalRecord[] = [];
  for (const [exerciseId, cur] of now) {
    const prev = before.get(exerciseId);
    if (!prev) continue;
    const push = (kind: RecordKind, value: number, previous: number) => {
      if (value > previous) records.push({ exerciseId, kind, value, previous });
    };
    switch (logTypeOf(exerciseId)) {
      case 'weightReps':
        push('weight', cur.weightG, prev.weightG);
        push('oneRm', cur.oneRmG, prev.oneRmG);
        for (const [w, r] of cur.repsAtWeight) {
          const old = prev.repsAtWeight.get(w);
          if (old !== undefined && r > old) records.push({ exerciseId, kind: 'repsAtWeight', value: r, previous: old, weightG: w });
        }
        break;
      case 'reps':
        push('reps', cur.reps, prev.reps);
        break;
      case 'time':
        push('seconds', cur.seconds, prev.seconds);
        break;
      case 'distanceTime':
        push('meters', cur.meters, prev.meters);
        break;
    }
  }
  return records;
}

/** One point per workout for the exercise chart: best estimated 1RM and heaviest weight that day. */
export interface ExercisePoint {
  day: IsoDay;
  workoutId: string;
  oneRmG: number;
  weightG: number;
}

export function exerciseProgress(workouts: Workout[], exerciseId: string): ExercisePoint[] {
  const points: ExercisePoint[] = [];
  for (const w of [...history(workouts)].reverse()) {
    const b = emptyBests();
    let any = false;
    for (const e of w.exercises) {
      if (e.exerciseId !== exerciseId) continue;
      for (const s of e.sets) {
        if (!s.done) continue;
        addToBests(b, s);
        any = true;
      }
    }
    if (any && b.weightG > 0) points.push({ day: w.day, workoutId: w.id, oneRmG: b.oneRmG, weightG: b.weightG });
  }
  return points;
}

/** Body weight sorted by day with the average of the entries in the 7 days ending on each day. */
export interface WeightPoint {
  day: IsoDay;
  grams: number;
  avg7G: number;
}

export function bodyWeightSeries(entries: BodyWeight[]): WeightPoint[] {
  const sorted = [...entries].sort((a, b) => a.day.localeCompare(b.day));
  return sorted.map((e, i) => {
    const from = addDays(e.day, -6);
    let sum = 0;
    let n = 0;
    for (let j = i; j >= 0 && sorted[j].day >= from; j -= 1) {
      sum += sorted[j].grams;
      n += 1;
    }
    return { day: e.day, grams: e.grams, avg7G: Math.round(sum / n) };
  });
}

/** Exercises with at least one finished session, most recent first. */
export function exercisesWithHistory(workouts: Workout[]): { exerciseId: string; sessions: number; lastDay: IsoDay }[] {
  const out = new Map<string, { exerciseId: string; sessions: number; lastDay: IsoDay }>();
  for (const w of history(workouts)) {
    const ids = new Set(w.exercises.filter((e) => e.sets.some((s) => s.done)).map((e) => e.exerciseId));
    for (const id of ids) {
      const cur = out.get(id);
      if (cur) cur.sessions += 1;
      else out.set(id, { exerciseId: id, sessions: 1, lastDay: w.day });
    }
  }
  return [...out.values()];
}

export interface WeightSummary {
  last: WeightPoint;
  /** Change of the 7-day average against the last entry at least 30 days older; null without one. */
  change30G: number | null;
}

export function weightSummary(series: WeightPoint[]): WeightSummary | null {
  if (series.length === 0) return null;
  const last = series[series.length - 1];
  const limit = addDays(last.day, -30);
  const old = [...series].reverse().find((p) => p.day <= limit);
  return { last, change30G: old ? last.avg7G - old.avg7G : null };
}

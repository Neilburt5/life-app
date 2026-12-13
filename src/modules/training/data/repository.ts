import { type LifeDatabase, db as defaultDb } from '../../../data/db';
import type { IsoDay } from '../../../shared/dates';
import type { CustomExercise, Meal, ProgressPhoto, Routine, Workout } from '../domain/types';
import type { ExerciseDraft } from '../domain/validation';
import { duplicateRoutine, finishWorkout, hasDoneSets, routineFromWorkout, startWorkout } from '../domain/workout';

const newId = () => crypto.randomUUID();

export type RoutineDraft = Pick<Routine, 'name' | 'days' | 'exercises'>;

/** Whether any workout or routine uses the exercise. */
function usesExercise(item: { exercises: { exerciseId: string }[] }, exerciseId: string): boolean {
  return item.exercises.some((e) => e.exerciseId === exerciseId);
}

export function createTrainingRepository(db: LifeDatabase, clock: () => Date = () => new Date()) {
  const nowIso = () => clock().toISOString();

  return {
    db,

    /* ---------- Own exercises ---------- */

    async saveExercise(draft: ExerciseDraft & { id?: string }): Promise<string> {
      const now = nowIso();
      const data = { name: draft.name.trim(), muscle: draft.muscle, equipment: draft.equipment, logType: draft.logType };
      if (draft.id) {
        const existing = await db.exercises.get(draft.id);
        if (!existing) throw new Error('El ejercicio ya no existe.');
        await db.exercises.put({ ...existing, ...data, updatedAt: now });
        return existing.id;
      }
      const exercise: CustomExercise = { ...data, id: newId(), archived: false, createdAt: now, updatedAt: now };
      await db.exercises.add(exercise);
      return exercise.id;
    },

    async isExerciseUsed(id: string): Promise<boolean> {
      const inWorkouts = await db.workouts.filter((w) => usesExercise(w, id)).count();
      const inRoutines = await db.routines.filter((r) => usesExercise(r, id)).count();
      return inWorkouts + inRoutines > 0;
    },

    /** Deletes an unused own exercise; a used one is archived instead so history keeps its name. */
    async deleteExercise(id: string): Promise<'deleted' | 'archived'> {
      return db.transaction('rw', db.exercises, db.workouts, db.routines, async () => {
        if (await this.isExerciseUsed(id)) {
          await db.exercises.update(id, { archived: true, updatedAt: nowIso() });
          return 'archived' as const;
        }
        await db.exercises.delete(id);
        return 'deleted' as const;
      });
    },

    async setExerciseArchived(id: string, archived: boolean): Promise<void> {
      await db.exercises.update(id, { archived, updatedAt: nowIso() });
    },

    /* ---------- Routines ---------- */

    async saveRoutine(draft: RoutineDraft & { id?: string }): Promise<string> {
      const now = nowIso();
      const data = { name: draft.name.trim(), days: [...draft.days].sort((a, b) => a - b), exercises: draft.exercises };
      if (draft.id) {
        const existing = await db.routines.get(draft.id);
        if (!existing) throw new Error('La rutina ya no existe.');
        await db.routines.put({ ...existing, ...data, updatedAt: now });
        return existing.id;
      }
      const position = await this.nextRoutinePosition();
      const routine: Routine = { ...data, id: newId(), position, createdAt: now, updatedAt: now };
      await db.routines.add(routine);
      return routine.id;
    },

    async nextRoutinePosition(): Promise<number> {
      const all = await db.routines.toArray();
      return all.reduce((max, r) => Math.max(max, r.position), -1) + 1;
    },

    async duplicateRoutine(id: string): Promise<string> {
      return db.transaction('rw', db.routines, async () => {
        const routine = await db.routines.get(id);
        if (!routine) throw new Error('La rutina ya no existe.');
        const copy = duplicateRoutine(routine, await this.nextRoutinePosition(), clock(), newId);
        await db.routines.add(copy);
        return copy.id;
      });
    },

    /** Saves the list order given as ids. */
    async reorderRoutines(ids: string[]): Promise<void> {
      await db.transaction('rw', db.routines, async () => {
        for (const [position, id] of ids.entries()) await db.routines.update(id, { position });
      });
    },

    /** Deleting a routine keeps its workouts (they just lose the link). */
    async deleteRoutine(id: string): Promise<void> {
      await db.transaction('rw', db.routines, db.workouts, async () => {
        await db.workouts.where('routineId').equals(id).modify({ routineId: null });
        await db.routines.delete(id);
      });
    },

    /* ---------- Workouts ---------- */

    /** The live draft. A restore can bring a second one: the most recently started wins. */
    async getActiveWorkout(): Promise<Workout | undefined> {
      const active = await db.workouts.where('status').equals('active').toArray();
      return active.sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
    },

    /** Starts a live workout, unless one is already running (then returns that one). */
    async startWorkout(routineId: string | null): Promise<string> {
      return db.transaction('rw', db.workouts, db.routines, async () => {
        const active = await this.getActiveWorkout();
        if (active) return active.id;
        const routine = routineId ? ((await db.routines.get(routineId)) ?? null) : null;
        const workout = startWorkout(routine, clock(), newId);
        await db.workouts.add(workout);
        return workout.id;
      });
    },

    /** Saves the live draft (called on every change). */
    async saveDraft(workout: Workout): Promise<void> {
      await db.workouts.put({ ...workout, updatedAt: nowIso() });
    },

    /**
     * Finishes the live workout: keeps done sets only. With nothing done, the draft is discarded.
     * Optionally updates its routine with what was done. Returns the saved workout, or null if discarded.
     */
    async finishWorkout(workout: Workout, updateRoutine: boolean): Promise<Workout | null> {
      return db.transaction('rw', db.workouts, db.routines, async () => {
        if (!hasDoneSets(workout)) {
          await db.workouts.delete(workout.id);
          return null;
        }
        const done = finishWorkout(workout, clock());
        await db.workouts.put(done);
        if (updateRoutine && done.routineId) {
          const routine = await db.routines.get(done.routineId);
          if (routine) await db.routines.put(routineFromWorkout(routine, done, clock()));
        }
        return done;
      });
    },

    async discardWorkout(id: string): Promise<void> {
      await db.workouts.delete(id);
    },

    /** Saves an edited finished workout. */
    async saveWorkout(workout: Workout): Promise<void> {
      await db.workouts.put({ ...workout, updatedAt: nowIso() });
    },

    async deleteWorkout(id: string): Promise<void> {
      await db.workouts.delete(id);
    },

    /* ---------- Body weight ---------- */

    /** One entry per day: a second one on the same day replaces it. */
    async setBodyWeight(day: IsoDay, grams: number): Promise<void> {
      await db.bodyWeights.put({ day, grams, updatedAt: nowIso() });
    },

    async deleteBodyWeight(day: IsoDay): Promise<void> {
      await db.bodyWeights.delete(day);
    },

    /* ---------- Progress photos ---------- */

    async addPhoto(photo: Pick<ProgressPhoto, 'day' | 'blob' | 'width' | 'height' | 'note'>): Promise<string> {
      const now = nowIso();
      const id = newId();
      await db.progressPhotos.add({ ...photo, id, createdAt: now, updatedAt: now });
      return id;
    },

    async updatePhoto(id: string, patch: Partial<Pick<ProgressPhoto, 'day' | 'note'>>): Promise<void> {
      await db.progressPhotos.update(id, { ...patch, updatedAt: nowIso() });
    },

    async deletePhoto(id: string): Promise<void> {
      await db.progressPhotos.delete(id);
    },

    /* ---------- Meals ---------- */

    async saveMeal(draft: Pick<Meal, 'day' | 'time' | 'type' | 'text' | 'photo'> & Partial<Pick<Meal, 'kcal' | 'proteinG'>> & { id?: string }): Promise<string> {
      const now = nowIso();
      const data = {
        day: draft.day, time: draft.time, type: draft.type, text: draft.text.trim(), photo: draft.photo,
        kcal: draft.kcal ?? null, proteinG: draft.proteinG ?? null,
      };
      if (draft.id) {
        const existing = await db.meals.get(draft.id);
        if (!existing) throw new Error('La comida ya no existe.');
        await db.meals.put({ ...existing, ...data, updatedAt: now });
        return existing.id;
      }
      const id = newId();
      await db.meals.add({ ...data, id, createdAt: now, updatedAt: now });
      return id;
    },

    async deleteMeal(id: string): Promise<void> {
      await db.meals.delete(id);
    },
  };
}

export type TrainingRepository = ReturnType<typeof createTrainingRepository>;
export const trainingRepo = createTrainingRepository(defaultDb);

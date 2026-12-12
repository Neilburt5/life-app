import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildBackup, parseBackup } from '../../src/data/backupFormat';
import { exportTables, importTables } from '../../src/data/backupStore';
import { LifeDatabase } from '../../src/data/db';
import { allTableSpecs } from '../../src/data/modules';
import { createTrainingRepository, type TrainingRepository } from '../../src/modules/training/data/repository';
import { validateBodyWeight, validateExercise, validateRoutine } from '../../src/modules/training/domain/validation';
import { routine } from './factories';

let repo: TrainingRepository;
let clockNow = new Date('2026-12-14T17:00:00.000Z');
let counter = 0;
const freshDb = () => new LifeDatabase(`training-test-${++counter}-${Math.random()}`);

beforeEach(() => {
  clockNow = new Date('2026-12-14T17:00:00.000Z');
  repo = createTrainingRepository(freshDb(), () => clockNow);
});

const routineDraft = () => {
  const r = routine();
  return { name: ' Pecho ', days: [4, 1] as (1 | 4)[], exercises: r.exercises };
};

describe('training repository', () => {
  it('saves routines with sorted days, positions and duplicates', async () => {
    const id = await repo.saveRoutine(routineDraft());
    const copyId = await repo.duplicateRoutine(id);
    const [a, b] = [await repo.db.routines.get(id), await repo.db.routines.get(copyId)];
    expect(a).toMatchObject({ name: 'Pecho', days: [1, 4], position: 0 });
    expect(b).toMatchObject({ name: 'Pecho (copia)', position: 1 });
    await repo.reorderRoutines([copyId, id]);
    expect((await repo.db.routines.get(id))?.position).toBe(1);
  });

  it('keeps one live workout, survives as a draft and finishes', async () => {
    const routineId = await repo.saveRoutine(routineDraft());
    const id = await repo.startWorkout(routineId);
    expect(await repo.startWorkout(null)).toBe(id);

    const draft = (await repo.getActiveWorkout())!;
    draft.exercises[0].sets[0] = { ...draft.exercises[0].sets[0], weightG: 65000, done: true };
    await repo.saveDraft(draft);
    expect((await repo.getActiveWorkout())?.exercises[0].sets[0].done).toBe(true);

    clockNow = new Date('2026-12-14T18:10:00.000Z');
    const done = await repo.finishWorkout((await repo.getActiveWorkout())!, true);
    expect(done).toMatchObject({ status: 'done', endedAt: '2026-12-14T18:10:00.000Z' });
    expect(done?.exercises[0].sets).toHaveLength(1);
    expect(await repo.getActiveWorkout()).toBeUndefined();
    // routine updated: only the done set, with the new weight
    expect((await repo.db.routines.get(routineId))?.exercises[0].sets).toEqual([
      { kind: 'normal', weightG: 65000, reps: 8, seconds: null, meters: null },
    ]);
  });

  it('discards a finished workout with nothing done', async () => {
    await repo.startWorkout(null);
    expect(await repo.finishWorkout((await repo.getActiveWorkout())!, false)).toBeNull();
    expect(await repo.db.workouts.count()).toBe(0);
  });

  it('deleting a routine keeps its workouts', async () => {
    const routineId = await repo.saveRoutine(routineDraft());
    const id = await repo.startWorkout(routineId);
    await repo.deleteRoutine(routineId);
    expect((await repo.db.workouts.get(id))?.routineId).toBeNull();
  });

  it('archives a used own exercise instead of deleting it', async () => {
    const used = await repo.saveExercise({ name: 'Press Landmine', muscle: 'chest', equipment: 'barbell', logType: 'weightReps' });
    const unused = await repo.saveExercise({ name: 'Otro', muscle: 'core', equipment: 'other', logType: 'time' });
    await repo.saveRoutine({ name: 'R', days: [], exercises: [{ id: 'x', exerciseId: used, restSec: 60, sets: [] }] });
    expect(await repo.deleteExercise(used)).toBe('archived');
    expect(await repo.deleteExercise(unused)).toBe('deleted');
    expect((await repo.db.exercises.get(used))?.archived).toBe(true);
    expect(await repo.db.exercises.get(unused)).toBeUndefined();
  });

  it('keeps one body weight per day', async () => {
    await repo.setBodyWeight('2026-12-14', 73000);
    await repo.setBodyWeight('2026-12-14', 72500);
    expect(await repo.db.bodyWeights.toArray()).toMatchObject([{ day: '2026-12-14', grams: 72500 }]);
  });

  it('round-trips through the global backup and restores only what is missing', async () => {
    await repo.saveExercise({ name: 'Mío', muscle: 'back', equipment: 'cable', logType: 'weightReps' });
    const routineId = await repo.saveRoutine(routineDraft());
    await repo.startWorkout(routineId);
    const w = (await repo.getActiveWorkout())!;
    w.exercises[0].sets[0].done = true;
    await repo.finishWorkout(w, false);
    await repo.setBodyWeight('2026-12-14', 72500);

    const specs = allTableSpecs();
    const text = JSON.stringify(buildBackup(await exportTables(repo.db, specs)));
    const parsed = parseBackup(text, specs);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const other = createTrainingRepository(freshDb());
    await other.setBodyWeight('2026-12-14', 80000);
    await importTables(other.db, specs, parsed.tables);
    expect(await other.db.exercises.count()).toBe(1);
    expect(await other.db.routines.count()).toBe(1);
    expect(await other.db.workouts.count()).toBe(1);
    // local entry for the same day is kept
    expect((await other.db.bodyWeights.get('2026-12-14'))?.grams).toBe(80000);
  });

  it('rejects damaged training rows', () => {
    const text = JSON.stringify({ app: 'life-app', schemaVersion: 4, exportedAt: 'x', tables: { workouts: [{ id: 'w' }] } });
    expect(parseBackup(text, allTableSpecs())).toMatchObject({ ok: false });
  });
});

describe('training validation', () => {
  it('checks exercise names, routines and body weight', () => {
    expect(validateExercise({ name: ' ', muscle: 'chest', equipment: 'barbell', logType: 'weightReps' })).toHaveLength(1);
    expect(validateExercise({ name: 'press banca', muscle: 'chest', equipment: 'barbell', logType: 'weightReps' }, ['Press banca'])).toEqual(['Ya hay un ejercicio con ese nombre.']);
    expect(validateRoutine({ name: 'R', exercises: [] })).toEqual(['Añade al menos un ejercicio.']);
    expect(validateBodyWeight(null)).toHaveLength(1);
    expect(validateBodyWeight(10_000)).toHaveLength(1);
    expect(validateBodyWeight(72_500)).toEqual([]);
  });
});

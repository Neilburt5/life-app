import { describe, expect, it } from 'vitest';
import { LIBRARY, searchExercises } from '../../src/modules/training/domain/catalog';
import { describeRecord } from '../../src/modules/training/domain/describe';
import { describeSet, isSetComplete, setNumbers } from '../../src/modules/training/domain/sets';
import {
  addExercises, addSetTo, cleanEdited, duplicateRoutine, durationMinutes, finishWorkout, hasDoneSets, move, moveExercise, nextSet, patchExercise, patchSet,
  removeExercise, removeSet, restoreExercise, restoreSet, routineFromWorkout, routinesForDay, setCounts, startClock, startWorkout, withTimes,
} from '../../src/modules/training/domain/workout';
import { exercise, routine, set, workout } from './factories';

let n = 0;
const newId = () => `id${++n}`;

describe('library', () => {
  it('has about 100 exercises with unique ids and names', () => {
    expect(LIBRARY.length).toBeGreaterThanOrEqual(95);
    expect(new Set(LIBRARY.map((e) => e.id)).size).toBe(LIBRARY.length);
    expect(new Set(LIBRARY.map((e) => e.name.toLowerCase())).size).toBe(LIBRARY.length);
    expect(LIBRARY.every((e) => e.id.startsWith('lib-'))).toBe(true);
  });

  it('searches ignoring accents and case, by every word', () => {
    expect(searchExercises(LIBRARY, 'extensión TRICEPS').map((e) => e.name)).toEqual([
      'Extensión de tríceps con cuerda', 'Extensión de tríceps en polea', 'Extensión de tríceps sobre la cabeza',
    ]);
    expect(searchExercises(LIBRARY, 'PRESS', 'shoulders').every((e) => e.muscle === 'shoulders')).toBe(true);
    expect(searchExercises(LIBRARY, 'xyz')).toEqual([]);
  });
});

describe('schedule', () => {
  it('lists the routines planned for a weekday, in list order', () => {
    const legs = routine({ name: 'Pierna', days: [1, 4], position: 2 });
    const push = routine({ name: 'Empuje', days: [1], position: 1 });
    const pull = routine({ name: 'Tirón', days: [2], position: 0 });
    // 2026-12-14 is a Monday
    expect(routinesForDay([legs, push, pull], '2026-12-14').map((r) => r.name)).toEqual(['Empuje', 'Pierna']);
    expect(routinesForDay([legs, push, pull], '2026-12-17').map((r) => r.name)).toEqual(['Pierna']);
    expect(routinesForDay([legs, push, pull], '2026-12-20')).toEqual([]);
  });
});

describe('live workout', () => {
  const now = new Date('2026-12-14T17:30:00.000Z');

  it('starts from a routine with its targets as pending sets', () => {
    const r = routine();
    const w = startWorkout(r, now, newId);
    expect(w).toMatchObject({ status: 'active', name: 'Pecho', routineId: r.id, day: '2026-12-14', startedAt: now.toISOString(), endedAt: null });
    expect(w.exercises[0]).toMatchObject({ exerciseId: 'lib-press-banca', restSec: 120 });
    expect(w.exercises[0].sets.map((s) => [s.kind, s.weightG, s.reps, s.done])).toEqual([['normal', 60000, 8, false], ['drop', 40000, 10, false]]);
  });

  it('starts empty', () => {
    expect(startWorkout(null, now, newId)).toMatchObject({ name: 'Entreno', routineId: null, exercises: [] });
  });

  it('uses the local day (late at night in Madrid)', () => {
    expect(startWorkout(null, new Date('2026-12-14T23:30:00.000Z'), newId).day).toBe('2026-12-15');
  });

  it('copies the previous set into a new one', () => {
    const e = exercise('lib-press-banca', [set(60, 8)]);
    expect(nextSet(e, newId, 'drop')).toMatchObject({ kind: 'drop', weightG: 60000, reps: 8, done: false });
    expect(nextSet(exercise('x', []), newId)).toMatchObject({ weightG: null, reps: null, done: false });
  });

  it('finishing keeps only done sets and drops empty exercises', () => {
    const w = workout('2026-12-14', [
      exercise('a', [set(60, 8), set(60, 8, { done: false })]),
      exercise('b', [set(10, 10, { done: false })]),
    ], { status: 'active', endedAt: null });
    expect(hasDoneSets(w)).toBe(true);
    const done = finishWorkout(w, now);
    expect(done.status).toBe('done');
    expect(done.endedAt).toBe(now.toISOString());
    expect(done.exercises.map((e) => [e.exerciseId, e.sets.length])).toEqual([['a', 1]]);
    expect(hasDoneSets(workout('2026-12-14', [exercise('b', [set(1, 1, { done: false })])]))).toBe(false);
  });

  it('updates the routine with what was done', () => {
    const r = routine({ days: [1] });
    const w = workout('2026-12-14', [
      exercise('lib-sentadilla', [set(100, 5)], { restSec: 180 }),
      exercise('lib-press-banca', [set(62.5, 8), set(42.5, 10, { kind: 'drop' }), set(1, 1, { done: false })]),
    ]);
    const updated = routineFromWorkout(r, w, now);
    expect(updated).toMatchObject({ id: r.id, name: r.name, days: [1], updatedAt: now.toISOString() });
    expect(updated.exercises.map((e) => [e.exerciseId, e.restSec, e.sets.map((s) => [s.kind, s.weightG, s.reps])])).toEqual([
      ['lib-sentadilla', 180, [['normal', 100000, 5]]],
      ['lib-press-banca', 90, [['normal', 62500, 8], ['drop', 42500, 10]]],
    ]);
  });
});

describe('routines', () => {
  it('duplicates with new ids and a "(copia)" name', () => {
    const r = routine();
    const copy = duplicateRoutine(r, 5, new Date('2026-12-14T00:00:00.000Z'), newId);
    expect(copy.id).not.toBe(r.id);
    expect(copy).toMatchObject({ name: 'Pecho (copia)', position: 5 });
    expect(copy.exercises[0].id).not.toBe(r.exercises[0].id);
    expect(copy.exercises[0].sets).toEqual(r.exercises[0].sets);
    expect(copy.exercises[0].sets).not.toBe(r.exercises[0].sets);
  });

  it('moves items up and down within bounds', () => {
    expect(move(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c']);
    expect(move(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'c', 'b']);
    const same = ['a', 'b'];
    expect(move(same, 0, -1)).toBe(same);
    expect(move(same, 1, 1)).toBe(same);
  });
});

describe('live edits', () => {
  const base = () => workout('2026-12-14', [exercise('a', [set(60, 8, { done: false })]), exercise('b', [])], { status: 'active', endedAt: null });

  it('patches, adds and removes sets without touching other exercises', () => {
    let w = base();
    const [a, b] = w.exercises;
    w = patchSet(w, a.id, a.sets[0].id, { done: true, reps: 9 });
    expect(w.exercises[0].sets[0]).toMatchObject({ done: true, reps: 9, weightG: 60000 });
    w = addSetTo(w, a.id, newId);
    expect(w.exercises[0].sets[1]).toMatchObject({ weightG: 60000, reps: 9, done: false });
    w = removeSet(w, a.id, a.sets[0].id);
    expect(w.exercises[0].sets).toHaveLength(1);
    expect(w.exercises[1]).toBe(b);
    expect(setCounts(w)).toEqual({ done: 0, pending: 1 });
  });

  it('adds, moves and removes exercises', () => {
    let w = addExercises(base(), ['c'], newId, 60);
    expect(w.exercises.map((e) => e.exerciseId)).toEqual(['a', 'b', 'c']);
    expect(w.exercises[2]).toMatchObject({ restSec: 60, sets: [{ kind: 'normal', weightG: null, done: false }] });
    w = moveExercise(w, 2, -1);
    expect(w.exercises.map((e) => e.exerciseId)).toEqual(['a', 'c', 'b']);
    w = patchExercise(w, w.exercises[0].id, { restSec: 180 });
    expect(w.exercises[0].restSec).toBe(180);
    w = removeExercise(w, w.exercises[1].id);
    expect(w.exercises.map((e) => e.exerciseId)).toEqual(['a', 'b']);
  });

  it('undoes a removed set or exercise at its old position, once', () => {
    let w = addSetTo(base(), base().exercises[0].id, newId);
    const a = w.exercises[0];
    const first = a.sets[0];
    w = removeSet(w, a.id, first.id);
    w = restoreSet(w, a.id, first, 0);
    expect(w.exercises[0].sets.map((s) => s.id)).toEqual(a.sets.map((s) => s.id));
    expect(restoreSet(w, a.id, first, 0)).toEqual(w);
    const b = w.exercises[1];
    w = restoreExercise(removeExercise(w, b.id), b, 1);
    expect(w.exercises.map((e) => e.exerciseId)).toEqual(['a', 'b']);
    expect(restoreExercise(w, b, 0)).toEqual(w);
  });
});

describe('record text', () => {
  it('describes each record kind', () => {
    expect(describeRecord({ exerciseId: 'x', kind: 'weight', value: 82500, previous: 80000 })).toBe('Peso máximo: 82,5 kg (antes 80)');
    expect(describeRecord({ exerciseId: 'x', kind: 'repsAtWeight', value: 9, previous: 8, weightG: 70000 })).toBe('9 reps con 70 kg (antes 8)');
    expect(describeRecord({ exerciseId: 'x', kind: 'seconds', value: 75, previous: 60 })).toBe('Más tiempo: 1:15 (antes 1:00)');
  });
});

describe('set helpers', () => {
  it('numbers sets, describes them and checks completeness', () => {
    expect(setNumbers([{ kind: 'normal' }, { kind: 'drop' }, { kind: 'normal' }, { kind: 'drop' }])).toEqual([1, 1, 2, 2]);
    expect(describeSet('weightReps', { weightG: 60000, reps: 8, seconds: null, meters: null })).toBe('60 × 8');
    expect(describeSet('distanceTime', { weightG: null, reps: null, seconds: 1500, meters: 5200 })).toBe('5,2 km · 25:00');
    expect(isSetComplete('weightReps', { weightG: 0, reps: 10, seconds: null, meters: null })).toBe(true);
    expect(isSetComplete('weightReps', { weightG: 60000, reps: null, seconds: null, meters: null })).toBe(false);
    expect(isSetComplete('time', { weightG: null, reps: null, seconds: 0, meters: null })).toBe(false);
  });
});

describe('estimated 1RM text', () => {
  it('rounds to 0,1 kg', () => {
    expect(describeRecord({ exerciseId: 'x', kind: 'oneRm', value: 82_333, previous: 76_000 })).toBe('1RM estimado: 82,3 kg (antes 76)');
  });
});

describe('editing a finished workout', () => {
  it('reads and sets local start time and length (Madrid, across DST)', () => {
    const w = workout('2026-10-24', [], { startedAt: '2026-10-24T16:30:00.000Z', endedAt: '2026-10-24T17:45:00.000Z' });
    expect(startClock(w)).toBe('18:30');
    expect(durationMinutes(w)).toBe(75);
    const moved = withTimes(w, '2026-10-25', '18:30', 60);
    expect(moved).toMatchObject({ day: '2026-10-25', startedAt: '2026-10-25T17:30:00.000Z', endedAt: '2026-10-25T18:30:00.000Z' });
    expect(startClock(moved)).toBe('18:30');
  });

  it('keeps complete sets as done and drops the rest', () => {
    const w = workout('2026-12-14', [
      exercise('a', [set(60, 8), { ...set(60, 8), reps: null, done: false }, set(50, 10, { done: false })]),
      exercise('b', [{ ...set(1, 1), weightG: null, reps: null }]),
    ]);
    const cleaned = cleanEdited(w, (_, s) => isSetComplete('weightReps', s), new Date('2026-12-15T10:00:00.000Z'));
    expect(cleaned.exercises.map((e) => [e.exerciseId, e.sets.map((s) => [s.reps, s.done])])).toEqual([['a', [[8, true], [10, true]]]]);
    expect(cleaned.updatedAt).toBe('2026-12-15T10:00:00.000Z');
  });
});

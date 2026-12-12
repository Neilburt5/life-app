import { describe, expect, it } from 'vitest';
import { LIBRARY, searchExercises } from '../../src/modules/training/domain/catalog';
import {
  duplicateRoutine, finishWorkout, hasDoneSets, move, nextSet, routineFromWorkout, routinesForDay, startWorkout,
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

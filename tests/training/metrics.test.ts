import { describe, expect, it } from 'vitest';
import { LIBRARY } from '../../src/modules/training/domain/catalog';
import {
  bodyWeightSeries, epley1RM, exerciseProgress, exercisesWithHistory, lastPerformance, recordsByWorkout, weightSummary, workoutRecords, workoutSeconds, workoutVolume,
} from '../../src/modules/training/domain/metrics';
import type { LogType } from '../../src/modules/training/domain/types';
import { exercise, set, workout } from './factories';

const logTypeOf = (id: string): LogType => LIBRARY.find((e) => e.id === id)?.logType ?? 'weightReps';
const BENCH = 'lib-press-banca';

describe('epley 1RM', () => {
  it('estimates the one-rep max', () => {
    expect(epley1RM(100_000, 10)).toBe(133_333);
    expect(epley1RM(100_000, 1)).toBe(100_000);
    expect(epley1RM(0, 10)).toBe(0);
    expect(epley1RM(50_000, 0)).toBe(0);
  });
});

describe('volume and duration', () => {
  it('sums weight × reps of done sets, drop sets included', () => {
    const w = workout('2026-12-01', [
      exercise(BENCH, [set(60, 8), set(40, 10, { kind: 'drop' }), set(60, 8, { done: false })]),
      exercise('lib-dominadas', [set(0, 10, { weightG: null })]),
    ]);
    expect(workoutVolume(w)).toBe(60_000 * 8 + 40_000 * 10);
  });

  it('measures the duration, live workouts against now', () => {
    expect(workoutSeconds(workout('2026-12-01', []), new Date())).toBe(65 * 60);
    const live = workout('2026-12-01', [], { status: 'active', endedAt: null });
    expect(workoutSeconds(live, new Date('2026-12-01T18:30:00.000Z'))).toBe(30 * 60);
  });
});

describe('last performance', () => {
  it('returns the done sets of the most recent earlier workout with the exercise', () => {
    const old = workout('2026-11-01', [exercise(BENCH, [set(50, 10)])]);
    const recent = workout('2026-11-20', [exercise(BENCH, [set(55, 8), set(55, 7), set(60, 1, { done: false })])]);
    const other = workout('2026-11-25', [exercise('lib-sentadilla', [set(80, 5)])]);
    const all = [old, recent, other];
    const sets = lastPerformance(all, BENCH, '2026-12-01T00:00:00.000Z');
    expect(sets.map((s) => [s.weightG, s.reps])).toEqual([[55_000, 8], [55_000, 7]]);
    expect(lastPerformance(all, BENCH, '2026-11-15T00:00:00.000Z').map((s) => s.reps)).toEqual([10]);
    expect(lastPerformance(all, 'lib-curl-barra', '2026-12-01T00:00:00.000Z')).toEqual([]);
  });

  it('ignores the live draft', () => {
    const draft = workout('2026-12-01', [exercise(BENCH, [set(70, 5)])], { status: 'active', startedAt: '2026-11-30T10:00:00.000Z' });
    expect(lastPerformance([draft], BENCH, '2026-12-02T00:00:00.000Z')).toEqual([]);
  });
});

describe('records', () => {
  const before = workout('2026-11-01', [
    exercise(BENCH, [set(80, 5), set(70, 8)]),
    exercise('lib-dominadas', [set(0, 10, { weightG: null })]),
    exercise('lib-plancha', [{ ...set(0, 0), weightG: null, reps: null, seconds: 60 }]),
  ]);

  it('finds heavier weight, better 1RM and more reps at a known weight', () => {
    const w = workout('2026-12-01', [exercise(BENCH, [set(82.5, 3), set(70, 9)])]);
    const recs = workoutRecords(w, [before, w], logTypeOf);
    expect(recs).toEqual([
      { exerciseId: BENCH, kind: 'weight', value: 82_500, previous: 80_000 },
      // 70 kg × 9 = 91 kg estimated vs 80 × 5 = 93,3 kg: no 1RM record
      { exerciseId: BENCH, kind: 'repsAtWeight', value: 9, previous: 8, weightG: 70_000 },
    ]);
  });

  it('gives no records for a first time or for equal values', () => {
    const w = workout('2026-12-01', [exercise(BENCH, [set(80, 5)]), exercise('lib-curl-barra', [set(30, 10)])]);
    expect(workoutRecords(w, [before, w], logTypeOf)).toEqual([]);
  });

  it('counts drop sets and uses reps or time for other log types', () => {
    const w = workout('2026-12-01', [
      exercise(BENCH, [set(70, 10, { kind: 'drop' })]),
      exercise('lib-dominadas', [set(0, 12, { weightG: null })]),
      exercise('lib-plancha', [{ ...set(0, 0), weightG: null, reps: null, seconds: 75 }]),
    ]);
    const kinds = workoutRecords(w, [before, w], logTypeOf).map((r) => `${r.exerciseId}:${r.kind}`);
    expect(kinds).toEqual([`${BENCH}:repsAtWeight`, 'lib-dominadas:reps', 'lib-plancha:seconds']);
  });

  it('only compares with earlier workouts (editing an old one)', () => {
    const later = workout('2026-12-10', [exercise(BENCH, [set(100, 1)])]);
    const w = workout('2026-12-01', [exercise(BENCH, [set(85, 1)])]);
    expect(workoutRecords(w, [before, w, later], logTypeOf).map((r) => r.kind)).toContain('weight');
  });
});

describe('progress', () => {
  it('gives one point per workout, oldest first', () => {
    const a = workout('2026-11-01', [exercise(BENCH, [set(80, 5), set(60, 12)])]);
    const b = workout('2026-11-08', [exercise(BENCH, [set(85, 3)])]);
    const c = workout('2026-11-09', [exercise('lib-sentadilla', [set(100, 5)])]);
    expect(exerciseProgress([b, c, a], BENCH)).toEqual([
      { day: '2026-11-01', workoutId: a.id, oneRmG: 93_333, weightG: 80_000 },
      { day: '2026-11-08', workoutId: b.id, oneRmG: 93_500, weightG: 85_000 },
    ]);
  });

  it('averages body weight over the 7 days ending on each entry', () => {
    const series = bodyWeightSeries([
      { day: '2026-12-08', grams: 72_000, updatedAt: '' },
      { day: '2026-12-01', grams: 74_000, updatedAt: '' },
      { day: '2026-12-02', grams: 73_000, updatedAt: '' },
      { day: '2026-12-07', grams: 73_000, updatedAt: '' },
    ]);
    expect(series.map((p) => [p.day, p.avg7G])).toEqual([
      ['2026-12-01', 74_000],
      ['2026-12-02', 73_500],
      ['2026-12-07', 73_333],
      ['2026-12-08', 72_667],
    ]);
  });
});

describe('records of the whole history', () => {
  it('matches the one-workout computation for every workout', () => {
    const ws = [
      workout('2026-11-01', [exercise(BENCH, [set(80, 5)])]),
      workout('2026-11-08', [exercise(BENCH, [set(82.5, 5)]), exercise('lib-dominadas', [set(0, 10, { weightG: null })])]),
      workout('2026-11-15', [exercise(BENCH, [set(80, 8)]), exercise('lib-dominadas', [set(0, 12, { weightG: null })])]),
      workout('2026-11-20', [exercise(BENCH, [set(90, 1)])], { status: 'active', endedAt: null }),
    ];
    const all = recordsByWorkout(ws, logTypeOf);
    expect(all.has(ws[3].id)).toBe(false);
    for (const w of ws.slice(0, 3)) expect(all.get(w.id)).toEqual(workoutRecords(w, ws, logTypeOf));
    expect(all.get(ws[0].id)).toEqual([]);
    expect(all.get(ws[2].id)?.map((r) => r.kind)).toEqual(['oneRm', 'repsAtWeight', 'reps']);
  });
});

describe('progress lists', () => {
  it('lists exercises with history, most recent first', () => {
    const ws = [
      workout('2026-11-01', [exercise(BENCH, [set(80, 5)]), exercise('lib-remo-barra', [set(60, 8, { done: false })])]),
      workout('2026-11-08', [exercise('lib-sentadilla', [set(100, 5)]), exercise(BENCH, [set(80, 5)])]),
    ];
    expect(exercisesWithHistory(ws)).toEqual([
      { exerciseId: 'lib-sentadilla', sessions: 1, lastDay: '2026-11-08' },
      { exerciseId: BENCH, sessions: 2, lastDay: '2026-11-08' },
    ]);
  });

  it('summarises body weight against 30 days before', () => {
    const series = bodyWeightSeries([
      { day: '2026-11-01', grams: 75_000, updatedAt: '' },
      { day: '2026-11-20', grams: 74_000, updatedAt: '' },
      { day: '2026-12-05', grams: 73_000, updatedAt: '' },
    ]);
    expect(weightSummary(series)).toMatchObject({ last: { day: '2026-12-05', avg7G: 73_000 }, change30G: -2_000 });
    expect(weightSummary(series.slice(1))?.change30G).toBeNull();
    expect(weightSummary([])).toBeNull();
  });
});

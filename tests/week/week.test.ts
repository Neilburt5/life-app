import { describe, expect, it } from 'vitest';
import { completionCounts } from '../../src/modules/habits/domain/stats';
import { trendOf, weekSummary, type WeekInput } from '../../src/modules/week/domain/week';
import { tx } from '../finance/factories';
import { habit, values } from '../habits/factories';
import { exercise, routine, set, workout } from '../training/factories';

// Thursday 17 Dec 2026; the week runs Mon 14 – Sun 20, the week before Mon 7 – Sun 13.
const TODAY = '2026-12-17';

function input(over: Partial<WeekInput> = {}): WeekInput {
  return {
    today: TODAY, habits: [], habitValues: new Map(), workouts: [], routines: [],
    muscleOf: () => 'chest', logTypeOf: () => 'weightReps', meals: [], weighIns: [], completeKcal: new Map(),
    healthDays: [], transactions: [], reviewLogs: [], guitarSessions: [], ...over,
  };
}

const health = (day: string, steps: number | null, sleepMin: number | null = null) => ({ day, steps, sleepMin, restingHr: null, activeKcal: null, importedAt: '' });
const meal = (day: string, kcal: number | null, proteinG: number | null = null) => ({ day, kcal, proteinG });

describe('Tu semana', () => {
  it('hides every block without data', () => {
    const w = weekSummary(input(), TODAY);
    expect(w).toMatchObject({ monday: '2026-12-14', sunday: '2026-12-20', isCurrent: true });
    for (const b of [w.now, w.before]) {
      expect([b.habits, b.training, b.nutrition, b.health, b.finance, b.chinese]).toEqual([null, null, null, null, null, null]);
    }
  });

  it('compares the current week up to today with the same days of the week before', () => {
    const h = habit({ startDate: '2026-12-01' });
    const w = weekSummary(input({
      habits: [h],
      // Missed Wednesday; today still pending (does not count yet).
      habitValues: new Map([[h.id, values('2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-14', '2026-12-15')]]),
      transactions: [
        tx({ date: '2026-12-15', amount: 1000 }), tx({ date: '2026-12-16', type: 'income', amount: 5000 }),
        tx({ date: '2026-12-16', type: 'transfer', amount: 9999 }),
        tx({ date: '2026-12-08', amount: 2000 }), tx({ date: '2026-12-12', amount: 7000 }), // Saturday: after the stretch
      ],
      reviewLogs: [{ day: '2026-12-16' }, { day: '2026-12-17' }, { day: '2026-12-17' }, { day: '2026-12-09' }],
      healthDays: [health('2026-12-14', 8000, 420), health('2026-12-15', 10000, 400), health('2026-12-08', 6000)],
      meals: [meal('2026-12-14', 2000, 120), meal('2026-12-14', 500, 30), meal('2026-12-15', 2100, null), meal('2026-12-15', null, 20)],
      weighIns: [{ day: '2026-12-07', grams: 80000 }, { day: '2026-12-15', grams: 79000 }],
    }), TODAY);
    expect([w.now.from, w.now.to, w.before.from, w.before.to]).toEqual(['2026-12-14', '2026-12-17', '2026-12-07', '2026-12-10']);
    expect(w.now.habits).toEqual({ rate: 2 / 3, done: 2, expected: 3 });
    expect(w.before.habits?.rate).toBe(1);
    expect(w.now.finance).toEqual({ income: 5000, expense: 1000, net: 4000, count: 3 });
    expect(w.before.finance).toEqual({ income: 0, expense: 2000, net: -2000, count: 1 });
    expect(w.now.chinese).toEqual({ reviews: 3, days: 2, streak: 2 });
    expect(w.before.chinese).toEqual({ reviews: 1, days: 1, streak: 1 });
    expect(w.now.health).toEqual({ steps: { value: 9000, days: 2 }, sleepMin: { value: 410, days: 2 } });
    expect(w.before.health).toEqual({ steps: { value: 6000, days: 1 }, sleepMin: null });
    expect(w.now.nutrition).toMatchObject({ avgKcal: 2300, kcalDays: 2, avgProteinG: 85, maintenance: null });
    expect(w.now.nutrition!.trendChangeG).toBeLessThan(0);
    // Only a weigh-in that week: the block still shows (weight trend).
    expect(w.before.nutrition).toMatchObject({ avgKcal: null, avgProteinG: null, trendG: 80000, trendChangeG: null });
  });

  it('training: done vs planned, sets per muscle and records', () => {
    const muscles: Record<string, 'chest' | 'quads'> = { bench: 'chest', squat: 'quads' };
    const w = weekSummary(input({
      routines: [routine({ days: [1, 4] }), routine({ days: [] })],
      muscleOf: (id) => muscles[id],
      workouts: [
        workout('2026-12-07', [exercise('bench', [set(50, 8)])]),
        workout('2026-12-14', [exercise('bench', [set(60, 8), set(60, 6)]), exercise('squat', [set(100, 5), set(100, 5, { done: false })])]),
        workout('2026-12-15', [exercise('squat', [set(90, 5)])], { status: 'active' }), // live draft: not counted
      ],
    }), TODAY);
    expect(w.now.training).toEqual({
      done: 1, planned: 2, records: 2, recordExercises: ['bench'], // weight and 1RM (a new weight sets no reps record); squat is new
      setsByMuscle: [{ muscle: 'chest', sets: 2 }, { muscle: 'quads', sets: 1 }],
    });
    expect(w.before.training).toMatchObject({ done: 1, planned: 2, records: 0 });
  });

  it('training: shows a scheduled week with nothing done, hides one without schedule or workouts', () => {
    expect(weekSummary(input({ routines: [routine({ days: [2] })] }), TODAY).now.training).toMatchObject({ done: 0, planned: 1 });
    expect(weekSummary(input({ routines: [routine({ days: [] })] }), TODAY).now.training).toBeNull();
  });

  it('a past week runs Monday to Sunday against the whole week before', () => {
    const w = weekSummary(input({ transactions: [tx({ date: '2026-12-13', amount: 300 }), tx({ date: '2026-12-06', amount: 100 })] }), '2026-12-09');
    expect(w).toMatchObject({ monday: '2026-12-07', sunday: '2026-12-13', isCurrent: false });
    expect([w.now.to, w.before.from, w.before.to]).toEqual(['2026-12-13', '2026-11-30', '2026-12-06']);
    expect(w.now.finance?.expense).toBe(300);
    expect(w.before.finance?.expense).toBe(100);
  });

  it('trendOf', () => {
    expect([trendOf(2, 1), trendOf(1, 2), trendOf(1, 1), trendOf(1, null), trendOf(undefined, 1)]).toEqual(['up', 'down', 'same', null, null]);
  });
});

describe('completionCounts', () => {
  it('"X per week" counts the quota pro rata and never more than it', () => {
    const h = habit({ frequency: { type: 'perWeek', times: 2 } });
    expect(completionCounts(h, values('2026-12-07', '2026-12-08', '2026-12-09'), '2026-12-07', '2026-12-13', TODAY)).toEqual({ done: 2, expected: 2 });
  });
  it('stops at today and at the start date', () => {
    const h = habit({ startDate: '2026-12-16' });
    expect(completionCounts(h, values('2026-12-16'), '2026-12-14', '2026-12-20', TODAY)).toEqual({ done: 1, expected: 1 });
  });
});

describe('guitar block', () => {
  it('counts rounds, minutes and days, hidden without rounds', () => {
    const w = weekSummary(input({ guitarSessions: [{ day: '2026-12-15', seconds: 60 }, { day: '2026-12-16', seconds: 120 }, { day: '2026-12-16', seconds: 30 }, { day: '2026-12-09', seconds: 60 }] }), TODAY);
    expect(w.now.guitar).toEqual({ rounds: 3, minutes: 4, days: 2 });
    expect(w.before.guitar).toEqual({ rounds: 1, minutes: 1, days: 1 });
    expect(weekSummary(input(), TODAY).now.guitar).toBeNull();
  });
});

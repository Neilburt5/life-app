import { describe, expect, it } from 'vitest';
import { isTodaySummary, MAX_SUMMARY_BYTES } from '../../sync-worker/src/protocol';
import { buildSummary, summaryBytes, type SummaryInput } from '../../src/modules/widget/domain/summary';
import { cardsOf, deck, note, reviewCard } from '../chinese/factories';
import { tx } from '../finance/factories';
import { habit, values } from '../habits/factories';
import { routine } from '../training/factories';
import type { DayValues } from '../../src/modules/habits/domain/types';

// Thursday 17 Dec 2026, 21:40 local.
const NOW = new Date(2026, 11, 17, 21, 40);
const TODAY = '2026-12-17';
const EMPTY: DayValues = new Map();

function input(over: Partial<SummaryInput> = {}): SummaryInput {
  return { now: NOW, today: TODAY, habits: [], valuesOf: () => EMPTY, routines: [], meals: [], goal: null, decks: [], cards: [], todayLogs: [], transactions: null, ...over };
}

describe('widget summary', () => {
  it('sends null for what the app does not have, never made-up values', () => {
    const s = buildSummary(input());
    expect(s).toEqual({
      at: NOW.toISOString(), date: TODAY, habits: [], habitsDone: 0, habitsTotal: 0, workout: null,
      meals: { kcal: 0, kcalGoal: null, protein: 0, proteinGoal: null, count: 0 }, chinese: null, finance: null,
    });
    expect(isTodaySummary(s)).toBe(true);
  });

  it("lists today's habits in Hoy's order with done and time", () => {
    const read = habit({ name: 'Leer', time: '22:00' });
    const water = habit({ name: 'Agua', kind: 'count', target: 8, reminders: [{ id: 'r', type: 'every', hours: 2, from: '09:00', to: '21:00' }] });
    const gym = habit({ name: 'Gimnasio', frequency: { type: 'weekdays', days: [1, 3] } }); // not today (Thursday)
    const old = habit({ name: 'Viejo', archived: true });
    const any = habit({ name: 'Meditar' });
    const v = new Map([[read.id, values(TODAY)], [water.id, values([TODAY, 5])]]);
    const s = buildSummary(input({ habits: [read, water, gym, old, any], valuesOf: (id) => v.get(id) ?? EMPTY }));
    expect(s.habits).toEqual([
      { name: 'Agua', done: false, time: '09:00' },
      { name: 'Leer', done: true, time: '22:00' },
      { name: 'Meditar', done: false, time: null },
    ]);
    expect([s.habitsDone, s.habitsTotal]).toEqual([1, 3]);
  });

  it("workout: today's routines, a rest day, or null without any schedule", () => {
    expect(buildSummary(input({ routines: [routine({ name: 'Pecho', days: [4] }), routine({ name: 'Cardio', days: [4], position: 1 })] })).workout)
      .toEqual({ title: 'Pecho · Cardio', isRestDay: false });
    expect(buildSummary(input({ routines: [routine({ days: [1] })] })).workout).toEqual({ title: 'Descanso', isRestDay: true });
    expect(buildSummary(input({ routines: [routine({ days: [] })] })).workout).toBeNull();
  });

  it('meals: totals and goals', () => {
    const goal = { id: 'goal' as const, kcal: 2200, proteinG: null, weightGoal: null, paceG: 0, updatedAt: '' };
    const s = buildSummary(input({ meals: [{ kcal: 600, proteinG: 40 }, { kcal: null, proteinG: null }, { kcal: 300, proteinG: null }], goal }));
    expect(s.meals).toEqual({ kcal: 900, kcalGoal: 2200, protein: 40, proteinGoal: null, count: 3 });
  });

  it('chinese: cards left today, split into due and new', () => {
    const d = deck({ newPerDay: 3 });
    const fresh = [0, 1, 2].flatMap((i) => cardsOf(note(d.id), i));
    const due = [reviewCard(d.id, '2026-12-17T08:00:00.000Z'), reviewCard(d.id, '2026-12-16T08:00:00.000Z'), reviewCard(d.id, '2026-12-30T08:00:00.000Z')];
    expect(buildSummary(input({ decks: [d], cards: [...fresh, ...due] })).chinese).toEqual({ dueCards: 2, newCards: 3 });
  });

  it('finance: this month in euros; income null when there is none; never movements', () => {
    const t = [
      tx({ date: '2026-12-02', amount: 12345, note: 'secreto', category: 'groceries' }), tx({ date: '2026-12-10', amount: 655 }),
      tx({ date: '2026-11-30', amount: 99999 }), tx({ date: '2026-12-05', type: 'transfer', amount: 50000 }),
    ];
    const s = buildSummary(input({ transactions: t }));
    expect(s.finance).toEqual({ month: '2026-12', spent: 130, income: null, budget: null, currency: 'EUR' });
    expect(JSON.stringify(s)).not.toContain('secreto');
    expect(buildSummary(input({ transactions: [...t, tx({ date: '2026-12-01', type: 'income', amount: 185000 })] })).finance?.income).toBe(1850);
  });

  it('stays under 8 KB with many long habit names', () => {
    const many = Array.from({ length: 40 }, (_, i) => habit({ name: `Hábito con un nombre bastante largo número ${i}` }));
    const s = buildSummary(input({ habits: many }));
    expect(summaryBytes(s)).toBeLessThan(MAX_SUMMARY_BYTES);
  });
});

describe('isTodaySummary', () => {
  const ok = buildSummary(input({ transactions: [] }));
  it('accepts a summary and rejects broken ones', () => {
    expect(isTodaySummary(ok)).toBe(true);
    expect(isTodaySummary({ ...ok, date: '17/12/2026' })).toBe(false);
    expect(isTodaySummary({ ...ok, habitsDone: 2 })).toBe(false);
    expect(isTodaySummary({ ...ok, habits: [{ name: 'x', done: 'sí', time: null }] })).toBe(false);
    expect(isTodaySummary({ ...ok, finance: { ...ok.finance, currency: 'USD' } })).toBe(false);
    expect(isTodaySummary({ ...ok, meals: undefined })).toBe(false);
    expect(isTodaySummary([])).toBe(false);
  });
});

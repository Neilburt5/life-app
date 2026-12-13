import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { LifeDatabase } from '../../src/data/db';
import { createHabitsRepository } from '../../src/modules/habits/data/repository';
import { loadSourceFacts } from '../../src/modules/habits/data/sourceFacts';
import { describeProgress, formatMinutes } from '../../src/modules/habits/domain/describe';
import { isDone } from '../../src/modules/habits/domain/schedule';
import { buildSourceFacts, effectiveValues, isAutoDay, NO_FACTS, sourceDone } from '../../src/modules/habits/domain/sources';
import { completionRate, dayStatus, streaks } from '../../src/modules/habits/domain/stats';
import { validateHabit } from '../../src/modules/habits/domain/validation';
import { habitSheets } from '../../src/modules/habits/excelSheets';
import { habit, values } from './factories';

const TODAY = '2026-12-14';

const facts = buildSourceFacts({
  workouts: [
    { status: 'done', day: '2026-12-10', routineId: 'legs' },
    { status: 'done', day: '2026-12-11', routineId: null },
    { status: 'active', day: TODAY, routineId: 'legs' },
  ],
  reviewDays: ['2026-12-12', TODAY],
  chineseLeftToday: 3,
  transactionDays: ['2026-12-13'],
  meals: [
    { day: '2026-12-13', kcal: 500 },
    { day: '2026-12-13', kcal: null },
    { day: TODAY, kcal: 400 },
    { day: TODAY, kcal: 0 },
  ],
});

describe('habit sources', () => {
  it('training: any finished workout, or one routine; active workouts do not count', () => {
    const any = { type: 'training', routineId: null } as const;
    const legs = { type: 'training', routineId: 'legs' } as const;
    expect(['2026-12-10', '2026-12-11', TODAY].map((d) => sourceDone(any, facts, d, TODAY))).toEqual([true, true, false]);
    expect(['2026-12-10', '2026-12-11'].map((d) => sourceDone(legs, facts, d, TODAY))).toEqual([true, false]);
  });

  it('chinese: a past day needs one review; today also needs no cards left', () => {
    const zh = { type: 'chinese' } as const;
    expect(sourceDone(zh, facts, '2026-12-12', TODAY)).toBe(true);
    expect(sourceDone(zh, facts, '2026-12-13', TODAY)).toBe(false);
    expect(sourceDone(zh, facts, TODAY, TODAY)).toBe(false);
    expect(sourceDone(zh, { ...facts, chineseLeftToday: 0 }, TODAY, TODAY)).toBe(true);
    expect(sourceDone(zh, { ...facts, chineseLeftToday: 0, chineseDays: new Set() }, TODAY, TODAY)).toBe(false);
  });

  it('finance and meals with kcal (0 kcal counts as logged)', () => {
    expect(sourceDone({ type: 'finance' }, facts, '2026-12-13', TODAY)).toBe(true);
    expect(sourceDone({ type: 'finance' }, facts, TODAY, TODAY)).toBe(false);
    expect(sourceDone({ type: 'meals', count: 2 }, facts, '2026-12-13', TODAY)).toBe(false);
    expect(sourceDone({ type: 'meals', count: 2 }, facts, TODAY, TODAY)).toBe(true);
  });

  it('effective values: source days are done unless a row says otherwise', () => {
    const h = habit({ source: { type: 'training', routineId: null }, startDate: '2026-12-11' });
    const logged = values(['2026-12-11', 0], '2026-12-12');
    const v = effectiveValues(h, logged, facts, TODAY);
    expect([...v].sort()).toEqual([['2026-12-11', 0], ['2026-12-12', 1]]); // 12-10 is before the start; 12-11 unticked by hand
    expect(isAutoDay(h, logged, facts, '2026-12-11', TODAY)).toBe(false);
    const fresh = habit({ source: { type: 'training', routineId: null }, startDate: '2026-12-01' });
    expect(effectiveValues(fresh, new Map(), facts, TODAY).get('2026-12-10')).toBe(1);
    expect(isAutoDay(fresh, new Map(), facts, '2026-12-10', TODAY)).toBe(true);
    expect(streaks(fresh, effectiveValues(fresh, new Map(), facts, TODAY), TODAY).best).toBe(2);
    expect(effectiveValues(habit(), logged, facts, TODAY)).toBe(logged);
  });

  it('a manual untick wins over the source, and stays after ticking again', async () => {
    const repo = createHabitsRepository(new LifeDatabase(`src-${Math.random()}`));
    const h = { id: 'h', target: 1 };
    await repo.toggle(h, TODAY, true); // auto-done -> untick stores 0
    expect((await repo.db.habitLogs.get(`h|${TODAY}`))?.value).toBe(0);
    await repo.toggle(h, TODAY, true); // tick again
    expect((await repo.db.habitLogs.get(`h|${TODAY}`))?.value).toBe(1);
    await repo.toggle(h, TODAY, true); // untick again: still 0, not removed
    expect((await repo.db.habitLogs.get(`h|${TODAY}`))?.value).toBe(0);
    await repo.toggle(h, '2026-12-13'); // no source: tick / untick removes the row
    await repo.toggle(h, '2026-12-13');
    expect(await repo.db.habitLogs.get('h|2026-12-13')).toBeUndefined();
  });

  it('loads only the facts the linked habits need', async () => {
    const db = new LifeDatabase(`facts-${Math.random()}`);
    await db.financeTransactions.add({ id: 't', date: '2026-12-13' } as never);
    expect(await loadSourceFacts(db, [habit()], TODAY)).toBe(NO_FACTS);
    const f = await loadSourceFacts(db, [habit({ source: { type: 'finance' } })], TODAY);
    expect([...f.financeDays]).toEqual(['2026-12-13']);
    expect(f.workouts.size).toBe(0);
  });
});

describe('limit habits', () => {
  const phone = habit({ kind: 'limit', target: 120, unit: 'min', startDate: '2026-12-08' });

  it('done when logged at or under the limit, 0 included; nothing logged is not done', () => {
    expect([undefined, 0, 120, 121].map((v) => isDone(phone, v))).toEqual([false, true, true, false]);
  });

  it('streak: over breaks it (today too), a day with nothing logged neither adds nor breaks', () => {
    const v = values(['2026-12-08', 90], ['2026-12-09', 200], ['2026-12-10', 60], ['2026-12-12', 0], ['2026-12-13', 100]);
    expect(streaks(phone, v, TODAY)).toEqual({ current: 3, best: 3 }); // 10, (11 unlogged), 12, 13
    expect(streaks(phone, new Map([...v, [TODAY, 130]]), TODAY).current).toBe(0);
    expect(streaks(phone, new Map([...v, [TODAY, 30]]), TODAY).current).toBe(4);
  });

  it('percentage: unlogged days count against it; today counts once logged', () => {
    const v = values(['2026-12-08', 90], ['2026-12-09', 200], ['2026-12-10', 60], ['2026-12-12', 0], ['2026-12-13', 100]);
    expect(completionRate(phone, v, TODAY)).toBeCloseTo(4 / 6); // 08..13: 4 done, 1 over, 1 unlogged
    expect(completionRate(phone, new Map([...v, [TODAY, 300]]), TODAY)).toBeCloseTo(4 / 7);
  });

  it('calendar: done, over (✕), unlogged (grey), pending today', () => {
    const v = values(['2026-12-12', 0], ['2026-12-13', 150]);
    expect(['2026-12-11', '2026-12-12', '2026-12-13', TODAY].map((d) => dayStatus(phone, v, d, TODAY))).toEqual(['unlogged', 'done', 'over', 'pending']);
  });

  it('logs any amount, 0 included, and can clear a day', async () => {
    const repo = createHabitsRepository(new LifeDatabase(`limit-${Math.random()}`));
    await repo.setLimitValue('p', TODAY, 0);
    expect((await repo.db.habitLogs.get(`p|${TODAY}`))?.value).toBe(0);
    await repo.setLimitValue('p', TODAY, 95.4);
    expect((await repo.db.habitLogs.get(`p|${TODAY}`))?.value).toBe(95);
    await repo.setLimitValue('p', TODAY, null);
    expect(await repo.db.habitLogs.get(`p|${TODAY}`)).toBeUndefined();
  });

  it('texts in hours and minutes; a limit is per day', () => {
    expect([0, 40, 60, 95, 120].map(formatMinutes)).toEqual(['0 min', '40 min', '1 h', '1 h 35 min', '2 h']);
    expect(describeProgress(phone, 95)).toBe('1 h 35 min de 2 h');
    expect(describeProgress(phone, undefined)).toBe('Sin apuntar');
    expect(describeProgress({ kind: 'limit', target: 5, unit: 'cafés' }, 2)).toBe('2 cafés de 5 cafés');
    const draft = { ...phone, frequency: { type: 'perWeek', times: 3 } as const };
    expect(validateHabit(draft)).toEqual(['Un límite se cuenta por día: elige cada día o unos días concretos.']);
  });
});

describe('Excel with sources', () => {
  it('adds the days a source marked, as Automático, after a manual untick stays manual', () => {
    const h = habit({ id: 'gym', name: 'Gimnasio', source: { type: 'training', routineId: null }, startDate: '2026-12-01' });
    const sheets = habitSheets(
      {
        habits: [h],
        habitLogs: [{ id: 'gym|2026-12-11', habitId: 'gym', day: '2026-12-11', value: 0, updatedAt: 'x' }],
        workouts: [{ status: 'done', day: '2026-12-10', routineId: null }, { status: 'done', day: '2026-12-11', routineId: null }],
      },
      TODAY,
    );
    expect(sheets['REGISTRO HÁBITOS']).toEqual([
      { Fecha: '2026-12-11', Hábito: 'Gimnasio', Valor: 0, Objetivo: 1, Cumplido: 0, Origen: 'Manual', 'ID hábito': 'gym' },
      { Fecha: '2026-12-10', Hábito: 'Gimnasio', Valor: 1, Objetivo: 1, Cumplido: 1, Origen: 'Automático', 'ID hábito': 'gym' },
    ]);
  });
});

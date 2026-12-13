import { describe, expect, it } from 'vitest';
import { addDays } from '../../src/shared/dates';
import { completeDayKcal, estimateHistory, estimateOn, suggestedKcal, weightTrend, type WeighIn } from '../../src/modules/nutrition/domain/maintenance';
import { dayProgress, dayTotals, kcalByDay, progress } from '../../src/modules/nutrition/domain/totals';

const END = '2026-12-13';
const START = addDays(END, -119);

/** 120 days: weight from a function of the day index, kcal eaten every day. */
function series(weightG: (i: number) => number, kcal: number, opts: { weighEvery?: number; skipKcal?: (i: number) => boolean } = {}) {
  const weighIns: WeighIn[] = [];
  const complete = new Map<string, number>();
  for (let i = 0; i < 120; i++) {
    const day = addDays(START, i);
    if (i % (opts.weighEvery ?? 1) === 0) weighIns.push({ day, grams: Math.round(weightG(i)) });
    if (!opts.skipKcal?.(i)) complete.set(day, kcal);
  }
  return { weighIns, complete };
}

describe('weight trend', () => {
  it('one odd weigh-in moves the trend only a tenth of the way', () => {
    const t = weightTrend([{ day: '2026-12-01', grams: 80_000 }, { day: '2026-12-02', grams: 82_000 }], '2026-12-03');
    expect(t.get('2026-12-01')).toBe(80_000);
    expect(t.get('2026-12-02')).toBe(80_200);
    expect(t.get('2026-12-03')).toBe(80_200);
  });
  it('is empty before the first weigh-in', () => {
    expect(weightTrend([{ day: '2026-12-10', grams: 80_000 }], '2026-12-09').size).toBe(0);
  });
});

describe('maintenance estimate', () => {
  it('stable weight: maintenance = what you eat', () => {
    const { weighIns, complete } = series(() => 80_000, 2500);
    expect(estimateOn(END, complete, weighIns)).toMatchObject({ ok: true, maintenance: 2500, trendPerWeekG: 0, completeDays: 21 });
  });

  it('losing 0.5 kg/week on 2000 kcal: maintenance ≈ 2550', () => {
    const { weighIns, complete } = series((i) => 85_000 - (500 / 7) * i, 2000);
    const e = estimateOn(END, complete, weighIns);
    expect(e.ok).toBe(true);
    if (!e.ok) return;
    expect(e.maintenance).toBeGreaterThan(2530);
    expect(e.maintenance).toBeLessThan(2570);
    expect(e.trendPerWeekG).toBeCloseTo(-500, -1);
  });

  it('gaining 0.25 kg/week on 3000 kcal: maintenance ≈ 2725', () => {
    const { weighIns, complete } = series((i) => 70_000 + (250 / 7) * i, 3000);
    const e = estimateOn(END, complete, weighIns);
    expect(e.ok && Math.abs(e.maintenance - 2725) < 15).toBe(true);
  });

  it('daily noise of ±600 g barely moves it', () => {
    const { weighIns, complete } = series((i) => 80_000 + (i % 2 ? 600 : -600), 2500);
    const e = estimateOn(END, complete, weighIns);
    expect(e.ok && Math.abs(e.maintenance - 2500) < 30).toBe(true);
  });

  it('days not marked complete are left out, not counted as 0', () => {
    const { weighIns, complete } = series(() => 80_000, 2500, { skipKcal: (i) => i % 4 === 0 });
    const e = estimateOn(END, complete, weighIns);
    expect(e).toMatchObject({ ok: true, maintenance: 2500 });
    expect(e.ok && e.completeDays).toBeLessThan(21);
  });

  it('a complete day with 0 kcal does not count', () => {
    const complete = completeDayKcal(['2026-12-01'], new Map());
    expect(complete.get('2026-12-01')).toBe(0);
    const { weighIns, complete: c } = series(() => 80_000, 2500, { skipKcal: (i) => i >= 106 });
    c.set(END, 0);
    expect(estimateOn(END, c, weighIns)).toMatchObject({ ok: false, completeDays: 7, daysMissing: 7 });
  });

  it('needs 14 complete days', () => {
    const { weighIns, complete } = series(() => 80_000, 2500, { skipKcal: (i) => i < 107 });
    expect(estimateOn(END, complete, weighIns)).toMatchObject({ ok: false, completeDays: 13, daysMissing: 1, needsWeighIns: false });
  });

  it('needs two weigh-ins in each of the three weeks', () => {
    const { weighIns, complete } = series(() => 80_000, 2500, { weighEvery: 5 });
    const e = estimateOn(END, complete, weighIns);
    expect(e).toMatchObject({ ok: false, needsWeighIns: true, daysMissing: 0 });
    expect(!e.ok && e.weighInsPerWeek.some((n) => n < 2)).toBe(true);
  });

  it('keeps a history for the chart, only on days with enough data', () => {
    const { weighIns, complete } = series(() => 80_000, 2500);
    const h = estimateHistory(addDays(START, 0), END, complete, weighIns);
    expect(h[0].day).toBe(addDays(START, 20));
    expect(h.at(-1)).toEqual({ day: END, maintenance: 2500 });
  });
});

describe('suggested kcal', () => {
  it('maintenance ± pace × 7700 / 7, rounded to 10, with a floor', () => {
    expect(suggestedKcal(2500, 'lose', 500)).toBe(1950);
    expect(suggestedKcal(2500, 'gain', 250)).toBe(2780);
    expect(suggestedKcal(2504, 'keep', 0)).toBe(2500);
    expect(suggestedKcal(1500, 'lose', 750)).toBe(1200);
  });
});

describe('day totals', () => {
  it('adds what is there, meals without numbers add nothing', () => {
    expect(dayTotals([{ kcal: 500, proteinG: 30 }, { kcal: null, proteinG: 10 }, { kcal: 200, proteinG: null }])).toEqual({ kcal: 700, proteinG: 40, meals: 3, mealsWithKcal: 2 });
    expect(kcalByDay([{ day: 'a', kcal: 1 }, { day: 'a', kcal: 2 }, { day: 'b', kcal: null }])).toEqual(new Map([['a', 3]]));
  });
  it('progress towards a goal', () => {
    expect(progress(1500, 2000)).toEqual({ done: 1500, goal: 2000, left: 500, over: 0, fraction: 0.75 });
    expect(progress(2300, 2000)).toMatchObject({ left: 0, over: 300, fraction: 1 });
    expect(progress(10, null)).toBeNull();
    expect(dayProgress({ kcal: 1, proteinG: 2, meals: 1, mealsWithKcal: 1 }, undefined)).toEqual({ kcal: null, protein: null });
  });
});

import { mealNumbers, parseWhole } from '../../src/modules/nutrition/domain/format';
describe('typed numbers', () => {
  it('empty is null, digits are numbers, the rest is NaN', () => {
    expect(parseWhole(' ')).toBeNull();
    expect(parseWhole('650')).toBe(650);
    expect(parseWhole('12,5')).toBeNaN();
    expect(parseWhole('-3')).toBeNaN();
  });
  it('formats a meal for a subtitle', () => {
    expect(mealNumbers({ kcal: 1250, proteinG: 32 })).toEqual(['1250 kcal', '32 g proteína']);
    expect(mealNumbers({ kcal: null, proteinG: null })).toEqual([]);
  });
});

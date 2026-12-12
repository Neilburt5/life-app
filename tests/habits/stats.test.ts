import { describe, expect, it } from 'vitest';
import { completionRate, dayStatus, streaks } from '../../src/modules/habits/domain/stats';
import { habit, values } from './factories';

describe('daily streaks', () => {
  const h = habit({ startDate: '2026-12-01' });

  it('counts consecutive days and does not break while today is pending', () => {
    const v = values('2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11');
    expect(streaks(h, v, '2026-12-11')).toEqual({ current: 4, best: 4 });
    expect(streaks(h, v, '2026-12-12')).toEqual({ current: 4, best: 4 });
  });

  it('breaks on a missed past day and keeps the best', () => {
    const v = values('2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05', '2026-12-06');
    expect(streaks(h, v, '2026-12-06')).toEqual({ current: 2, best: 3 });
    expect(streaks(h, v, '2026-12-08')).toEqual({ current: 0, best: 3 });
  });

  it('only counts quantity habits once the target is reached', () => {
    const water = habit({ kind: 'count', target: 8, step: 1, unit: 'vasos', startDate: '2026-12-01' });
    const v = values(['2026-12-01', 8], ['2026-12-02', 9], ['2026-12-03', 7]);
    expect(streaks(water, v, '2026-12-03')).toEqual({ current: 2, best: 2 });
    expect(streaks(water, v, '2026-12-04')).toEqual({ current: 0, best: 2 });
  });

  it('ignores days before the start', () => {
    expect(streaks(h, values('2026-11-30', '2026-12-01'), '2026-12-01')).toEqual({ current: 1, best: 1 });
  });

  it('keeps counting across both DST changes', () => {
    const spring = habit({ startDate: '2026-03-27' });
    expect(streaks(spring, values('2026-03-27', '2026-03-28', '2026-03-29', '2026-03-30'), '2026-03-30').current).toBe(4);
    const autumn = habit({ startDate: '2026-10-24' });
    expect(streaks(autumn, values('2026-10-24', '2026-10-25', '2026-10-26'), '2026-10-26').current).toBe(3);
  });
});

describe('weekday streaks', () => {
  // Monday, Wednesday, Friday
  const h = habit({ frequency: { type: 'weekdays', days: [1, 3, 5] }, startDate: '2026-11-30' });

  it('skips days off and ignores extra days', () => {
    const v = values('2026-11-30', '2026-12-01', '2026-12-02', '2026-12-04', '2026-12-07');
    expect(streaks(h, v, '2026-12-08')).toEqual({ current: 4, best: 4 });
  });

  it('breaks on a missed planned day', () => {
    const v = values('2026-11-30', '2026-12-04', '2026-12-07');
    expect(streaks(h, v, '2026-12-07')).toEqual({ current: 2, best: 2 });
  });
});

describe('"X per week" streaks (in days)', () => {
  const h = habit({ frequency: { type: 'perWeek', times: 2 }, startDate: '2026-11-30' });

  it('adds up days done while every finished week met the quota', () => {
    const v = values('2026-11-30', '2026-12-03', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-14');
    expect(streaks(h, v, '2026-12-14')).toEqual({ current: 6, best: 6 });
  });

  it('a finished week below the quota breaks it; the current week never does', () => {
    const v = values('2026-11-30', '2026-12-01', '2026-12-08', '2026-12-14', '2026-12-15');
    // week of 7 Dec had only 1 → broken; this week (14 Dec) counts.
    expect(streaks(h, v, '2026-12-15')).toEqual({ current: 2, best: 2 });
    expect(streaks(h, values('2026-12-14'), '2026-12-16').current).toBe(1);
  });

  it('never fails the partial first week', () => {
    const late = habit({ frequency: { type: 'perWeek', times: 3 }, startDate: '2026-12-12' }); // Saturday
    expect(streaks(late, values('2026-12-13', '2026-12-14'), '2026-12-14')).toEqual({ current: 2, best: 2 });
  });

  it('counts weeks correctly across a DST change', () => {
    const w = habit({ frequency: { type: 'perWeek', times: 1 }, startDate: '2026-10-19' });
    expect(streaks(w, values('2026-10-25', '2026-10-26', '2026-11-02'), '2026-11-03').current).toBe(3);
  });
});

describe('completionRate', () => {
  it('daily: done over planned days, today counts only once done', () => {
    const h = habit({ startDate: '2026-12-01' });
    const v = values('2026-12-01', '2026-12-02', '2026-12-04');
    expect(completionRate(h, v, '2026-12-05')).toBeCloseTo(3 / 4);
    expect(completionRate(h, values('2026-12-05'), '2026-12-05')).toBeCloseTo(1 / 5);
  });

  it('uses only the last 30 days', () => {
    const h = habit({ startDate: '2026-01-01' });
    const days = Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`);
    expect(completionRate(h, values(...days), '2026-11-30')).toBe(1);
    expect(completionRate(h, values(...days), '2026-12-15')).toBeCloseTo(15 / 29);
  });

  it('"X per week": done over expected, capped at 100 %', () => {
    const h = habit({ frequency: { type: 'perWeek', times: 2 }, startDate: '2026-12-01' });
    expect(completionRate(h, values('2026-12-01', '2026-12-03', '2026-12-05', '2026-12-07'), '2026-12-14')).toBeCloseTo(4 / 4);
    // 1 to 7 Dec (today, the 8th, is pending): 1 done of 2 expected.
    expect(completionRate(h, values('2026-12-01'), '2026-12-08')).toBeCloseTo(1 / 2);
  });

  it('is null before there is anything to measure', () => {
    expect(completionRate(habit({ startDate: '2026-12-05' }), values(), '2026-12-05')).toBeNull();
  });
});

describe('dayStatus', () => {
  const h = habit({ frequency: { type: 'weekdays', days: [1] }, kind: 'count', target: 3, startDate: '2026-12-01' });
  it('describes each day', () => {
    const v = values(['2026-12-07', 3], ['2026-12-08', 3], ['2026-12-14', 1]);
    expect(dayStatus(h, v, '2026-11-30', '2026-12-15')).toBe('before');
    expect(dayStatus(h, v, '2026-12-07', '2026-12-15')).toBe('done');
    expect(dayStatus(h, v, '2026-12-08', '2026-12-15')).toBe('extra');
    expect(dayStatus(h, v, '2026-12-14', '2026-12-15')).toBe('partial');
    expect(dayStatus(h, v, '2026-12-09', '2026-12-15')).toBe('off');
    expect(dayStatus(h, values(), '2026-12-07', '2026-12-15')).toBe('missed');
    expect(dayStatus(h, values(), '2026-12-14', '2026-12-14')).toBe('pending');
    expect(dayStatus(h, v, '2026-12-16', '2026-12-15')).toBe('future');
  });
});

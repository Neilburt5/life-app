import { describe, expect, it } from 'vitest';
import { doneInWeek, expectedTime, isDueOn, reminderTimes, sortByTime, weekdayOf, weekStart } from '../../src/modules/habits/domain/schedule';
import { habit, values } from './factories';

describe('time zone', () => {
  it('runs in Europe/Madrid (DST changes on 29 Mar and 25 Oct 2026)', () => {
    expect(new Date(2026, 2, 28).getTimezoneOffset()).toBe(-60);
    expect(new Date(2026, 2, 30).getTimezoneOffset()).toBe(-120);
  });
});

describe('weeks', () => {
  it('uses Monday = 1 … Sunday = 7', () => {
    expect(weekdayOf('2026-12-14')).toBe(1);
    expect(weekdayOf('2026-12-13')).toBe(7);
  });

  it('finds the Monday of a week, also across DST changes', () => {
    expect(weekStart('2026-12-13')).toBe('2026-12-07');
    expect(weekStart('2026-03-29')).toBe('2026-03-23');
    expect(weekStart('2026-03-30')).toBe('2026-03-30');
    expect(weekStart('2026-10-25')).toBe('2026-10-19');
    expect(weekStart('2026-10-26')).toBe('2026-10-26');
  });

  it('counts the days done in a week', () => {
    const h = habit();
    expect(doneInWeek(h, values('2026-12-07', '2026-12-09', '2026-12-14'), '2026-12-10')).toBe(2);
  });
});

describe('isDueOn', () => {
  it('daily habits every day from their start, never when archived', () => {
    const h = habit({ startDate: '2026-12-10' });
    expect(isDueOn(h, values(), '2026-12-09')).toBe(false);
    expect(isDueOn(h, values(), '2026-12-10')).toBe(true);
    expect(isDueOn({ ...h, archived: true }, values(), '2026-12-10')).toBe(false);
  });

  it('weekday habits only on their days', () => {
    const h = habit({ frequency: { type: 'weekdays', days: [1, 3, 5] } });
    expect(isDueOn(h, values(), '2026-12-14')).toBe(true); // Monday
    expect(isDueOn(h, values(), '2026-12-15')).toBe(false); // Tuesday
  });

  it('"X per week" until the quota is met, and stays visible on the day it was done', () => {
    const h = habit({ frequency: { type: 'perWeek', times: 2 } });
    const v = values('2026-12-07', '2026-12-08');
    expect(isDueOn(h, v, '2026-12-08')).toBe(true); // done that day
    expect(isDueOn(h, v, '2026-12-09')).toBe(false); // quota met
    expect(isDueOn(h, v, '2026-12-14')).toBe(true); // new week
  });
});

describe('ordering by time', () => {
  it('uses its own time, then the earliest reminder, and puts timeless habits last', () => {
    const a = habit({ name: 'a', time: '21:00' });
    const b = habit({ name: 'b', reminders: [{ id: 'r1', type: 'at', time: '18:00' }, { id: 'r2', type: 'every', hours: 2, from: '09:00', to: '21:00' }] });
    const c = habit({ name: 'c' });
    const d = habit({ name: 'd', time: '07:30' });
    expect(expectedTime(b)).toBe('09:00');
    expect(sortByTime([c, a, b, d]).map((h) => h.name)).toEqual(['d', 'b', 'a', 'c']);
  });
});

describe('reminderTimes', () => {
  it('lists every N hours between two times, both included', () => {
    expect(reminderTimes({ hours: 2, from: '09:00', to: '21:00' })).toEqual(['09:00', '11:00', '13:00', '15:00', '17:00', '19:00', '21:00']);
    expect(reminderTimes({ hours: 5, from: '08:30', to: '20:00' })).toEqual(['08:30', '13:30', '18:30']);
  });
});

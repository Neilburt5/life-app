import { describe, expect, it } from 'vitest';
import type { PushReminder } from '../../server/src/protocol';
import { isDeviceSync, isSchedule } from '../../server/src/protocol';
import { dueReminders, everyTimes, localMinute } from '../../server/src/schedule';

const r = (id: string, schedule: PushReminder['schedule'], group = id): PushReminder => ({ id, title: id, body: '', url: '/', schedule, group });

describe('push schedule', () => {
  it('reads local time in the device zone, across DST', () => {
    expect(localMinute(new Date('2026-12-14T07:30:00Z'), 'Europe/Madrid')).toEqual({ day: '2026-12-14', time: '08:30', weekday: 1 });
    expect(localMinute(new Date('2026-07-05T06:30:00Z'), 'Europe/Madrid')).toEqual({ day: '2026-07-05', time: '08:30', weekday: 7 });
    expect(localMinute(new Date('2026-12-31T23:15:00Z'), 'Europe/Madrid')).toEqual({ day: '2027-01-01', time: '00:15', weekday: 5 });
  });

  it('lists the times of an every-N-hours reminder', () => {
    expect(everyTimes(3, '09:00', '18:00')).toEqual(['09:00', '12:00', '15:00', '18:00']);
    expect(everyTimes(5, '09:30', '20:00')).toEqual(['09:30', '14:30', '19:30']);
  });

  it('fires at the minute, on the right days, unless skipped', () => {
    const list = [
      r('daily', { type: 'at', time: '08:30', days: [] }),
      r('weekend', { type: 'at', time: '08:30', days: [6, 7] }),
      r('water', { type: 'every', hours: 2, from: '08:30', to: '20:30', days: [] }, 'habit:water'),
      r('other', { type: 'at', time: '08:31', days: [] }),
    ];
    const monday = { day: '2026-12-14', time: '08:30', weekday: 1 as const };
    expect(dueReminders(list, {}, monday).map((x) => x.id)).toEqual(['daily', 'water']);
    expect(dueReminders(list, {}, { ...monday, weekday: 7 }).map((x) => x.id)).toEqual(['daily', 'weekend', 'water']);
    expect(dueReminders(list, { 'habit:water': '2026-12-14', daily: '2026-12-13' }, monday).map((x) => x.id)).toEqual(['daily']);
    expect(dueReminders(list, { 'habit:water': '2026-12-20' }, { ...monday, time: '10:30' }).map((x) => x.id)).toEqual([]);
  });

  it('validates what the app sends', () => {
    expect(isSchedule({ type: 'every', hours: 2, from: '20:00', to: '08:00', days: [] })).toBe(false);
    expect(isSchedule({ type: 'at', time: '24:00', days: [] })).toBe(false);
    expect(isDeviceSync({ timeZone: 'Europe/Madrid', reminders: [r('a', { type: 'at', time: '07:00', days: [1] })], skips: { a: '2026-12-14' } })).toBe(true);
    expect(isDeviceSync({ timeZone: 'Europe/Madrid', reminders: [], skips: { a: 'mañana' } })).toBe(false);
  });
});

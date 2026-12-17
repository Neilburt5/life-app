import { describe, expect, it } from 'vitest';
import { buildPushSync, SKIP_FOREVER, type PushPlanInput } from '../../src/modules/reminders/domain/pushPlan';
import type { Habit } from '../../src/modules/habits/domain/types';

const habit = (over: Partial<Habit>): Habit => ({
  id: 'h', name: 'Leer', icon: '📖', color: '#000', kind: 'check', target: 1, unit: '', step: 1, frequency: { type: 'daily' }, time: null, source: null,
  reminders: [{ id: 'r1', type: 'at', time: '21:00' }], startDate: '2026-01-01', archived: false, createdAt: '', updatedAt: '', ...over,
});

const base: PushPlanInput = {
  today: '2026-12-16', timeZone: 'Europe/Madrid', habits: [], values: new Map(), settings: { chinese: null, backup: null, weekly: null },
  chineseLeft: null, lastBackup: null, recordCount: 50,
};

describe('push plan', () => {
  it('turns habit reminders into push reminders with their days and texts', () => {
    const sync = buildPushSync({ ...base, habits: [
      habit({}),
      habit({ id: 'w', name: 'Agua', icon: '💧', kind: 'count', target: 8, unit: 'vasos', frequency: { type: 'weekdays', days: [1, 3] }, reminders: [{ id: 'e', type: 'every', hours: 2, from: '09:00', to: '21:00' }] }),
      habit({ id: 'x', archived: true }),
      habit({ id: 'none', reminders: [] }),
    ] });
    expect(sync.reminders).toEqual([
      { id: 'habit:h:r1', title: '📖 Leer', body: '¿Hecho hoy?', url: '/life-app/#/habitos/h', group: 'habit:h', schedule: { type: 'at', time: '21:00', days: [] } },
      { id: 'habit:w:e', title: '💧 Agua', body: 'Objetivo: 8 vasos', url: '/life-app/#/habitos/w', group: 'habit:w', schedule: { type: 'every', hours: 2, from: '09:00', to: '21:00', days: [1, 3] } },
    ]);
    expect(sync.skips).toEqual({});
  });

  it('skips habits done today, weekly quotas met and habits not started', () => {
    const values = new Map([
      ['done', new Map([['2026-12-16', 1]])],
      ['part', new Map([['2026-12-16', 3]])],
      ['week', new Map([['2026-12-14', 1], ['2026-12-15', 1]])],
    ]);
    const sync = buildPushSync({ ...base, values, habits: [
      habit({ id: 'done' }),
      habit({ id: 'part', kind: 'count', target: 8 }),
      habit({ id: 'week', frequency: { type: 'perWeek', times: 2 } }),
      habit({ id: 'later', startDate: '2026-12-20' }),
    ] });
    expect(sync.skips).toEqual({ 'habit:done': '2026-12-16', 'habit:week': '2026-12-20', 'habit:later': '2026-12-19' });
  });

  it('limits: asks to log today, quiet once logged (even over); opens the habit', () => {
    const phone = habit({ id: 'p', name: 'Móvil', icon: '📱', kind: 'limit', target: 120, unit: 'min' });
    const pending = buildPushSync({ ...base, habits: [phone] });
    expect(pending.reminders[0]).toMatchObject({ body: 'Como mucho 2 h. Apunta el de hoy.', url: '/life-app/#/habitos/p' });
    expect(pending.skips).toEqual({});
    const over = buildPushSync({ ...base, habits: [phone], values: new Map([['p', new Map([['2026-12-16', 200]])]]) });
    expect(over.skips).toEqual({ 'habit:p': '2026-12-16' });
  });

  it('adds Chino when there are cards, quiet once nothing is left today', () => {
    const on = { ...base, settings: { chinese: '20:30', backup: null, weekly: null } };
    expect(buildPushSync({ ...on, chineseLeft: null }).reminders).toEqual([]);
    const left = buildPushSync({ ...on, chineseLeft: 12 });
    expect(left.reminders[0]).toMatchObject({ id: 'chinese', url: '/life-app/#/chino', schedule: { type: 'at', time: '20:30', days: [] } });
    expect(left.skips).toEqual({});
    expect(buildPushSync({ ...on, chineseLeft: 0 }).skips).toEqual({ chinese: '2026-12-16' });
  });

  it('reminds of a backup only after 30 days, or if there was none, with enough data', () => {
    const on = { ...base, settings: { chinese: null, backup: '20:00', weekly: null } };
    expect(buildPushSync({ ...on, lastBackup: null }).skips).toEqual({});
    expect(buildPushSync({ ...on, recordCount: 3 }).skips).toEqual({ backup: SKIP_FOREVER });
    expect(buildPushSync({ ...on, lastBackup: '2026-12-01T18:00:00.000Z' }).skips).toEqual({ backup: '2026-12-31' });
    expect(buildPushSync({ ...on, lastBackup: '2026-11-01T18:00:00.000Z' }).skips).toEqual({});
  });

  it('sends "Tu semana" on Sundays at its time, opening the weekly screen', () => {
    const sync = buildPushSync({ ...base, settings: { chinese: null, backup: null, weekly: '20:00' } });
    expect(sync.reminders).toEqual([{
      id: 'weekly', title: '📅 Tu semana está lista', body: 'Mira cómo te ha ido frente a la semana pasada.', url: '/life-app/#/semana', group: 'weekly',
      schedule: { type: 'at', time: '20:00', days: [7] },
    }]);
    expect(sync.skips).toEqual({});
  });
});

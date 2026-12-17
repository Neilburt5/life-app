import type { DeviceSync, PushReminder, Weekday } from '../../../../server/src/protocol';
import { addDays, daysBetween, type IsoDay, toIsoDay, weekStart } from '../../../shared/dates';
import { NUDGE_MAX_AGE_DAYS, NUDGE_MIN_RECORDS } from '../../../shared/backupNudge';
import { describeLimit } from '../../habits/domain/describe';
import { doneInWeek, isDone } from '../../habits/domain/schedule';
import type { DayValues, Habit } from '../../habits/domain/types';

/** Device-local reminder settings (meta). null = off. */
export interface ReminderSettings {
  /** Daily Chino reminder time. */
  chinese: string | null;
  /** Backup reminder time (sent daily once the last backup is over 30 days old). */
  backup: string | null;
  /** Sunday "Tu semana está lista" time (phase 12). Missing in settings saved before it: off. */
  weekly: string | null;
}

export interface PushPlanInput {
  today: IsoDay;
  timeZone: string;
  habits: Habit[];
  /** habitId -> day -> value (at least this week), including the days a habit's source marks. */
  values: Map<string, DayValues>;
  settings: ReminderSettings;
  /** Chino: null without cards; else how many cards are left today. */
  chineseLeft: number | null;
  /** ISO time of the last backup, or null. */
  lastBackup: string | null;
  recordCount: number;
}

const BASE = '/life-app/#';
/** A skip date far enough to mean "until the app says otherwise". */
export const SKIP_FOREVER = '9999-12-31';

function unitText(h: Habit): string {
  if (h.kind === 'count') return `Objetivo: ${h.target}${h.unit ? ` ${h.unit}` : ''}`;
  if (h.kind === 'limit') return `${describeLimit(h)}. Apunta el de hoy.`;
  return '¿Hecho hoy?';
}

/**
 * What the Worker gets: one push reminder per habit reminder, plus Chino and backup,
 * and the skip date of each group. Only texts, times and dates leave the phone.
 * A habit reminder opens the habit's own screen. A habit is quiet for the day once done (by hand
 * or by its source) and, for limits, once today's amount is logged (even if over).
 */
export function buildPushSync(input: PushPlanInput): DeviceSync {
  const { today, habits, values, settings } = input;
  const reminders: PushReminder[] = [];
  const skips: Record<string, string> = {};

  for (const h of habits) {
    if (h.archived || h.reminders.length === 0) continue;
    const group = `habit:${h.id}`;
    const days: Weekday[] = h.frequency.type === 'weekdays' ? [...h.frequency.days] : [];
    for (const r of h.reminders) {
      reminders.push({
        id: `${group}:${r.id}`, title: `${h.icon} ${h.name}`.trim(), body: unitText(h), url: `${BASE}/habitos/${h.id}`, group,
        schedule: r.type === 'at' ? { type: 'at', time: r.time, days } : { type: 'every', hours: r.hours, from: r.from, to: r.to, days },
      });
    }
    const v = values.get(h.id) ?? new Map<IsoDay, number>();
    if (today < h.startDate) skips[group] = addDays(h.startDate, -1);
    else if (h.frequency.type === 'perWeek' && doneInWeek(h, v, today, today) >= h.frequency.times) skips[group] = addDays(weekStart(today), 6);
    else if (isDone(h, v.get(today)) || (h.kind === 'limit' && v.has(today))) skips[group] = today;
  }

  if (settings.chinese && input.chineseLeft !== null) {
    reminders.push({ id: 'chinese', title: '汉 Chino', body: 'Hora de repasar tus tarjetas.', url: `${BASE}/chino`, group: 'chinese', schedule: { type: 'at', time: settings.chinese, days: [] } });
    if (input.chineseLeft === 0) skips.chinese = today;
  }

  if (settings.backup) {
    reminders.push({
      id: 'backup', title: '💾 Copia de seguridad', body: 'Tus datos solo están en este móvil. Guarda una copia en Ajustes.', url: `${BASE}/ajustes`, group: 'backup',
      schedule: { type: 'at', time: settings.backup, days: [] },
    });
    if (input.recordCount < NUDGE_MIN_RECORDS) skips.backup = SKIP_FOREVER;
    else if (input.lastBackup) {
      const last = toIsoDay(new Date(input.lastBackup));
      // Quiet until the day after the backup turns 30 days old (as the Hoy nudge).
      skips.backup = addDays(last, NUDGE_MAX_AGE_DAYS);
      if (daysBetween(last, today) > NUDGE_MAX_AGE_DAYS) delete skips.backup;
    }
  }

  if (settings.weekly) {
    reminders.push({
      id: 'weekly', title: '📅 Tu semana está lista', body: 'Mira cómo te ha ido frente a la semana pasada.', url: `${BASE}/semana`, group: 'weekly',
      schedule: { type: 'at', time: settings.weekly, days: [7] },
    });
  }

  return { timeZone: input.timeZone, reminders, skips };
}

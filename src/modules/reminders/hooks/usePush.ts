import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { db } from '../../../data/db';
import { useLastBackup, useRecordCount } from '../../../data/hooks';
import { addDays, todayIso, weekStart } from '../../../shared/dates';
import { chineseLeft, loadSourceFacts } from '../../habits/data/sourceFacts';
import { groupLogs } from '../../habits/domain/schedule';
import { effectiveValues } from '../../habits/domain/sources';
import { DEVICE_KEY, getSettings, syncPush, type PushDevice } from '../data/pushClient';
import { buildPushSync, type ReminderSettings } from '../domain/pushPlan';

export function usePushDevice(): PushDevice | null | undefined {
  return useLiveQuery(async () => {
    const v = (await db.meta.get(DEVICE_KEY))?.value;
    return v && typeof v === 'object' ? (v as PushDevice) : null;
  }, []);
}

export function useReminderSettings(): ReminderSettings | undefined {
  return useLiveQuery(getSettings, []);
}

/** Chino cards left today; null without cards. Only read when the Chino reminder is on. */
function useChineseLeft(on: boolean, today: string): number | null | undefined {
  return useLiveQuery(async () => (on ? chineseLeft(db, today) : null), [on, today]);
}

/**
 * Keeps the Worker up to date while the app is open: after any change to habits, their logs,
 * Chino progress, backups or reminder settings (debounced), and when the app is opened.
 */
export function PushSync() {
  const today = todayIso();
  const device = usePushDevice();
  const settings = useReminderSettings();
  const habits = useLiveQuery(() => (device ? db.habits.toArray() : []), [device]);
  const logs = useLiveQuery(() => (device ? db.habitLogs.where('day').between(weekStart(today), addDays(today, 1)).toArray() : []), [device, today]);
  // What other modules did, for habits that tick themselves (done habits stay quiet).
  const facts = useLiveQuery(async () => (device ? loadSourceFacts(db, await db.habits.toArray(), today) : null), [device, today]);
  const chineseLeft = useChineseLeft(!!device && !!settings?.chinese, today);
  const lastBackup = useLastBackup();
  const recordCount = useRecordCount();

  useEffect(() => {
    if (!device || !settings || !habits || !logs || !facts || chineseLeft === undefined || lastBackup === undefined || recordCount === undefined) return;
    const logged = groupLogs(logs);
    const values = new Map(habits.map((h) => [h.id, effectiveValues(h, logged.get(h.id) ?? new Map(), facts, today)]));
    const sync = buildPushSync({
      today, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid',
      habits, values, settings, chineseLeft, lastBackup, recordCount,
    });
    const timer = window.setTimeout(() => void syncPush(sync).catch(() => undefined), 1500);
    return () => window.clearTimeout(timer);
  }, [device, settings, habits, logs, facts, chineseLeft, lastBackup, recordCount, today]);

  return null;
}

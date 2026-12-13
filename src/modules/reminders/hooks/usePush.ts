import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { db } from '../../../data/db';
import { useLastBackup, useRecordCount } from '../../../data/hooks';
import { addDays, todayIso, weekStart } from '../../../shared/dates';
import { buildQueue, queueCounts } from '../../chinese/domain/queue';
import { groupLogs } from '../../habits/domain/schedule';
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
  return useLiveQuery(async () => {
    if (!on) return null;
    const [decks, cards, logs] = await Promise.all([db.zhDecks.toArray(), db.zhCards.toArray(), db.zhReviews.where('day').equals(today).toArray()]);
    if (cards.length === 0) return null;
    return queueCounts(buildQueue(cards, decks, logs, new Date())).total;
  }, [on, today]);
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
  const chineseLeft = useChineseLeft(!!device && !!settings?.chinese, today);
  const lastBackup = useLastBackup();
  const recordCount = useRecordCount();

  useEffect(() => {
    if (!device || !settings || !habits || !logs || chineseLeft === undefined || lastBackup === undefined || recordCount === undefined) return;
    const sync = buildPushSync({
      today, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid',
      habits, values: groupLogs(logs), settings, chineseLeft, lastBackup, recordCount,
    });
    const timer = window.setTimeout(() => void syncPush(sync).catch(() => undefined), 1500);
    return () => window.clearTimeout(timer);
  }, [device, settings, habits, logs, chineseLeft, lastBackup, recordCount, today]);

  return null;
}

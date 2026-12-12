import { daysBetween, toIsoDay, type IsoDay } from './dates';

/** Records on the device before we start nagging. */
export const NUDGE_MIN_RECORDS = 10;
/** Days after the last backup before we nag again. */
export const NUDGE_MAX_AGE_DAYS = 30;

export type BackupNudge = 'never' | 'old' | null;

/** Whether Hoy should remind the user to save a backup. `lastBackup` is an ISO timestamp. */
export function backupNudge(lastBackup: string | null, recordCount: number, today: IsoDay): BackupNudge {
  if (recordCount < NUDGE_MIN_RECORDS) return null;
  if (!lastBackup) return 'never';
  return daysBetween(toIsoDay(new Date(lastBackup)), today) > NUDGE_MAX_AGE_DAYS ? 'old' : null;
}

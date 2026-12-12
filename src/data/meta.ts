import { db } from './db';

/** Read live with useLastBackup (src/data/hooks.ts). */
export async function markBackupDone(now: Date = new Date()): Promise<void> {
  await db.meta.put({ key: 'lastBackup', value: now.toISOString() });
}

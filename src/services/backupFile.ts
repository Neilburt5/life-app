import { buildBackup, type BackupTables } from '../data/backupFormat';
import { todayIso } from '../shared/dates';

export function backupFilename(now: Date = new Date()): string {
  return `life-app-copia-${todayIso(now)}.json`;
}

export function buildBackupBlob(tables: BackupTables, now: Date = new Date()): Blob {
  return new Blob([JSON.stringify(buildBackup(tables, now), null, 2)], { type: 'application/json' });
}

import type { BackupTables } from '../../data/backupFormat';
import type { SheetRows } from '../../services/excelExport';
import { chordName } from './domain/chords';
import { perMinute, type GuitarSession } from './domain/practice';

/** GUITARRA: one row per round of chord changes, newest first. */
export function guitarSheets(tables: BackupTables): Record<string, SheetRows> {
  const sessions = ((tables.guitarSessions ?? []) as GuitarSession[]).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return {
    GUITARRA: sessions.map((s) => ({
      Fecha: s.day,
      Acordes: s.chords.map(chordName).join(' – '),
      Segundos: s.seconds,
      Cambios: s.changes,
      'Cambios por minuto': perMinute(s),
      'Metrónomo (bpm)': s.bpm,
      ID: s.id,
    })),
  };
}

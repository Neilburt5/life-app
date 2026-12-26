/**
 * The one JSON backup for the whole app. Pure: no Dexie, no DOM.
 *
 * File shape: { app: 'life-app', schemaVersion, exportedAt, tables: { <table>: rows[] } }
 * Each module declares its tables (name, primary key, validator); see src/data/modules.ts.
 */

export const BACKUP_APP = 'life-app';
/** Bump when a table or field is added, and keep reading older versions. */
/** v1: no tables. v2 (phase 1): finance tables. v3 (phase 2): habits, habitLogs. v4 (phase 3): exercises, routines, workouts, bodyWeights. v5: progressPhotos, meals (photos as data URLs). v6 (phase 4): zhDecks, zhNotes, zhCards, zhReviews. v7 (phase 6): tradeFills, tradePlans. v8 (phase 8): meals.kcal/proteinG, savedMeals, nutritionDays, nutritionSettings. v9 (phase 9): habits.source, habit kind 'limit'. v10 (phase 10): tradeFills.source/eurPerUsd, tradeDecisions, tradeNotes, tradePortfolios, tradeSettings. v11 (phase 11): healthDays, habit source 'steps'. v12 (phase 13): zhNotes.origin. v13 (phase 20): guitarSessions, habit source 'guitar'. */
export const BACKUP_SCHEMA_VERSION = 13;

export interface TableSpec {
  /** Dexie table name; also the key in the backup file. */
  name: string;
  /** Primary key property; restore adds only rows whose key is missing. */
  key: string;
  /** Spanish label used in error messages. */
  label: string;
  /** Checks a row as it is in the backup file (after toBackup). */
  isValid: (row: unknown) => boolean;
  /** Stored row -> JSON-safe row (e.g. Blob -> data URL). null leaves the row out (backup without photos). */
  toBackup?: (row: unknown, options: ExportOptions) => Promise<unknown | null>;
  /** Backup row -> stored row (e.g. data URL -> Blob). */
  fromBackup?: (row: unknown) => unknown;
}

export interface ExportOptions {
  /** Include photos (big). Without them, photo rows are left out and photo fields emptied. */
  photos: boolean;
}

export type BackupTables = Record<string, unknown[]>;

export interface BackupFile {
  app: typeof BACKUP_APP;
  schemaVersion: number;
  exportedAt: string;
  tables: BackupTables;
}

export function buildBackup(tables: BackupTables, now: Date = new Date()): BackupFile {
  return { app: BACKUP_APP, schemaVersion: BACKUP_SCHEMA_VERSION, exportedAt: now.toISOString(), tables };
}

export type ParseResult = { ok: true; tables: BackupTables; schemaVersion: number } | { ok: false; error: string };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Validates a backup file against the known tables. Every row must be well formed,
 * or nothing is imported. A table missing from the file (older version) reads as empty.
 */
export function parseBackup(text: string, specs: TableSpec[]): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'El archivo no es un JSON válido.' };
  }
  if (!isObj(raw)) return { ok: false, error: 'No es una copia de Home.' };
  if (raw.app === 'finance-tracker') {
    return { ok: false, error: 'Es una copia de Mis Finanzas. Usa "Importar copia de Mis Finanzas".' };
  }
  if (raw.app !== BACKUP_APP) return { ok: false, error: 'No es una copia de Home.' };
  if (!Number.isInteger(raw.schemaVersion) || (raw.schemaVersion as number) < 1) {
    return { ok: false, error: 'La copia no indica su versión.' };
  }
  if ((raw.schemaVersion as number) > BACKUP_SCHEMA_VERSION) {
    return { ok: false, error: 'La copia es de una versión más nueva de la app. Actualiza la app primero.' };
  }
  if (!isObj(raw.tables)) return { ok: false, error: 'La copia no tiene datos.' };

  const tables: BackupTables = {};
  for (const spec of specs) {
    const rows = raw.tables[spec.name] ?? [];
    if (!Array.isArray(rows)) return { ok: false, error: `La sección "${spec.label}" está dañada.` };
    const bad = rows.findIndex((row) => !spec.isValid(row) || !isObj(row) || row[spec.key] === undefined);
    if (bad >= 0) return { ok: false, error: `Hay un registro dañado en "${spec.label}" (posición ${bad + 1}).` };
    tables[spec.name] = rows;
  }
  return { ok: true, tables, schemaVersion: raw.schemaVersion as number };
}

/** Number of rows across all tables. */
export function countRows(tables: BackupTables): number {
  return Object.values(tables).reduce((n, rows) => n + rows.length, 0);
}

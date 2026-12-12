import type Dexie from 'dexie';
import type { BackupTables, TableSpec } from './backupFormat';

/** Reads every backed-up table in one consistent read transaction. */
export async function exportTables(db: Dexie, specs: TableSpec[]): Promise<BackupTables> {
  if (specs.length === 0) return {};
  const tables = specs.map((s) => db.table(s.name));
  return db.transaction('r', tables, async () => {
    const out: BackupTables = {};
    for (const spec of specs) out[spec.name] = await db.table(spec.name).toArray();
    return out;
  });
}

/**
 * Adds rows whose primary key is not on this device yet. Never overwrites or deletes.
 * All tables in one transaction: if anything fails, nothing is written.
 */
export async function importTables(
  db: Dexie,
  specs: TableSpec[],
  data: BackupTables,
): Promise<{ added: number; skipped: number }> {
  let added = 0;
  let skipped = 0;
  if (specs.length === 0) return { added, skipped };
  await db.transaction('rw', specs.map((s) => db.table(s.name)), async () => {
    for (const spec of specs) {
      const rows = (data[spec.name] ?? []) as Record<string, unknown>[];
      if (rows.length === 0) continue;
      const table = db.table(spec.name);
      const existing = await table.bulkGet(rows.map((r) => r[spec.key] as string));
      const missing = rows.filter((_, i) => existing[i] === undefined);
      // The same key twice in one file: keep the first.
      const seen = new Set<unknown>();
      const unique = missing.filter((r) => (seen.has(r[spec.key]) ? false : (seen.add(r[spec.key]), true)));
      if (unique.length > 0) await table.bulkAdd(unique);
      added += unique.length;
      skipped += rows.length - unique.length;
    }
  });
  return { added, skipped };
}

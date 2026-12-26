import type { DBCore, DBCoreMutateRequest, DBCoreMutateResponse, DBCoreTable, IndexableType, Middleware } from 'dexie';
import type Dexie from 'dexie';

/**
 * Undo for deletes (phase 16, T82). While an action runs under `recordChanges`, this Dexie middleware
 * notes how every row it touches looked before (cascades included: a note's cards, a deck's notes).
 * `revertChanges` puts every row back exactly as it was in one transaction, so any delete in any
 * module can be undone without each repository writing its own restore.
 */
export interface JournalEntry {
  table: string;
  key: IndexableType;
  /** The row before the action; undefined when the action created it. */
  before: unknown;
}

let recording: JournalEntry[] | null = null;

const keyId = (key: IndexableType) => (typeof key === 'string' ? `s:${key}` : `j:${JSON.stringify(key)}`);

async function capture(table: DBCoreTable, req: DBCoreMutateRequest, journal: JournalEntry[]): Promise<void> {
  const name = table.name;
  let keys: IndexableType[] | undefined;
  if (req.type === 'delete') keys = req.keys as IndexableType[];
  else if (req.type === 'add' || req.type === 'put') {
    const pk = table.schema.primaryKey;
    keys = (req.keys as IndexableType[] | undefined) ?? (pk.extractKey ? req.values.map((v) => pk.extractKey!(v) as IndexableType) : undefined);
  } else if (req.type === 'deleteRange') {
    const rows = await table.query({ trans: req.trans, values: true, query: { index: table.schema.primaryKey, range: req.range } });
    const pk = table.schema.primaryKey;
    if (pk.extractKey) keys = rows.result.map((v) => pk.extractKey!(v) as IndexableType);
  }
  if (!keys) return;
  const seen = new Set(journal.filter((e) => e.table === name).map((e) => keyId(e.key)));
  const fresh = keys.filter((k) => k !== undefined && !seen.has(keyId(k)));
  if (fresh.length === 0) return;
  const before = await table.getMany({ trans: req.trans, keys: fresh });
  fresh.forEach((key, i) => journal.push({ table: name, key, before: before[i] }));
}

/** Records changes made while `recordChanges` runs. Register once with `db.use(changeJournal)`. */
export const changeJournal: Middleware<DBCore> = {
  stack: 'dbcore',
  name: 'changeJournal',
  // Below Dexie's own middlewares (hooks, live queries: levels -1 to 2), next to IndexedDB: they run first,
  // in Dexie's transaction zone, so awaiting the 'before' read here cannot lose that zone.
  level: -10,
  create(down) {
    return {
      ...down,
      table(name) {
        const table = down.table(name);
        // Sync marks are bookkeeping: an undone row gets a fresh mark of its own.
        if (name === 'syncState') return table;
        return {
          ...table,
          async mutate(req): Promise<DBCoreMutateResponse> {
            const journal = recording;
            if (journal) await capture(table, req, journal);
            const res = await table.mutate(req);
            // Auto-generated keys are only known afterwards: those rows did not exist before.
            if (journal && req.type === 'add' && res.results) {
              const seen = new Set(journal.filter((e) => e.table === name).map((e) => keyId(e.key)));
              for (const key of res.results as IndexableType[]) if (key !== undefined && !seen.has(keyId(key))) journal.push({ table: name, key, before: undefined });
            }
            return res;
          },
        };
      },
    };
  },
};

/** Runs `action` and returns how the rows it changed looked before. One recording at a time. */
export async function recordChanges(action: () => Promise<unknown> | unknown): Promise<JournalEntry[]> {
  const journal: JournalEntry[] = [];
  const previous = recording;
  recording = journal;
  try {
    await action();
  } finally {
    recording = previous;
  }
  return journal;
}

/** Puts every recorded row back as it was (and removes rows the action created). */
export async function revertChanges(db: Dexie, journal: JournalEntry[]): Promise<void> {
  if (journal.length === 0) return;
  const tables = [...new Set(journal.map((e) => e.table))];
  await db.transaction('rw', tables, async () => {
    for (const entry of [...journal].reverse()) {
      const table = db.table(entry.table);
      const inbound = table.schema.primKey.keyPath != null;
      if (entry.before === undefined) await table.delete(entry.key);
      else if (inbound) await table.put(entry.before);
      else await table.put(entry.before, entry.key);
    }
  });
}

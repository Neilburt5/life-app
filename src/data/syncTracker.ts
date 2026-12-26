import type { DBCore, DBCoreMutateRequest, DBCoreMutateResponse, DBCoreTable, IndexableType, Middleware } from 'dexie';
import type Dexie from 'dexie';
import { createClock, type Clock } from '../modules/sync/domain/hlc';

/**
 * Sync bookkeeping (phase 19, T92). A Dexie middleware notes every row a write touches in any
 * synced table; right after, the row's mark in `syncState` gets a fresh stamp and `dirty = 1`
 * (to be sent). Rows written while applying another device's changes are not marked: that
 * transaction is flagged with `markRemote`. Marks are idempotent: a mark for a write that was
 * rolled back only re-sends the row as it is.
 */
export const SYNC_STATE = 'syncState';
/** Device-local tables: settings, caches, photos (stay on the device that took them), the marks. */
export const LOCAL_TABLES: ReadonlySet<string> = new Set(['meta', 'zhStrokes', 'progressPhotos', SYNC_STATE]);

export interface SyncMark {
  /** `${table}|${key}` */
  id: string;
  table: string;
  key: string;
  stamp: string;
  /** 1 = changed here and not yet accepted by the Worker. */
  dirty: 0 | 1;
}

export const markId = (table: string, key: string) => `${table}|${key}`;

const remote = new WeakSet<object>();
/** Flags a transaction (its IDBTransaction) as applying remote changes. */
export function markRemote(idbTransaction: object): void {
  remote.add(idbTransaction);
}

/* ---------- Device id and clock ---------- */

const DEVICE_KEY = 'home.device';
let memoryDevice: string | null = null;
/** A random id for this install, used in stamps and to skip its own batches. */
export function deviceId(): string {
  const make = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = make();
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    memoryDevice ??= make();
    return memoryDevice;
  }
}

const clocks = new WeakMap<Dexie, Clock>();
const devices = new WeakMap<Dexie, string>();
/** Tests run two "devices" in one process: each database gets its own id. */
export function setDevice(db: Dexie, id: string): void {
  devices.set(db, id);
  clocks.delete(db);
}
export function clockFor(db: Dexie): Clock {
  let clock = clocks.get(db);
  if (!clock) {
    clock = createClock(devices.get(db) ?? deviceId());
    clocks.set(db, clock);
  }
  return clock;
}

/* ---------- Local change listeners (the sync agent pushes soon after) ---------- */

const listeners = new Set<() => void>();
export function onLocalChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/* ---------- Marking ---------- */

const pending = new WeakMap<Dexie, Map<string, { table: string; key: string }>>();
const scheduled = new WeakSet<Dexie>();
/** The last flush, so a caller never reads marks while an earlier flush is still writing them. */
const inflight = new WeakMap<Dexie, Promise<void>>();

function queue(db: Dexie, table: string, keys: IndexableType[]): void {
  let map = pending.get(db);
  if (!map) {
    map = new Map();
    pending.set(db, map);
  }
  for (const key of keys) if (typeof key === 'string') map.set(markId(table, key), { table, key });
  if (!scheduled.has(db)) {
    scheduled.add(db);
    setTimeout(() => void flushMarks(db), 0);
  }
}

/** Writes queued marks now, after any flush still running (the engine awaits it before reading `dirty`). */
export function flushMarks(db: Dexie): Promise<void> {
  const run = (inflight.get(db) ?? Promise.resolve()).then(() => writeMarks(db));
  inflight.set(db, run.catch(() => undefined));
  return run;
}

async function writeMarks(db: Dexie): Promise<void> {
  scheduled.delete(db);
  const map = pending.get(db);
  if (!map || map.size === 0) return;
  pending.delete(db);
  const clock = clockFor(db);
  const marks: SyncMark[] = [...map.entries()].map(([id, { table, key }]) => ({ id, table, key, stamp: clock.next(), dirty: 1 }));
  await db.table(SYNC_STATE).bulkPut(marks);
  for (const l of listeners) l();
}

async function keysOf(table: DBCoreTable, req: DBCoreMutateRequest): Promise<IndexableType[]> {
  const pk = table.schema.primaryKey;
  if (req.type === 'delete') return req.keys as IndexableType[];
  if (req.type === 'add' || req.type === 'put') {
    return (req.keys as IndexableType[] | undefined) ?? (pk.extractKey ? req.values.map((v) => pk.extractKey!(v) as IndexableType) : []);
  }
  if (req.type === 'deleteRange' && pk.extractKey) {
    const rows = await table.query({ trans: req.trans, values: true, query: { index: pk, range: req.range } });
    return rows.result.map((v) => pk.extractKey!(v) as IndexableType);
  }
  return [];
}

/** Register once per database: `this.use(syncTracker(this))`. */
export function syncTracker(db: Dexie): Middleware<DBCore> {
  return {
    stack: 'dbcore',
    name: 'syncTracker',
    // Next to IndexedDB, like the undo journal: sees every write, cascades included.
    level: -9,
    create(down) {
      return {
        ...down,
        table(name) {
          const table = down.table(name);
          if (LOCAL_TABLES.has(name)) return table;
          return {
            ...table,
            async mutate(req): Promise<DBCoreMutateResponse> {
              const fromRemote = remote.has(req.trans as object);
              const keys = fromRemote ? [] : await keysOf(table, req);
              const res = await table.mutate(req);
              if (!fromRemote) {
                const created = req.type === 'add' && res.results ? (res.results as IndexableType[]) : [];
                queue(db, name, [...keys, ...created]);
              }
              return res;
            },
          };
        },
      };
    },
  };
}

import type Dexie from 'dexie';
import type { TableSpec } from '../../../data/backupFormat';
import { clockFor, deviceId, flushMarks, markId, markRemote, setDevice, SYNC_STATE, type SyncMark } from '../../../data/syncTracker';
import { normalizeWorkerUrl, randomToken } from '../../widget/data/widgetClient';
import { isNewer } from '../domain/hlc';
import { isBatchPayload, splitIntoBatches, type Change, type Pairing } from '../domain/protocol';
import { decryptText, encryptText, newKey } from '../services/crypto';

/**
 * Sync between the owner's devices (phase 19, T92). Push: every row marked dirty goes out, in
 * encrypted batches, as it is now (or as a delete). Pull: the other devices' batches since the
 * cursor are decrypted and applied row by row when newer than what is here (last change wins).
 * Totals, streaks and balances are derived, so they follow on their own.
 */
export interface SyncConfig {
  url: string;
  vault: string;
  token: string;
  key: string;
  device: string;
  /** Last batch applied (or skipped as our own). */
  cursor: number;
  /** ISO time of the last sync that went through. */
  lastSyncAt: string | null;
  /** 'offline' | 'error' | 'gone' (the vault was deleted from another device) | null. */
  lastError: string | null;
}

export const SYNC_META_KEY = 'sync';
const TIMEOUT_MS = 20_000;

export type ActivateResult = 'ok' | 'bad-url' | 'offline' | 'error';
export type JoinResult = 'ok' | 'offline' | 'error' | 'gone';

class HttpError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

export interface EngineDeps {
  db: Dexie;
  /** The synced tables (the backup's, minus device-local ones). */
  specs: TableSpec[];
  fetch: typeof fetch;
  now?: () => Date;
  /** This device's id (tests run two devices in one process). */
  device?: string;
}

export function createSyncEngine({ db, specs, fetch: fetchFn, now = () => new Date(), device: givenDevice }: EngineDeps) {
  if (givenDevice) setDevice(db, givenDevice);
  const device = givenDevice ?? deviceId();
  const specOf = new Map(specs.map((s) => [s.name, s]));
  const meta = () => db.table('meta');
  const marks = () => db.table<SyncMark, string>(SYNC_STATE);

  async function config(): Promise<SyncConfig | null> {
    const entry = (await meta().get(SYNC_META_KEY)) as { value: SyncConfig } | undefined;
    return entry?.value ?? null;
  }
  async function save(c: SyncConfig): Promise<void> {
    await meta().put({ key: SYNC_META_KEY, value: c });
  }

  async function request(c: Pick<SyncConfig, 'url' | 'vault' | 'token'>, method: string, path = '', body?: unknown): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      return await fetchFn(`${c.url}/v/${c.vault}${path}`, {
        method,
        headers: { Authorization: `Bearer ${c.token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  /** Marks every synced row as changed now (all of them, or only rows with no mark yet). */
  async function markAll(onlyUnmarked: boolean): Promise<void> {
    const clock = clockFor(db);
    for (const spec of specs) {
      const keys = (await db.table(spec.name).toCollection().primaryKeys()).filter((k): k is string => typeof k === 'string');
      const ids = keys.map((k) => markId(spec.name, k));
      const existing = onlyUnmarked ? new Set((await marks().bulkGet(ids)).filter((m): m is SyncMark => !!m).map((m) => m.id)) : new Set<string>();
      const fresh: SyncMark[] = keys.filter((k) => !existing.has(markId(spec.name, k))).map((k) => ({ id: markId(spec.name, k), table: spec.name, key: k, stamp: clock.next(), dirty: 1 }));
      await marks().bulkPut(fresh);
    }
  }

  async function push(c: SyncConfig): Promise<void> {
    await flushMarks(db);
    const dirty = await marks().where('dirty').equals(1).toArray();
    if (dirty.length === 0) return;
    const changes: Change[] = [];
    for (const m of dirty) {
      const spec = specOf.get(m.table);
      if (!spec) continue;
      const row = await db.table(m.table).get(m.key);
      if (row === undefined) {
        changes.push({ t: m.table, k: m.key, s: m.stamp, d: 1 });
        continue;
      }
      const r = spec.toBackup ? await spec.toBackup(row, { photos: false }) : row;
      if (r !== null) changes.push({ t: m.table, k: m.key, s: m.stamp, r });
    }
    for (const batch of splitIntoBatches(changes)) {
      const data = await encryptText(c.key, c.vault, JSON.stringify({ v: 1, changes: batch }));
      const res = await request(c, 'POST', '/changes', { device: c.device, data });
      if (!res.ok) throw new HttpError(res.status);
      // Sent: clean, unless the row changed again meanwhile (then its newer stamp still waits).
      await db.transaction('rw', marks(), async () => {
        for (const ch of batch) {
          const m = await marks().get(markId(ch.t, ch.k));
          if (m && m.stamp === ch.s && m.dirty === 1) await marks().put({ ...m, dirty: 0 });
        }
      });
    }
  }

  /** Applies another device's changes; each row only if newer than what this device has. */
  async function apply(changes: Change[]): Promise<void> {
    const tables = [...new Set(changes.map((ch) => ch.t))].filter((t) => specOf.has(t));
    if (tables.length === 0) return;
    const clock = clockFor(db);
    await db.transaction('rw', [...tables.map((t) => db.table(t)), marks()], async (tx) => {
      markRemote(tx.idbtrans);
      for (const ch of changes) {
        const spec = specOf.get(ch.t);
        if (!spec) continue;
        const id = markId(ch.t, ch.k);
        clock.observe(ch.s);
        const mine = await marks().get(id);
        if (!isNewer(ch.s, mine?.stamp)) continue;
        const table = db.table(ch.t);
        if (ch.d === 1) {
          await table.delete(ch.k);
        } else {
          if (!spec.isValid(ch.r) || (ch.r as Record<string, unknown>)[spec.key] !== ch.k) continue;
          let row = (spec.fromBackup ? spec.fromBackup(ch.r) : ch.r) as Record<string, unknown>;
          // Meal photos stay on the device that took them (T87): keep this device's own.
          if (ch.t === 'meals') row = { ...row, photo: ((await table.get(ch.k)) as { photo?: unknown } | undefined)?.photo ?? null };
          await table.put(row);
        }
        await marks().put({ id, table: ch.t, key: ch.k, stamp: ch.s, dirty: 0 });
      }
    });
  }

  async function pull(c: SyncConfig): Promise<void> {
    for (;;) {
      const res = await request(c, 'GET', `/changes?after=${c.cursor}`);
      if (!res.ok) throw new HttpError(res.status);
      const page = (await res.json()) as { items: { seq: number; device: string; data: string }[]; more: boolean };
      for (const item of page.items) {
        if (item.device !== c.device) {
          const payload: unknown = JSON.parse(await decryptText(c.key, c.vault, item.data));
          if (isBatchPayload(payload)) await apply(payload.changes);
        }
        c.cursor = item.seq;
      }
      if (page.items.length > 0) await save(c);
      if (!page.more || page.items.length === 0) return;
    }
  }

  const failure = (e: unknown) => (e instanceof HttpError ? (e.status === 404 || e.status === 403 ? 'gone' : 'error') : e instanceof TypeError || (e as Error)?.name === 'AbortError' ? 'offline' : 'error');

  let running: Promise<void> | null = null;
  /** Push, then pull. One at a time; errors are kept in the config for Ajustes, never thrown. */
  function sync(): Promise<void> {
    running ??= (async () => {
      const c = await config();
      if (!c) return;
      try {
        await push(c);
        await pull(c);
        c.lastSyncAt = now().toISOString();
        c.lastError = null;
      } catch (e) {
        c.lastError = failure(e);
      }
      if ((await config())?.vault === c.vault) await save(c);
    })().finally(() => {
      running = null;
    });
    return running;
  }

  return {
    config,
    sync,

    /** First device: a new vault, every row marked, all sent. */
    async activate(urlText: string): Promise<ActivateResult> {
      const url = normalizeWorkerUrl(urlText);
      if (!url) return 'bad-url';
      const c: SyncConfig = { url, vault: randomToken(), token: randomToken(), key: newKey(), device, cursor: 0, lastSyncAt: null, lastError: null };
      try {
        const res = await request(c, 'PUT');
        if (res.status !== 201) return 'error';
      } catch (e) {
        return failure(e) === 'offline' ? 'offline' : 'error';
      }
      await flushMarks(db);
      await marks().clear();
      await markAll(false);
      await save(c);
      await sync();
      return 'ok';
    },

    /**
     * Another device: takes everything from the vault first (the first device wins where both
     * have the same row), then sends only the rows that exist here alone.
     */
    async join(p: Pairing): Promise<JoinResult> {
      const c: SyncConfig = { url: p.url, vault: p.vault, token: p.token, key: p.key, device, cursor: 0, lastSyncAt: null, lastError: null };
      try {
        const res = await request(c, 'PUT');
        if (res.status === 201) {
          // The vault was gone (deleted from the other device): don't leave an empty one behind.
          await request(c, 'DELETE');
          return 'gone';
        }
        if (res.status !== 204) return res.status === 403 ? 'gone' : 'error';
        await flushMarks(db);
        await marks().clear();
        await pull(c);
      } catch (e) {
        const f = failure(e);
        return f === 'offline' ? 'offline' : f === 'gone' ? 'gone' : 'error';
      }
      await markAll(true);
      await save(c);
      await sync();
      return 'ok';
    },

    /** What the other device needs (without the widget part, which the caller adds). */
    async pairing(): Promise<Pairing | null> {
      const c = await config();
      return c ? { url: c.url, vault: c.vault, token: c.token, key: c.key } : null;
    },

    /** Stops syncing here; with `deleteRemote`, also deletes the vault (every device stops). */
    async leave(deleteRemote: boolean): Promise<boolean> {
      const c = await config();
      if (!c) return true;
      if (deleteRemote) {
        try {
          const res = await request(c, 'DELETE');
          if (!res.ok) return false;
        } catch {
          return false;
        }
      }
      await meta().delete(SYNC_META_KEY);
      await marks().clear();
      return true;
    },
  };
}

export type SyncEngine = ReturnType<typeof createSyncEngine>;

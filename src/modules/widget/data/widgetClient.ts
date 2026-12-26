/**
 * Widget sync on the phone (phase 14). Device-local, in localStorage, never in the backup (a
 * restored phone activates again, like push). Uploads are best effort: failures are silent, the
 * last version waits as `pending` and goes out on the next chance (change, online, app opened).
 */
import type { TodaySummary } from '../../../../sync-worker/src/protocol';

export const STORAGE_KEY = 'widget.sync';
/** Give up on a request after this long; the summary stays pending. */
const TIMEOUT_MS = 10_000;
/** After a 429 (more than one write a second), try again this much later. */
const RETRY_MS = 1_500;

export interface WidgetConfig {
  /** Worker base URL, https, no trailing slash. */
  workerUrl: string;
  /** Read id: the secret address. */
  id: string;
  /** Write secret: only ever in the Authorization header. */
  secret: string;
}

export interface WidgetState {
  config: WidgetConfig | null;
  /** ISO time of the last upload the Worker accepted. */
  lastOkAt: string | null;
  /** The newest summary not yet accepted (JSON as it will be sent). */
  pending: string | null;
  /** The last accepted summary without `at`, to skip uploads that change nothing. */
  lastSent: string | null;
  /** A server copy still to delete after "Desactivar y borrar" failed offline. */
  pendingDelete: WidgetConfig | null;
}

const EMPTY: WidgetState = { config: null, lastOkAt: null, pending: null, lastSent: null, pendingDelete: null };

export interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface ClientDeps {
  storage: KeyValue;
  fetch: typeof fetch;
  now?: () => Date;
  /** Random bytes (crypto.getRandomValues). */
  random?: (bytes: Uint8Array<ArrayBuffer>) => void;
  setTimer?: (fn: () => void, ms: number) => void;
}

/** 32 random bytes as base64url: 43 URL-safe characters. */
export function randomToken(random: (b: Uint8Array<ArrayBuffer>) => void = (b) => crypto.getRandomValues(b)): string {
  const bytes = new Uint8Array(32);
  random(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** The Worker URL as typed: https only (http only for localhost), no path, no trailing slash. null if unusable. */
export function normalizeWorkerUrl(text: string): string | null {
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    return null;
  }
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) return null;
  if (url.search || url.hash || url.username || url.password) return null;
  return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
}

/** The URL the widget reads. */
export const readUrl = (config: WidgetConfig): string => `${config.workerUrl}/s/${config.id}`;

/** The summary without its upload time: equal keys mean nothing changed. */
const contentKey = (s: TodaySummary): string => JSON.stringify({ ...s, at: '' });

export function createWidgetClient(deps: ClientDeps) {
  const now = deps.now ?? (() => new Date());
  const setTimer = deps.setTimer ?? ((fn, ms) => void setTimeout(fn, ms));
  const listeners = new Set<() => void>();
  let state: WidgetState = load();
  let flushing: Promise<void> | null = null;
  let again = false;

  function load(): WidgetState {
    try {
      const raw = deps.storage.getItem(STORAGE_KEY);
      const v = raw ? (JSON.parse(raw) as Partial<WidgetState>) : {};
      return { ...EMPTY, ...v };
    } catch {
      return EMPTY;
    }
  }

  function set(patch: Partial<WidgetState>) {
    state = { ...state, ...patch };
    try {
      deps.storage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage full or blocked: keep going in memory; nothing else depends on it.
    }
    listeners.forEach((l) => l());
  }

  async function request(method: 'PUT' | 'DELETE', config: WidgetConfig, body?: string): Promise<number | null> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await deps.fetch(readUrl(config), {
        method, body, signal: ctrl.signal, cache: 'no-store',
        headers: { Authorization: `Bearer ${config.secret}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      });
      return res.status;
    } catch {
      return null; // offline, timeout, DNS…
    } finally {
      clearTimeout(timer);
    }
  }

  async function flushOnce(): Promise<void> {
    const del = state.pendingDelete;
    if (del) {
      const status = await request('DELETE', del);
      if (status !== null && (status < 500 || status === 404)) set({ pendingDelete: null });
    }
    const { config, pending } = state;
    if (!config || !pending) return;
    const status = await request('PUT', config, pending);
    // The config may have changed while the request was out (deactivated): ignore the answer then.
    if (state.config !== config) return;
    if (status !== null && status >= 200 && status < 300) {
      set({ lastOkAt: now().toISOString(), lastSent: contentKey(JSON.parse(pending) as TodaySummary), pending: state.pending === pending ? null : state.pending });
    } else if (status === 429) {
      setTimer(() => void flush(), RETRY_MS);
    } else if (status !== null && status >= 400 && status < 500) {
      // Rejected as it is (bad shape, too large, wrong secret): retrying the same body cannot help.
      if (state.pending === pending) set({ pending: null });
    }
    // Network or server error: stays pending for the next chance.
  }

  /** Sends what is pending (a delete, then the newest summary). One at a time; calls during one run it again. */
  function flush(): Promise<void> {
    if (flushing) {
      again = true;
      return flushing;
    }
    flushing = (async () => {
      try {
        do {
          again = false;
          await flushOnce();
        } while (again && (state.pending || state.pendingDelete));
      } finally {
        flushing = null;
      }
    })();
    return flushing;
  }

  return {
    getState: (): WidgetState => state,
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /** New random id and secret for this Worker URL. Returns false if the URL is unusable. */
    activate(workerUrlText: string): boolean {
      const workerUrl = normalizeWorkerUrl(workerUrlText);
      if (!workerUrl) return false;
      const random = deps.random;
      set({ config: { workerUrl, id: randomToken(random), secret: randomToken(random) }, lastOkAt: null, pending: null, lastSent: null });
      return true;
    },

    /** Takes the other device's widget address and secret (sync pairing, T92), unless this one already has its own. */
    adopt(config: WidgetConfig): boolean {
      if (state.config) return false;
      const workerUrl = normalizeWorkerUrl(config.workerUrl);
      if (!workerUrl || !/^[A-Za-z0-9_-]{32,128}$/.test(config.id) || config.secret.length < 32) return false;
      set({ config: { workerUrl, id: config.id, secret: config.secret }, lastOkAt: null, pending: null, lastSent: null });
      return true;
    },

    /** Stops uploading and asks the Worker to delete the summary. Resolves true once deleted (else retried later). */
    async deactivate(): Promise<boolean> {
      if (!state.config) return true;
      set({ pendingDelete: state.config, config: null, pending: null, lastSent: null, lastOkAt: null });
      await flush();
      return state.pendingDelete === null;
    },

    /**
     * Queues `summary` and sends it. Skipped when it says the same as the last accepted one,
     * unless `force` (opening the app refreshes `at`, so the widget sees the app is alive).
     */
    publish(summary: TodaySummary, force = false): Promise<void> {
      if (!state.config) return Promise.resolve();
      if (!force && !state.pending && contentKey(summary) === state.lastSent) return Promise.resolve();
      set({ pending: JSON.stringify(summary) });
      return flush();
    },

    flush,
  };
}

export type WidgetClient = ReturnType<typeof createWidgetClient>;

let shared: WidgetClient | null = null;
/** The app's client (localStorage + fetch). */
export function widgetClient(): WidgetClient {
  shared ??= createWidgetClient({ storage: localStorage, fetch: (...a) => fetch(...a) });
  return shared;
}

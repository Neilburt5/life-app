/**
 * What travels between the owner's devices (T92), always encrypted. Pure: no Dexie, no DOM.
 * A batch is a list of changes; a change is the whole row as in the backup (or a delete) with the
 * stamp of the change on the device that made it. Rows are applied only if newer than what is there.
 */

export interface Change {
  /** Table name (as in the backup). */
  t: string;
  /** Primary key. */
  k: string;
  /** Stamp (hlc.ts). */
  s: string;
  /** The row in backup form; absent for deletes. */
  r?: unknown;
  /** 1 = deleted. */
  d?: 1;
}

export interface BatchPayload {
  v: 1;
  changes: Change[];
}

/** Rows per batch are capped by size, so a first sync of a large history goes out in parts. */
export const MAX_BATCH_TEXT = 400_000;

export function splitIntoBatches(changes: Change[], maxText: number = MAX_BATCH_TEXT): Change[][] {
  const batches: Change[][] = [];
  let current: Change[] = [];
  let size = 0;
  for (const change of changes) {
    const length = JSON.stringify(change).length + 1;
    if (current.length > 0 && size + length > maxText) {
      batches.push(current);
      current = [];
      size = 0;
    }
    current.push(change);
    size += length;
  }
  if (current.length > 0) batches.push(current);
  return batches;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function isBatchPayload(v: unknown): v is BatchPayload {
  return isObj(v) && v.v === 1 && Array.isArray(v.changes) && v.changes.every((c) =>
    isObj(c) && typeof c.t === 'string' && typeof c.k === 'string' && typeof c.s === 'string' && (c.d === 1 ? c.r === undefined : isObj(c.r)));
}

/* ---------- Pairing ---------- */

export interface WidgetPairing {
  workerUrl: string;
  id: string;
  secret: string;
}

/** Everything another device needs to join: it travels in a link's #fragment, never to a server. */
export interface Pairing {
  /** Worker base URL. */
  url: string;
  vault: string;
  token: string;
  /** AES-GCM key, base64url. */
  key: string;
  /** The widget's address and write secret, so both devices publish the same summary. */
  widget?: WidgetPairing;
}

const TOKEN = /^[A-Za-z0-9_-]{32,128}$/;
const b64url = (text: string) => btoa(unescape(encodeURIComponent(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (code: string) => decodeURIComponent(escape(atob(code.replace(/-/g, '+').replace(/_/g, '/'))));

export function encodePairing(p: Pairing): string {
  return b64url(JSON.stringify(p));
}

/** The pairing in a code or in a whole link (…#/emparejar?c=CODE); null if it is not one. */
export function decodePairing(text: string): Pairing | null {
  const trimmed = text.trim();
  const code = /[?&]c=([A-Za-z0-9_-]+)/.exec(trimmed)?.[1] ?? trimmed;
  let p: unknown;
  try {
    p = JSON.parse(fromB64url(code));
  } catch {
    return null;
  }
  if (!isObj(p) || typeof p.url !== 'string' || !/^https?:\/\/[^\s/]+$/.test(p.url)) return null;
  if (typeof p.vault !== 'string' || !TOKEN.test(p.vault) || typeof p.token !== 'string' || !TOKEN.test(p.token)) return null;
  if (typeof p.key !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(p.key)) return null;
  const w = p.widget;
  const widget = isObj(w) && typeof w.workerUrl === 'string' && typeof w.id === 'string' && typeof w.secret === 'string'
    ? { workerUrl: w.workerUrl, id: w.id, secret: w.secret }
    : undefined;
  return { url: p.url, vault: p.vault, token: p.token, key: p.key, ...(widget ? { widget } : {}) };
}

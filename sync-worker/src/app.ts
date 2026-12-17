import { ID_PATTERN, isTodaySummary, MAX_SUMMARY_BYTES } from './protocol';

/**
 * Read-only Hoy summary for the iPhone widget (phase 14).
 *   PUT    /s/<id>  Authorization: Bearer <secret>  stores the summary (shape-checked, ≤ 8 KB)
 *   GET    /s/<id>  no auth                         the summary, Cache-Control: no-store; 404 if none
 *   DELETE /s/<id>  Authorization: Bearer <secret>  forgets it
 * The first PUT to a new id sets its secret (only its SHA-256 is stored); later writes must match.
 * The secret is never part of a URL. One write per second per id.
 */

/** What KV holds per id. */
export interface Entry {
  tokenHash: string;
  /** The summary exactly as received (already checked). */
  summary: string;
  /** ms since epoch of the last write, for the rate limit. */
  writtenAt: number;
}

export interface Store {
  get(id: string): Promise<Entry | null>;
  put(id: string, entry: Entry): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface SyncOptions {
  store: Store;
  /** Origins allowed to write and delete (CORS). */
  origins: string[];
  now?: () => number;
}

export const MIN_WRITE_INTERVAL_MS = 1000;
/** The app sends 43 characters (32 random bytes). */
export const MIN_SECRET_LENGTH = 32;

async function sha256(text: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return [...digest].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Equal strings, without stopping at the first difference. */
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function createSyncApp({ store, origins, now = () => Date.now() }: SyncOptions) {
  /** CORS only for the app's origin, and only for writes (GET needs none). */
  const cors = (req: Request): Record<string, string> => {
    const origin = req.headers.get('Origin') ?? '';
    return origins.includes(origin)
      ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'PUT, DELETE', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' }
      : {};
  };
  const reply = (req: Request, status: number, error?: string, extra: Record<string, string> = {}) =>
    new Response(error ? JSON.stringify({ error }) : null, { status, headers: { ...(error ? { 'Content-Type': 'application/json' } : {}), ...cors(req), ...extra } });
  const secretOf = (req: Request) => /^Bearer (\S+)$/.exec(req.headers.get('Authorization') ?? '')?.[1] ?? null;

  async function fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const match = /^\/s\/([^/]+)$/.exec(url.pathname);
    if (!match) return reply(req, 404, 'not found');
    const id = match[1];
    if (!ID_PATTERN.test(id)) return reply(req, 404, 'not found');

    switch (req.method) {
      case 'OPTIONS':
        return new Response(null, { status: 204, headers: cors(req) });

      case 'GET': {
        const entry = await store.get(id);
        if (!entry) return new Response(JSON.stringify({ error: 'not found' }), { status: 404, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
        return new Response(entry.summary, { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
      }

      case 'PUT': {
        const secret = secretOf(req);
        if (!secret || secret.length < MIN_SECRET_LENGTH) return reply(req, 401, 'missing secret');
        const declared = Number(req.headers.get('Content-Length') ?? 0);
        if (declared > MAX_SUMMARY_BYTES) return reply(req, 413, 'too large');
        const bytes = new Uint8Array(await req.arrayBuffer());
        if (bytes.length > MAX_SUMMARY_BYTES) return reply(req, 413, 'too large');
        let body: unknown;
        try {
          body = JSON.parse(new TextDecoder().decode(bytes));
        } catch {
          return reply(req, 400, 'bad json');
        }
        if (!isTodaySummary(body)) return reply(req, 400, 'bad summary');
        const hash = await sha256(secret);
        const entry = await store.get(id);
        if (entry && !same(hash, entry.tokenHash)) return reply(req, 403, 'wrong secret');
        const t = now();
        if (entry && t - entry.writtenAt < MIN_WRITE_INTERVAL_MS) return reply(req, 429, 'too many writes', { 'Retry-After': '1' });
        await store.put(id, { tokenHash: hash, summary: JSON.stringify(body), writtenAt: t });
        return reply(req, 204);
      }

      case 'DELETE': {
        const secret = secretOf(req);
        if (!secret) return reply(req, 401, 'missing secret');
        const entry = await store.get(id);
        if (!entry) return reply(req, 204);
        if (!same(await sha256(secret), entry.tokenHash)) return reply(req, 403, 'wrong secret');
        await store.delete(id);
        return reply(req, 204);
      }

      default:
        return reply(req, 405, 'method not allowed', { Allow: 'GET, PUT, DELETE, OPTIONS' });
    }
  }

  return { fetch };
}

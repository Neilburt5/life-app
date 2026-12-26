/**
 * Encrypted sync between the owner's devices (phase 19, T92). The Worker keeps an ordered log of
 * change batches per vault; every batch is encrypted on the device (AES-GCM, key never sent), so
 * the Worker stores and returns opaque text only.
 *   PUT    /v/<vault>                   Bearer <token>  create the vault (first call sets the token) or check it
 *   POST   /v/<vault>/changes           Bearer <token>  { device, data } -> { seq }
 *   GET    /v/<vault>/changes?after=<n> Bearer <token>  { items: [{ seq, device, data }], more }
 *   DELETE /v/<vault>                   Bearer <token>  forget the vault and all its batches
 * Only the token's SHA-256 is stored. CORS only for the app's origins.
 */

export const VAULT_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;
export const DEVICE_PATTERN = /^[A-Za-z0-9_-]{4,64}$/;
/** One encrypted batch (base64 text). The app sends at most ~400 KB of rows per batch. */
export const MAX_BATCH_CHARS = 1_000_000;
/** One page of GET: at most this many batches or about this much text. */
export const PAGE_ITEMS = 200;
export const PAGE_CHARS = 4_000_000;
export const MIN_TOKEN_LENGTH = 32;

export interface VaultItem {
  seq: number;
  device: string;
  data: string;
}

export interface VaultStore {
  getVault(vault: string): Promise<{ tokenHash: string } | null>;
  createVault(vault: string, tokenHash: string, at: number): Promise<void>;
  deleteVault(vault: string): Promise<void>;
  append(vault: string, device: string, data: string, at: number): Promise<number>;
  /** Batches after `after`, oldest first, at most `limit`. */
  list(vault: string, after: number, limit: number): Promise<VaultItem[]>;
}

export interface VaultOptions {
  store: VaultStore;
  origins: string[];
  now?: () => number;
}

async function sha256(text: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return [...digest].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function createVaultApp({ store, origins, now = () => Date.now() }: VaultOptions) {
  const cors = (req: Request): Record<string, string> => {
    const origin = req.headers.get('Origin') ?? '';
    return origins.includes(origin)
      ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' }
      : {};
  };
  const json = (req: Request, status: number, body: unknown) =>
    new Response(body === null ? null : JSON.stringify(body), { status, headers: { ...(body === null ? {} : { 'Content-Type': 'application/json' }), 'Cache-Control': 'no-store', ...cors(req) } });
  const error = (req: Request, status: number, message: string) => json(req, status, { error: message });
  const tokenOf = (req: Request) => /^Bearer (\S+)$/.exec(req.headers.get('Authorization') ?? '')?.[1] ?? null;

  /** null when the token opens the vault; else the error response. */
  async function authorize(req: Request, vault: string): Promise<Response | null> {
    const token = tokenOf(req);
    if (!token) return error(req, 401, 'missing token');
    const found = await store.getVault(vault);
    if (!found) return error(req, 404, 'no vault');
    if (!same(await sha256(token), found.tokenHash)) return error(req, 403, 'wrong token');
    return null;
  }

  async function fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const match = /^\/v\/([^/]+)(\/changes)?$/.exec(url.pathname);
    if (!match || !VAULT_PATTERN.test(match[1])) return error(req, 404, 'not found');
    const [, vault, changes] = match;
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });

    if (!changes) {
      if (req.method === 'PUT') {
        const token = tokenOf(req);
        if (!token || token.length < MIN_TOKEN_LENGTH) return error(req, 401, 'missing token');
        const hash = await sha256(token);
        const found = await store.getVault(vault);
        if (!found) {
          await store.createVault(vault, hash, now());
          return json(req, 201, null);
        }
        return same(hash, found.tokenHash) ? json(req, 204, null) : error(req, 403, 'wrong token');
      }
      if (req.method === 'DELETE') {
        const denied = await authorize(req, vault);
        if (denied) return denied.status === 404 ? json(req, 204, null) : denied;
        await store.deleteVault(vault);
        return json(req, 204, null);
      }
      return error(req, 405, 'method not allowed');
    }

    if (req.method === 'POST') {
      const denied = await authorize(req, vault);
      if (denied) return denied;
      if (Number(req.headers.get('Content-Length') ?? 0) > MAX_BATCH_CHARS + 200) return error(req, 413, 'too large');
      const text = await req.text();
      if (text.length > MAX_BATCH_CHARS + 200) return error(req, 413, 'too large');
      let body: unknown;
      try {
        body = JSON.parse(text);
      } catch {
        return error(req, 400, 'bad json');
      }
      const b = body as { device?: unknown; data?: unknown };
      if (typeof b?.data === 'string' && b.data.length > MAX_BATCH_CHARS) return error(req, 413, 'too large');
      if (typeof b !== 'object' || b === null || typeof b.device !== 'string' || !DEVICE_PATTERN.test(b.device) || typeof b.data !== 'string' || b.data.length === 0 || b.data.length > MAX_BATCH_CHARS || !/^[A-Za-z0-9+/=]+$/.test(b.data)) {
        return error(req, 400, 'bad batch');
      }
      const seq = await store.append(vault, b.device, b.data, now());
      return json(req, 200, { seq });
    }

    if (req.method === 'GET') {
      const denied = await authorize(req, vault);
      if (denied) return denied;
      const after = Number(url.searchParams.get('after') ?? 0);
      if (!Number.isInteger(after) || after < 0) return error(req, 400, 'bad cursor');
      const rows = await store.list(vault, after, PAGE_ITEMS + 1);
      const items: VaultItem[] = [];
      let chars = 0;
      for (const row of rows.slice(0, PAGE_ITEMS)) {
        if (items.length > 0 && chars + row.data.length > PAGE_CHARS) break;
        items.push(row);
        chars += row.data.length;
      }
      return json(req, 200, { items, more: items.length < rows.length });
    }

    return error(req, 405, 'method not allowed');
  }

  return { fetch };
}

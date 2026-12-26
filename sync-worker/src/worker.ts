import { createSyncApp, type Entry } from './app';
import { createVaultApp, type VaultItem } from './vault';

/** The bits of the Workers runtime used here (no @cloudflare/workers-types needed). */
interface KVNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}
interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { last_row_id: number } }>;
}
interface D1Database {
  prepare(sql: string): D1Statement;
  batch(statements: D1Statement[]): Promise<unknown>;
}

export interface Env {
  SUMMARIES: KVNamespace;
  /** Encrypted sync log (phase 19). */
  VAULT: D1Database;
  /** Comma-separated origins allowed to write (CORS). */
  ALLOWED_ORIGINS: string;
}

const key = (id: string) => `s:${id}`;

export default {
  fetch(req: Request, env: Env): Promise<Response> {
    const origins = env.ALLOWED_ORIGINS.split(',').map((o) => o.trim());
    if (new URL(req.url).pathname.startsWith('/v/')) {
      return createVaultApp({
        origins,
        store: {
          getVault: async (vault) => {
            const row = await env.VAULT.prepare('SELECT token_hash FROM vaults WHERE id = ?').bind(vault).first<{ token_hash: string }>();
            return row ? { tokenHash: row.token_hash } : null;
          },
          createVault: async (vault, tokenHash, at) => {
            await env.VAULT.prepare('INSERT INTO vaults (id, token_hash, created_at) VALUES (?, ?, ?)').bind(vault, tokenHash, at).run();
          },
          deleteVault: async (vault) => {
            await env.VAULT.batch([
              env.VAULT.prepare('DELETE FROM changes WHERE vault = ?').bind(vault),
              env.VAULT.prepare('DELETE FROM vaults WHERE id = ?').bind(vault),
            ]);
          },
          append: async (vault, device, data, at) => {
            const res = await env.VAULT.prepare('INSERT INTO changes (vault, device, data, at) VALUES (?, ?, ?, ?)').bind(vault, device, data, at).run();
            return res.meta.last_row_id;
          },
          list: async (vault, after, limit) => {
            const res = await env.VAULT.prepare('SELECT seq, device, data FROM changes WHERE vault = ? AND seq > ? ORDER BY seq LIMIT ?').bind(vault, after, limit).all<VaultItem>();
            return res.results;
          },
        },
      }).fetch(req);
    }
    return createSyncApp({
      store: {
        get: async (id) => {
          const raw = await env.SUMMARIES.get(key(id));
          return raw ? (JSON.parse(raw) as Entry) : null;
        },
        put: (id, entry) => env.SUMMARIES.put(key(id), JSON.stringify(entry)),
        delete: (id) => env.SUMMARIES.delete(key(id)),
      },
      origins,
    }).fetch(req);
  },
};

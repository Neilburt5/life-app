import { createSyncApp, type Entry } from './app';

/** The bits of the Workers runtime used here (no @cloudflare/workers-types needed). */
interface KVNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface Env {
  SUMMARIES: KVNamespace;
  /** Comma-separated origins allowed to write (CORS). */
  ALLOWED_ORIGINS: string;
}

const key = (id: string) => `s:${id}`;

export default {
  fetch(req: Request, env: Env): Promise<Response> {
    return createSyncApp({
      store: {
        get: async (id) => {
          const raw = await env.SUMMARIES.get(key(id));
          return raw ? (JSON.parse(raw) as Entry) : null;
        },
        put: (id, entry) => env.SUMMARIES.put(key(id), JSON.stringify(entry)),
        delete: (id) => env.SUMMARIES.delete(key(id)),
      },
      origins: env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()),
    }).fetch(req);
  },
};

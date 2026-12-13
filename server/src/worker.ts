import { createApp, type State } from './app';
import { sendPush, type VapidKeys } from './webpush';

/** The bits of the Workers runtime used here (no @cloudflare/workers-types needed). */
interface KVNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}
interface ScheduledController {
  scheduledTime: number;
}
interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

export interface Env {
  STATE: KVNamespace;
  /** Secret (wrangler secret put): the VAPID private key as JWK JSON. Never in the repo. */
  VAPID_PRIVATE_JWK: string;
  VAPID_PUBLIC_KEY: string;
  VAPID_SUBJECT: string;
  /** Comma-separated origins allowed to call the API. */
  ALLOWED_ORIGINS: string;
}

/** All devices live in one KV key: one read per minute keeps the free plan's limits far away. */
const KEY = 'devices';

function app(env: Env) {
  const keys: VapidKeys = { privateJwk: JSON.parse(env.VAPID_PRIVATE_JWK) as JsonWebKey, publicKey: env.VAPID_PUBLIC_KEY, subject: env.VAPID_SUBJECT };
  return createApp({
    store: {
      load: async () => JSON.parse((await env.STATE.get(KEY)) ?? '{}') as State,
      save: (state) => env.STATE.put(KEY, JSON.stringify(state)),
    },
    send: (subscription, payload) => sendPush(subscription, JSON.stringify(payload), keys, new Date()),
    origins: env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()),
  });
}

export default {
  fetch(req: Request, env: Env): Promise<Response> {
    return app(env).fetch(req);
  },
  scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext): void {
    ctx.waitUntil(app(env).scheduled(new Date(controller.scheduledTime)));
  },
};

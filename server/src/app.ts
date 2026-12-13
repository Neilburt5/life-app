import { type DeviceSync, isDeviceSync, isSubscription, LIMITS, type PushPayload, type PushReminder, type SubscriptionJson } from './protocol';
import { dueReminders, localMinute } from './schedule';
import { b64urlEncode } from './webpush';

/** One registered phone. The token itself is never stored, only its SHA-256. */
export interface Device extends DeviceSync {
  id: string;
  tokenHash: string;
  subscription: SubscriptionJson;
  createdAt: string;
  updatedAt: string;
}

export type State = Record<string, Device>;

export interface Store {
  load(): Promise<State>;
  save(state: State): Promise<void>;
}

/** Sends a payload; returns the push service status. */
export type Sender = (subscription: SubscriptionJson, payload: PushPayload) => Promise<number>;

export interface AppOptions {
  store: Store;
  send: Sender;
  /** Origins allowed to call the API (CORS). */
  origins: string[];
  now?: () => Date;
}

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

/** Subscription gone: the device is forgotten. */
const GONE = new Set([404, 410]);

export function createApp({ store, send, origins, now = () => new Date() }: AppOptions) {
  const cors = (req: Request): Record<string, string> => {
    const origin = req.headers.get('Origin') ?? '';
    return origins.includes(origin)
      ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, PUT, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' }
      : {};
  };
  const json = (req: Request, status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...cors(req) } });

  async function readJson(req: Request): Promise<unknown> {
    const text = await req.text();
    if (text.length > 200_000) throw new Error('too large');
    return JSON.parse(text);
  }

  async function authorized(req: Request, state: State, id: string): Promise<Device | null> {
    const device = state[id];
    const token = /^Bearer (.+)$/.exec(req.headers.get('Authorization') ?? '')?.[1];
    if (!device || !token) return null;
    return same(await sha256(token), device.tokenHash) ? device : null;
  }

  async function fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
    if (url.pathname === '/health') return json(req, 200, { ok: true });

    try {
      if (req.method === 'POST' && url.pathname === '/devices') {
        const body = (await readJson(req)) as { subscription?: unknown };
        if (!isSubscription(body?.subscription)) return json(req, 400, { error: 'bad subscription' });
        const state = await store.load();
        if (Object.keys(state).length >= LIMITS.devices) return json(req, 429, { error: 'too many devices' });
        const id = crypto.randomUUID();
        const token = b64urlEncode(crypto.getRandomValues(new Uint8Array(32)));
        const at = now().toISOString();
        state[id] = { id, tokenHash: await sha256(token), subscription: body.subscription, timeZone: 'Europe/Madrid', reminders: [], skips: {}, createdAt: at, updatedAt: at };
        await store.save(state);
        return json(req, 201, { id, token });
      }

      const m = /^\/devices\/([0-9a-f-]{36})(\/test)?$/.exec(url.pathname);
      if (!m) return json(req, 404, { error: 'not found' });
      const state = await store.load();
      const device = await authorized(req, state, m[1]);
      if (!device) return json(req, 401, { error: 'unauthorized' });

      if (req.method === 'PUT' && !m[2]) {
        const body = (await readJson(req)) as DeviceSync & { subscription?: unknown };
        if (!isDeviceSync(body)) return json(req, 400, { error: 'bad sync' });
        if (body.subscription !== undefined && !isSubscription(body.subscription)) return json(req, 400, { error: 'bad subscription' });
        state[device.id] = {
          ...device, timeZone: body.timeZone, reminders: body.reminders, skips: body.skips,
          subscription: (body.subscription as SubscriptionJson | undefined) ?? device.subscription, updatedAt: now().toISOString(),
        };
        await store.save(state);
        return json(req, 200, { ok: true, reminders: body.reminders.length });
      }
      if (req.method === 'POST' && m[2]) {
        const status = await send(device.subscription, { title: 'Life App', body: 'Los avisos funcionan.', url: '/life-app/#/ajustes', tag: 'test' });
        if (GONE.has(status)) {
          delete state[device.id];
          await store.save(state);
        }
        return json(req, 200, { status });
      }
      if (req.method === 'DELETE' && !m[2]) {
        delete state[device.id];
        await store.save(state);
        return json(req, 200, { ok: true });
      }
      return json(req, 405, { error: 'method not allowed' });
    } catch {
      return json(req, 400, { error: 'bad request' });
    }
  }

  /** Runs every minute: sends what is due at that minute in each device's time zone. */
  async function scheduled(at: Date): Promise<{ sent: number; removed: number }> {
    const state = await store.load();
    let sent = 0;
    let removed = 0;
    for (const device of Object.values(state)) {
      let due: PushReminder[];
      try {
        due = dueReminders(device.reminders, device.skips, localMinute(at, device.timeZone));
      } catch {
        continue; // unknown time zone
      }
      for (const r of due) {
        const status = await send(device.subscription, { title: r.title, body: r.body, url: r.url, tag: r.id });
        if (GONE.has(status)) {
          delete state[device.id];
          removed++;
          break;
        }
        if (status >= 200 && status < 300) sent++;
      }
    }
    if (removed > 0) await store.save(state);
    return { sent, removed };
  }

  return { fetch, scheduled };
}

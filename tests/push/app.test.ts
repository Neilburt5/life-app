import { describe, expect, it } from 'vitest';
import { createApp, type State } from '../../server/src/app';
import type { PushPayload, SubscriptionJson } from '../../server/src/protocol';

const ORIGIN = 'https://neilburt5.github.io';
const sub: SubscriptionJson = { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: 'BKey', auth: 'auth' } };

function setup(statusFor: (s: SubscriptionJson) => number = () => 201) {
  let state: State = {};
  const sent: PushPayload[] = [];
  const app = createApp({
    store: { load: async () => structuredClone(state), save: async (s) => { state = structuredClone(s); } },
    send: async (s, p) => { sent.push(p); return statusFor(s); },
    origins: [ORIGIN],
    now: () => new Date('2026-12-14T10:00:00Z'),
  });
  const call = (method: string, path: string, body?: unknown, token?: string) => app.fetch(new Request(`https://w.example${path}`, {
    method, body: body === undefined ? undefined : JSON.stringify(body),
    headers: { Origin: ORIGIN, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  }));
  return { app, call, sent, state: () => state };
}

const sync = {
  timeZone: 'Europe/Madrid',
  reminders: [
    { id: 'h1|r1', title: '💧 Beber agua', body: '8 vasos', url: '/life-app/#/habitos', group: 'habit:h1', schedule: { type: 'every', hours: 2, from: '09:00', to: '13:00', days: [] } },
    { id: 'chinese', title: '汉 Chino', body: 'Hora de repasar', url: '/life-app/#/chino', group: 'chinese', schedule: { type: 'at', time: '11:00', days: [1, 2, 3, 4, 5] } },
  ],
  skips: {},
};

describe('push worker', () => {
  it('registers a device, syncs with its token and rejects others', async () => {
    const { call, state } = setup();
    const res = await call('POST', '/devices', { subscription: sub });
    expect(res.status).toBe(201);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    const { id, token } = (await res.json()) as { id: string; token: string };
    expect(state()[id].tokenHash).not.toContain(token);

    expect((await call('PUT', `/devices/${id}`, sync)).status).toBe(401);
    expect((await call('PUT', `/devices/${id}`, sync, 'wrong')).status).toBe(401);
    expect((await call('PUT', `/devices/${id}`, { ...sync, skips: { x: 'mañana' } }, token)).status).toBe(400);
    expect((await call('PUT', `/devices/${id}`, sync, token)).status).toBe(200);
    expect(state()[id].reminders).toHaveLength(2);
    expect((await call('POST', '/devices', { subscription: { endpoint: 'http://insecure' } })).status).toBe(400);
  });

  it('sends due reminders each minute in local time, honours skips and forgets gone subscriptions', async () => {
    const t = setup();
    const { id, token } = (await (await t.call('POST', '/devices', { subscription: sub })).json()) as { id: string; token: string };
    await t.call('PUT', `/devices/${id}`, sync, token);
    // 11:00 Madrid on a Monday = 10:00 UTC: water (every 2 h from 09:00) and Chinese.
    expect(await t.app.scheduled(new Date('2026-12-14T10:00:00Z'))).toEqual({ sent: 2, removed: 0 });
    expect(t.sent.map((p) => p.tag)).toEqual(['h1|r1', 'chinese']);
    expect(await t.app.scheduled(new Date('2026-12-14T10:01:00Z'))).toEqual({ sent: 0, removed: 0 });
    // Saturday: no Chinese; habit done today -> skipped.
    await t.call('PUT', `/devices/${id}`, { ...sync, skips: { 'habit:h1': '2026-12-19' } }, token);
    expect(await t.app.scheduled(new Date('2026-12-19T10:00:00Z'))).toEqual({ sent: 0, removed: 0 });

    const gone = setup(() => 410);
    const d = (await (await gone.call('POST', '/devices', { subscription: sub })).json()) as { id: string; token: string };
    await gone.call('PUT', `/devices/${d.id}`, sync, d.token);
    expect(await gone.app.scheduled(new Date('2026-12-14T10:00:00Z'))).toEqual({ sent: 0, removed: 1 });
    expect(gone.state()).toEqual({});
  });

  it('sends a test push and deletes a device', async () => {
    const { call, sent, state } = setup();
    const { id, token } = (await (await call('POST', '/devices', { subscription: sub })).json()) as { id: string; token: string };
    expect(await (await call('POST', `/devices/${id}/test`, undefined, token)).json()).toEqual({ status: 201 });
    expect(sent[0].tag).toBe('test');
    expect((await call('DELETE', `/devices/${id}`, undefined, token)).status).toBe(200);
    expect(state()).toEqual({});
    expect((await call('OPTIONS', '/devices')).headers.get('Access-Control-Allow-Methods')).toContain('PUT');
    expect((await call('GET', '/nope')).status).toBe(404);
  });
});

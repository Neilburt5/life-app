import { describe, expect, it } from 'vitest';
import { createSyncApp, type Entry } from '../../sync-worker/src/app';
import { buildSummary } from '../../src/modules/widget/domain/summary';

const ORIGIN = 'https://neilburt5.github.io';
const ID = 'a'.repeat(43);
const SECRET = 'S'.repeat(43);
const summary = buildSummary({
  now: new Date('2026-12-17T20:40:00Z'), today: '2026-12-17', habits: [], valuesOf: () => new Map(), routines: [], meals: [],
  goal: null, decks: [], cards: [], todayLogs: [], transactions: [],
});

function setup() {
  const kv = new Map<string, Entry>();
  let t = 1_000_000;
  const app = createSyncApp({
    store: { get: async (id) => kv.get(id) ?? null, put: async (id, e) => { kv.set(id, e); }, delete: async (id) => { kv.delete(id); } },
    origins: [ORIGIN],
    now: () => t,
  });
  const call = (method: string, path: string, opts: { body?: string; secret?: string; origin?: string } = {}) => app.fetch(new Request(`https://w.example${path}`, {
    method, body: opts.body,
    headers: { ...(opts.origin !== undefined ? { Origin: opts.origin } : { Origin: ORIGIN }), ...(opts.secret ? { Authorization: `Bearer ${opts.secret}` } : {}) },
  }));
  const put = (body: unknown = summary, secret = SECRET, id = ID) => call('PUT', `/s/${id}`, { body: typeof body === 'string' ? body : JSON.stringify(body), secret });
  return { kv, call, put, tick: (ms: number) => { t += ms; } };
}

describe('sync worker', () => {
  it('stores a summary and serves it to anyone, uncached', async () => {
    const { kv, call, put } = setup();
    const res = await put();
    expect(res.status).toBe(204);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    expect(kv.get(ID)!.tokenHash).not.toContain(SECRET);
    const got = await call('GET', `/s/${ID}`, { origin: '' });
    expect(got.status).toBe(200);
    expect(got.headers.get('Content-Type')).toContain('application/json');
    expect(got.headers.get('Cache-Control')).toBe('no-store');
    expect(got.headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect(await got.json()).toEqual(summary);
  });

  it('404 for an unknown id or a malformed one', async () => {
    const { call } = setup();
    expect((await call('GET', `/s/${'b'.repeat(40)}`)).status).toBe(404);
    expect((await call('GET', '/s/short')).status).toBe(404);
    expect((await call('GET', '/')).status).toBe(404);
  });

  it('keeps the first secret: other secrets cannot overwrite or delete', async () => {
    const { call, put, tick } = setup();
    await put();
    tick(2000);
    expect((await put(summary, 'X'.repeat(43))).status).toBe(403);
    expect((await call('DELETE', `/s/${ID}`, { secret: 'X'.repeat(43) })).status).toBe(403);
    expect((await call('PUT', `/s/${ID}`, { body: JSON.stringify(summary) })).status).toBe(401);
    expect((await put(summary, 'short')).status).toBe(401);
  });

  it('rejects broken or oversized summaries', async () => {
    const { put } = setup();
    expect((await put('{not json')).status).toBe(400);
    expect((await put({ ...summary, date: 'hoy' })).status).toBe(400);
    const big = { ...summary, habits: Array.from({ length: 100 }, () => ({ name: 'x'.repeat(100), done: false, time: null })) };
    expect((await put(big)).status).toBe(413);
  });

  it('allows one write per second per id', async () => {
    const { put, tick } = setup();
    expect((await put()).status).toBe(204);
    tick(400);
    const res = await put();
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('1');
    tick(700);
    expect((await put()).status).toBe(204);
  });

  it('deletes with the secret', async () => {
    const { call, put } = setup();
    await put();
    expect((await call('DELETE', `/s/${ID}`, { secret: SECRET })).status).toBe(204);
    expect((await call('GET', `/s/${ID}`)).status).toBe(404);
    expect((await call('DELETE', `/s/${ID}`, { secret: SECRET })).status).toBe(204);
  });

  it('CORS: preflight only for the app origin; other methods get 405', async () => {
    const { call } = setup();
    const ok = await call('OPTIONS', `/s/${ID}`);
    expect(ok.status).toBe(204);
    expect(ok.headers.get('Access-Control-Allow-Methods')).toBe('PUT, DELETE');
    const other = await call('OPTIONS', `/s/${ID}`, { origin: 'https://evil.example' });
    expect(other.headers.get('Access-Control-Allow-Origin')).toBeNull();
    const post = await call('POST', `/s/${ID}`, { body: '{}' });
    expect(post.status).toBe(405);
    expect(post.headers.get('Allow')).toBe('GET, PUT, DELETE, OPTIONS');
  });
});

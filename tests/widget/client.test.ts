import { describe, expect, it } from 'vitest';
import { createWidgetClient, normalizeWorkerUrl, randomToken, readUrl, STORAGE_KEY } from '../../src/modules/widget/data/widgetClient';
import { buildSummary } from '../../src/modules/widget/domain/summary';

const summary = (kcal = 0, at = '2026-12-17T20:40:00.000Z') => ({
  ...buildSummary({ now: new Date(at), today: '2026-12-17', habits: [], valuesOf: () => new Map(), routines: [], meals: kcal ? [{ kcal, proteinG: null }] : [], goal: null, decks: [], cards: [], todayLogs: [], transactions: null }),
});

type Call = { url: string; method: string; body?: string; auth: string | null };

function setup(respond: (c: Call) => number | 'offline' = () => 204) {
  const store = new Map<string, string>();
  const calls: Call[] = [];
  const timers: (() => void)[] = [];
  let n = 0;
  const client = createWidgetClient({
    storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v) },
    fetch: (async (url: string, init: RequestInit) => {
      const c = { url, method: init.method!, body: init.body as string | undefined, auth: (init.headers as Record<string, string>).Authorization ?? null };
      calls.push(c);
      const r = respond(c);
      if (r === 'offline') throw new TypeError('Load failed');
      return new Response(null, { status: r });
    }) as unknown as typeof fetch,
    now: () => new Date('2026-12-17T20:41:00.000Z'),
    random: (b) => b.fill(++n),
    setTimer: (fn) => void timers.push(fn),
  });
  return { client, calls, store, timers };
}

describe('widget client', () => {
  it('makes a 43-character URL-safe id and a different secret; the secret never goes in the URL', async () => {
    const { client, calls } = setup();
    expect(client.activate('https://life-app-sync.me.workers.dev/')).toBe(true);
    const cfg = client.getState().config!;
    expect(cfg.id).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(cfg.secret).not.toBe(cfg.id);
    expect(readUrl(cfg)).toBe(`https://life-app-sync.me.workers.dev/s/${cfg.id}`);
    await client.publish(summary());
    expect(calls[0]).toMatchObject({ method: 'PUT', url: readUrl(cfg), auth: `Bearer ${cfg.secret}` });
    expect(calls[0].url).not.toContain(cfg.secret);
    expect(client.getState()).toMatchObject({ lastOkAt: '2026-12-17T20:41:00.000Z', pending: null });
  });

  it('sends nothing until activated', async () => {
    const { client, calls } = setup();
    await client.publish(summary(), true);
    expect(calls).toEqual([]);
  });

  it('offline: keeps the newest version pending and sends it on the next flush', async () => {
    let online = false;
    const { client, calls } = setup(() => (online ? 204 : 'offline'));
    client.activate('https://w.example');
    await client.publish(summary(100));
    await client.publish(summary(200));
    expect(client.getState().lastOkAt).toBeNull();
    expect(JSON.parse(client.getState().pending!).meals.kcal).toBe(200);
    online = true;
    await client.flush();
    expect(JSON.parse(calls.at(-1)!.body!).meals.kcal).toBe(200);
    expect(client.getState()).toMatchObject({ pending: null, lastOkAt: '2026-12-17T20:41:00.000Z' });
  });

  it('skips uploads that change nothing but the time, unless forced', async () => {
    const { client, calls } = setup();
    client.activate('https://w.example');
    await client.publish(summary(100));
    await client.publish(summary(100, '2026-12-17T20:45:00.000Z'));
    expect(calls).toHaveLength(1);
    await client.publish(summary(100, '2026-12-17T20:50:00.000Z'), true);
    expect(calls).toHaveLength(2);
  });

  it('retries after a 429; drops a body the Worker rejects as it is', async () => {
    let status = 429;
    const { client, timers } = setup(() => status);
    client.activate('https://w.example');
    await client.publish(summary(1));
    expect(client.getState().pending).not.toBeNull();
    expect(timers).toHaveLength(1);
    status = 400;
    timers[0]();
    await client.flush();
    expect(client.getState()).toMatchObject({ pending: null, lastOkAt: null });
  });

  it('deactivate: stops, deletes on the server; offline, retries the delete later', async () => {
    let online = false;
    const { client, calls } = setup(() => (online ? 204 : 'offline'));
    client.activate('https://w.example');
    const cfg = client.getState().config!;
    expect(await client.deactivate()).toBe(false);
    expect(client.getState()).toMatchObject({ config: null, pending: null, pendingDelete: cfg });
    await client.publish(summary(), true);
    expect(calls.every((c) => c.method === 'DELETE')).toBe(true);
    online = true;
    await client.flush();
    expect(calls.at(-1)).toMatchObject({ method: 'DELETE', url: readUrl(cfg), auth: `Bearer ${cfg.secret}` });
    expect(client.getState().pendingDelete).toBeNull();
  });

  it('survives a restart (localStorage) and a corrupt value', () => {
    const a = setup();
    a.client.activate('https://w.example');
    const again = createWidgetClient({ storage: { getItem: (k) => a.store.get(k) ?? null, setItem: () => undefined }, fetch: fetch });
    expect(again.getState().config).toEqual(a.client.getState().config);
    const broken = createWidgetClient({ storage: { getItem: (k) => (k === STORAGE_KEY ? '{oops' : null), setItem: () => undefined }, fetch: fetch });
    expect(broken.getState().config).toBeNull();
  });
});

describe('normalizeWorkerUrl / randomToken', () => {
  it('accepts https Worker URLs, rejects the rest', () => {
    expect(normalizeWorkerUrl(' https://life-app-sync.me.workers.dev/ ')).toBe('https://life-app-sync.me.workers.dev');
    expect(normalizeWorkerUrl('http://localhost:8787')).toBe('http://localhost:8787');
    expect(normalizeWorkerUrl('http://evil.example')).toBeNull();
    expect(normalizeWorkerUrl('https://w.example/?x=1')).toBeNull();
    expect(normalizeWorkerUrl('no es una url')).toBeNull();
  });
  it('randomToken uses 32 bytes', () => {
    expect(randomToken((b) => b.fill(255))).toBe('_'.repeat(42) + '8');
  });
});

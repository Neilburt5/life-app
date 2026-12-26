import { describe, expect, it } from 'vitest';
import { MAX_BATCH_CHARS, PAGE_ITEMS } from '../../sync-worker/src/vault';
import { memoryVault, ORIGIN } from './memoryVault';

const V = 'v'.repeat(43);
const T = 't'.repeat(43);
const base = 'https://w.example';

function setup() {
  const vault = memoryVault();
  const call = (method: string, path: string, opts: { body?: unknown; token?: string | null; origin?: string } = {}) =>
    vault.fetch(`${base}${path}`, {
      method,
      body: opts.body === undefined ? undefined : typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body),
      headers: { Origin: opts.origin ?? ORIGIN, ...(opts.token === null ? {} : { Authorization: `Bearer ${opts.token ?? T}` }) },
    });
  return { ...vault, call };
}

describe('vault worker', () => {
  it('creates a vault once; the token is checked, only its hash kept', async () => {
    const { call, vaults } = setup();
    expect((await call('PUT', `/v/${V}`)).status).toBe(201);
    expect((await call('PUT', `/v/${V}`)).status).toBe(204);
    expect((await call('PUT', `/v/${V}`, { token: 'x'.repeat(43) })).status).toBe(403);
    expect((await call('PUT', `/v/${V}`, { token: 'short' })).status).toBe(401);
    expect(vaults.get(V)).not.toContain(T);
  });

  it('appends batches in order and pages them after a cursor', async () => {
    const { call } = setup();
    await call('PUT', `/v/${V}`);
    const a = await (await call('POST', `/v/${V}/changes`, { body: { device: 'ipad1', data: 'QUFB' } })).json();
    const b = await (await call('POST', `/v/${V}/changes`, { body: { device: 'phone1', data: 'QkJC' } })).json();
    expect(b.seq).toBeGreaterThan(a.seq);
    const all = await (await call('GET', `/v/${V}/changes?after=0`)).json();
    expect(all.items.map((i: { data: string }) => i.data)).toEqual(['QUFB', 'QkJC']);
    expect(all.more).toBe(false);
    const rest = await (await call('GET', `/v/${V}/changes?after=${a.seq}`)).json();
    expect(rest.items).toEqual([{ seq: b.seq, device: 'phone1', data: 'QkJC' }]);
  });

  it('pages long logs', async () => {
    const { call } = setup();
    await call('PUT', `/v/${V}`);
    for (let i = 0; i < PAGE_ITEMS + 5; i++) await call('POST', `/v/${V}/changes`, { body: { device: 'ipad1', data: 'QQ==' } });
    const first = await (await call('GET', `/v/${V}/changes?after=0`)).json();
    expect(first.items).toHaveLength(PAGE_ITEMS);
    expect(first.more).toBe(true);
    const next = await (await call('GET', `/v/${V}/changes?after=${first.items.at(-1).seq}`)).json();
    expect(next.items).toHaveLength(5);
    expect(next.more).toBe(false);
  });

  it('refuses without the right token, bad batches and big ones', async () => {
    const { call } = setup();
    await call('PUT', `/v/${V}`);
    expect((await call('GET', `/v/${V}/changes`, { token: null })).status).toBe(401);
    expect((await call('GET', `/v/${V}/changes`, { token: 'x'.repeat(43) })).status).toBe(403);
    expect((await call('POST', `/v/${'w'.repeat(43)}/changes`, { body: { device: 'ipad1', data: 'QQ==' } })).status).toBe(404);
    expect((await call('POST', `/v/${V}/changes`, { body: { device: 'a', data: 'QQ==' } })).status).toBe(400);
    expect((await call('POST', `/v/${V}/changes`, { body: { device: 'ipad1', data: 'not base64!' } })).status).toBe(400);
    expect((await call('POST', `/v/${V}/changes`, { body: 'nope' })).status).toBe(400);
    expect((await call('POST', `/v/${V}/changes`, { body: { device: 'ipad1', data: 'A'.repeat(MAX_BATCH_CHARS + 1) } })).status).toBe(413);
    expect((await call('PATCH', `/v/${V}`)).status).toBe(405);
    expect((await call('GET', '/v/short')).status).toBe(404);
  });

  it('deletes a vault and everything in it', async () => {
    const { call, rows } = setup();
    await call('PUT', `/v/${V}`);
    await call('POST', `/v/${V}/changes`, { body: { device: 'ipad1', data: 'QQ==' } });
    expect((await call('DELETE', `/v/${V}`, { token: 'x'.repeat(43) })).status).toBe(403);
    expect((await call('DELETE', `/v/${V}`)).status).toBe(204);
    expect(rows).toHaveLength(0);
    expect((await call('GET', `/v/${V}/changes`)).status).toBe(404);
    expect((await call('DELETE', `/v/${V}`)).status).toBe(204);
  });

  it('CORS for the app only, also on GET (it carries the token)', async () => {
    const { call } = setup();
    await call('PUT', `/v/${V}`);
    const pre = await call('OPTIONS', `/v/${V}/changes`, { token: null });
    expect(pre.headers.get('Access-Control-Allow-Methods')).toContain('GET');
    expect((await call('GET', `/v/${V}/changes`)).headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    expect((await call('GET', `/v/${V}/changes`, { origin: 'https://evil.example' })).headers.get('Access-Control-Allow-Origin')).toBeNull();
  });
});

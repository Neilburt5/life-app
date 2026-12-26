import { describe, expect, it } from 'vitest';
import { createClock, isNewer } from '../../src/modules/sync/domain/hlc';
import { decodePairing, encodePairing, isBatchPayload, splitIntoBatches, type Change } from '../../src/modules/sync/domain/protocol';
import { decryptText, encryptText, newKey } from '../../src/modules/sync/services/crypto';

describe('sync clock', () => {
  it('stamps sort in the order of changes, also within a millisecond and after a faster clock', () => {
    let t = 1_000;
    const a = createClock('aaa', () => t);
    const s1 = a.next();
    const s2 = a.next();
    expect(s2 > s1).toBe(true);
    const b = createClock('bbb', () => 500);
    b.observe(s2);
    expect(b.next() > s2).toBe(true);
    t = 2_000;
    expect(a.next() > s2).toBe(true);
    expect(isNewer(s2, s1)).toBe(true);
    expect(isNewer(s1, s2)).toBe(false);
    expect(isNewer(s1, undefined)).toBe(true);
  });
});

describe('batches', () => {
  it('splits by size and checks their shape', () => {
    const changes: Change[] = Array.from({ length: 10 }, (_, i) => ({ t: 'habits', k: `h${i}`, s: `s${i}`, r: { id: `h${i}`, name: 'x'.repeat(100) } }));
    const batches = splitIntoBatches(changes, 400);
    expect(batches.length).toBeGreaterThan(1);
    expect(batches.flat()).toEqual(changes);
    expect(isBatchPayload({ v: 1, changes })).toBe(true);
    expect(isBatchPayload({ v: 1, changes: [{ t: 'x', k: 'y', s: 'z', d: 1 }] })).toBe(true);
    expect(isBatchPayload({ v: 1, changes: [{ t: 'x', k: 'y', s: 'z' }] })).toBe(false);
    expect(isBatchPayload({ v: 2, changes: [] })).toBe(false);
  });
});

describe('pairing code', () => {
  const p = { url: 'https://w.example', vault: 'v'.repeat(43), token: 't'.repeat(43), key: 'k'.repeat(43), widget: { workerUrl: 'https://w.example', id: 'i'.repeat(43), secret: 's'.repeat(43) } };
  it('round-trips, also from a whole link', () => {
    const code = encodePairing(p);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodePairing(code)).toEqual(p);
    expect(decodePairing(`https://neilburt5.github.io/life-app/#/emparejar?c=${code}`)).toEqual(p);
  });
  it('refuses anything else', () => {
    expect(decodePairing('hola')).toBeNull();
    expect(decodePairing(encodePairing({ ...p, key: 'short' }))).toBeNull();
    expect(decodePairing(encodePairing({ ...p, url: 'javascript:alert(1)' }))).toBeNull();
  });
});

describe('encryption', () => {
  it('round-trips and refuses another vault or key', async () => {
    const key = newKey();
    const data = await encryptText(key, 'vault-a', 'hola 你好');
    expect(data).not.toContain('hola');
    expect(await decryptText(key, 'vault-a', data)).toBe('hola 你好');
    await expect(decryptText(key, 'vault-b', data)).rejects.toThrow();
    await expect(decryptText(newKey(), 'vault-a', data)).rejects.toThrow();
  });
});

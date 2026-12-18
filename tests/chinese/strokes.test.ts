import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { LifeDatabase } from '../../src/data/db';
import { createStrokeStore } from '../../src/modules/chinese/data/strokes';
import { hanChars, isCharData, strokeUrl } from '../../src/modules/chinese/domain/strokes';
import { note } from './factories';

const DATA = { strokes: ['M 1 1 L 2 2 Z', 'M 3 3 L 4 4 Z'], medians: [[[1, 1], [2, 2]], [[3, 3], [4, 4]]] };

function setup(files: Record<string, unknown>, offline = () => false) {
  const db = new LifeDatabase(`strokes-${Math.random()}`);
  const asked: string[] = [];
  const store = createStrokeStore(db, '/life-app/', (async (url: string) => {
    asked.push(decodeURIComponent(url));
    if (offline()) throw new TypeError('Load failed');
    const char = decodeURIComponent(url).replace('/life-app/strokes/', '').replace('.json', '');
    return char in files ? new Response(JSON.stringify(files[char]), { status: 200 }) : new Response('', { status: 404 });
  }) as unknown as typeof fetch, () => new Date('2026-12-18T10:00:00Z'));
  return { db, store, asked };
}

describe('stroke data', () => {
  it('finds the Chinese characters of a text once each', () => {
    expect(hanChars('你好，你 hǎo 2 好吗？')).toEqual(['你', '好', '吗']);
    expect(strokeUrl('/life-app/', '我')).toBe('/life-app/strokes/%E6%88%91.json');
  });

  it('checks the shape Hanzi Writer needs', () => {
    expect(isCharData(DATA)).toBe(true);
    expect(isCharData({ strokes: ['M 1'], medians: [] })).toBe(false);
    expect(isCharData({ strokes: [], medians: [] })).toBe(false);
    expect(isCharData(null)).toBe(false);
  });

  it('loads from the site once, then from the phone; remembers characters without a file', async () => {
    const { store, asked } = setup({ 我: DATA });
    expect(await store.load('我')).toEqual(DATA);
    expect(await store.load('我')).toEqual(DATA);
    expect(await store.load('〇')).toBeNull();
    expect(await store.load('〇')).toBeNull();
    expect(asked).toEqual(['/life-app/strokes/我.json', '/life-app/strokes/〇.json']);
  });

  it('offline and not cached: throws (the screen says so) and caches nothing', async () => {
    const { store } = setup({ 我: DATA }, () => true);
    await expect(store.load('我')).rejects.toThrow();
    expect(await store.missing(['我'])).toEqual(['我']);
  });

  it("prefetches the characters of every note that are missing, and stops quietly offline", async () => {
    let off = false;
    const { db, store, asked } = setup({ 你: DATA, 好: DATA, 谢: DATA }, () => off);
    await db.zhNotes.bulkAdd([note('d', { hanzi: '你好' }), note('d', { hanzi: '谢谢 你' })]);
    await db.zhStrokes.put({ char: '你', data: DATA, fetchedAt: '' });
    expect(await store.prefetchNotes()).toBe(2);
    expect(asked.sort()).toEqual(['/life-app/strokes/好.json', '/life-app/strokes/谢.json']);
    expect(await store.prefetchNotes()).toBe(0);
    await db.zhNotes.add(note('d', { hanzi: '猫' }));
    off = true;
    expect(await store.prefetchNotes()).toBe(0);
  });
});

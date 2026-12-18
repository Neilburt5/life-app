import { describe, expect, it } from 'vitest';
import { readAnkiPackage } from '../../src/modules/chinese/data/ankiReader';
import { cardProgress, difficultyFromEase, guessMapping, planImport, stripHtml, type AnkiCard, type AnkiCollection } from '../../src/modules/chinese/domain/anki';
import { cardsOf, deck, note } from './factories';
import { apkg, type Fixture, legacySqlite, loadSqlNode, modernSqlite, zstdRaw } from './ankiFixtures';

// Collection created 2026-01-01 04:00 Madrid (03:00 UTC).
const CRT = Date.UTC(2026, 0, 1, 3) / 1000;
const NOW = new Date('2026-12-14T10:00:00.000Z');
const dayIndex = (iso: string) => Math.round((Date.parse(iso) - CRT * 1000) / 86_400_000);

const fixture: Fixture = {
  crt: CRT,
  noteTypes: [{ id: 11, name: 'Chinese', fields: ['Hanzi', 'Pinyin', 'English', 'Sentence'] }],
  decks: [{ id: 1, name: 'Default' }, { id: 22, name: 'HSK::Nivel 1' }],
  notes: [
    { id: 1, mid: 11, fields: ['你好', 'nǐ hǎo', 'hello<br>hi', ''], tags: ' greet hsk1 ' },
    { id: 2, mid: 11, fields: ['<b>谢谢</b>', 'xiè xie', 'thanks &amp; more', '谢谢你[sound:x.mp3]'] },
    { id: 3, mid: 11, fields: ['再见', '', 'bye', ''] },
    { id: 4, mid: 11, fields: ['  ', '', 'empty', ''] },
    { id: 5, mid: 11, fields: ['你 好', 'nǐ hǎo', 'dup', ''] },
  ],
  cards: [
    { nid: 1, did: 22, ord: 0, type: 2, queue: 2, due: dayIndex('2026-12-20T03:00:00Z'), ivl: 30, reps: 6, lapses: 1, data: '{"s":41.5,"d":4.2,"lrt":1764000000}' },
    { nid: 1, did: 22, ord: 1, type: 0, queue: 0, due: 7, ivl: 0 },
    { nid: 2, did: 22, ord: 0, type: 1, queue: 1, due: 1765700000, ivl: -600, reps: 1 },
    { nid: 3, did: 22, ord: 0, type: 0, queue: -1, due: 3, ivl: 0 },
    { nid: 4, did: 22, ord: 0, type: 0, queue: 0, due: 4, ivl: 0 },
    { nid: 5, did: 1, ord: 0, type: 0, queue: 0, due: 1, ivl: 0, odid: 22 },
  ],
};

describe('anki domain', () => {
  it('strips HTML, sounds and entities', () => {
    expect(stripHtml('<div>hello</div><div>hi&nbsp;there</div>')).toBe('hello; hi there');
    expect(stripHtml('<b>谢谢</b>[sound:a.mp3] <img src="x.jpg">')).toBe('谢谢');
    expect(stripHtml('a &lt;b&gt; &#20320; &#x597d;')).toBe('a <b> 你 好');
  });

  it('guesses field mappings', () => {
    expect(guessMapping(['Hanzi', 'Pinyin', 'English', 'Sentence'])).toEqual({ hanzi: 0, pinyin: 1, meaning: 2, example: 3 });
    expect(guessMapping(['Simplified', 'Traditional', 'Pinyin', 'Meaning'])).toEqual({ hanzi: 0, pinyin: 2, meaning: 3, example: null });
    expect(guessMapping(['Front', 'Back'])).toEqual({ hanzi: 0, pinyin: null, meaning: 1, example: null });
    expect(guessMapping(['A', 'B'])).toEqual({ hanzi: 0, pinyin: null, meaning: 1, example: null });
  });

  it('carries review progress over and restarts learning cards', () => {
    const base: AnkiCard = { id: '1', nid: '1', did: '1', odid: '0', ord: 0, type: 2, queue: 2, due: dayIndex('2026-12-20T03:00:00Z'), ivl: 30, factor: 2500, reps: 6, lapses: 1, data: '' };
    const p = cardProgress(base, CRT, NOW);
    expect(p).toMatchObject({ kind: 'review', due: '2026-12-20T03:00:00.000Z', stability: 30, scheduledDays: 30, reps: 6, lapses: 1, lastReview: '2026-11-20T03:00:00.000Z' });
    if (p.kind === 'review') expect(p.difficulty).toBeCloseTo(5, 5);
    expect(cardProgress({ ...base, data: '{"s":41.5,"d":4.2}' }, CRT, NOW)).toMatchObject({ stability: 41.5, difficulty: 4.2 });
    expect(cardProgress({ ...base, type: 3, queue: 1, due: 1765700000 }, CRT, NOW)).toMatchObject({ kind: 'review', due: NOW.toISOString() });
    expect(cardProgress({ ...base, type: 1 }, CRT, NOW)).toEqual({ kind: 'learning' });
    expect(cardProgress({ ...base, type: 0 }, CRT, NOW)).toEqual({ kind: 'new' });
    expect([difficultyFromEase(1300), difficultyFromEase(3500), difficultyFromEase(0)]).toEqual([10, 1, 5]);
  });
});

const collection = async (): Promise<AnkiCollection> => readAnkiPackage(apkg({ 'collection.anki21': await legacySqlite(fixture) }), loadSqlNode);

describe('anki packages', () => {
  it('reads anki2, anki21 and anki21b alike, preferring the newest', async () => {
    const legacy = await legacySqlite(fixture);
    const modern = await modernSqlite(fixture);
    const a2 = await readAnkiPackage(apkg({ 'collection.anki2': legacy }), loadSqlNode);
    const a21 = await readAnkiPackage(apkg({ 'collection.anki2': await legacySqlite({ ...fixture, notes: [], cards: [] }), 'collection.anki21': legacy }), loadSqlNode);
    const a21b = await readAnkiPackage(apkg({ 'collection.anki2': await legacySqlite({ ...fixture, notes: [], cards: [] }), 'collection.anki21b': zstdRaw(modern) }), loadSqlNode);
    expect([a2.format, a21.format, a21b.format]).toEqual(['anki2', 'anki21', 'anki21b']);
    for (const c of [a2, a21, a21b]) {
      expect(c.crt).toBe(CRT);
      expect(c.noteTypes).toEqual([{ id: '11', name: 'Chinese', fields: ['Hanzi', 'Pinyin', 'English', 'Sentence'] }]);
      expect(c.decks.find((d) => d.id === '22')?.name).toBe('HSK::Nivel 1');
      expect(c.notes).toHaveLength(5);
      expect(c.notes[0]).toEqual({ id: '1', mid: '11', fields: ['你好', 'nǐ hǎo', 'hello<br>hi', ''], tags: ['greet', 'hsk1'] });
      expect(c.cards).toHaveLength(6);
      expect(c.cards[5]).toMatchObject({ nid: '5', did: '1', odid: '22', type: 0 });
    }
  });

  it('handles a zstd frame larger than one block', () => {
    const big = new Uint8Array(300_000).map((_, i) => i % 251);
    return import('fzstd').then(({ decompress }) => expect(decompress(zstdRaw(big))).toEqual(big));
  });

  it('rejects files that are not Anki packages', async () => {
    await expect(readAnkiPackage(new Uint8Array([1, 2, 3]), loadSqlNode)).rejects.toThrow('no es un paquete de Anki');
    const { zipSync } = await import('fflate');
    await expect(readAnkiPackage(zipSync({ 'a.txt': new Uint8Array([1]) }), loadSqlNode)).rejects.toThrow('no contiene una colección');
  });
});

describe('import plan', () => {
  let n = 0;
  const newId = () => `id${++n}`;

  it('creates one deck per Anki deck with progress, skipping empty and duplicate notes', async () => {
    const c = await collection();
    const plan = planImport({ collection: c, mappings: { 11: guessMapping(c.noteTypes[0].fields) }, target: { kind: 'perDeck' }, decks: [], notes: [], cards: [], now: NOW, newId });
    expect(plan.decks.map((d) => [d.name, d.directions, d.newPerDay, d.reviewsPerDay])).toEqual([['HSK › Nivel 1', ['recognition'], 20, 200]]);
    expect(plan.summary).toEqual({ notes: 3, withProgress: 1, learningAsNew: 1, newCards: 2, duplicates: 1, empty: 1, suspended: 1, decksCreated: 1 });
    // Order: non-new first, then new by Anki position (再见 due 3; 你 好 due 1 is a duplicate of 你好).
    expect(plan.notes.map((x) => x.hanzi)).toEqual(['你好', '谢谢', '再见']);
    expect(plan.notes[0]).toMatchObject({ pinyin: 'nǐ hǎo', meaning: 'hello; hi', tags: ['greet', 'hsk1'] });
    expect(plan.notes[1]).toMatchObject({ hanzi: '谢谢', meaning: 'thanks & more', example: '谢谢你', origin: 'Anki' });
    expect(plan.needPinyin).toEqual([plan.notes[2].id]);
    const rec = plan.cards.find((x) => x.noteId === plan.notes[0].id && x.direction === 'recognition')!;
    expect(rec).toMatchObject({ state: 'review', stability: 41.5, difficulty: 4.2, scheduledDays: 30, reps: 6, lapses: 1, due: '2026-12-20T03:00:00.000Z', lastReview: new Date(1764000000 * 1000).toISOString() });
    expect(plan.cards.filter((x) => x.state === 'new')).toHaveLength(5);
    expect(plan.cards.map((x) => x.order)).toEqual([0, 0, 1, 1, 2, 2]);
  });

  it('imports into an existing deck after its cards, skipping notes it already has', async () => {
    const c = await collection();
    const target = deck({ name: 'Mío' });
    const existing = note(target.id, { hanzi: '谢谢' });
    const plan = planImport({
      collection: c, mappings: { 11: guessMapping(c.noteTypes[0].fields) }, target: { kind: 'deck', deckId: target.id },
      decks: [target], notes: [existing], cards: cardsOf(existing, 4), now: NOW, newId,
    });
    expect(plan.decks).toEqual([]);
    expect(plan.notes.map((x) => [x.hanzi, x.deckId])).toEqual([['你好', target.id], ['再见', target.id]]);
    expect(plan.summary.duplicates).toBe(2);
    expect(plan.cards[0].order).toBe(5);
  });

  it('reuses a deck with the same name and skips note types without mapping', async () => {
    const c = await collection();
    const same = deck({ name: 'HSK › Nivel 1', position: 3 });
    const plan = planImport({ collection: c, mappings: { 11: guessMapping(c.noteTypes[0].fields) }, target: { kind: 'perDeck' }, decks: [same], notes: [], cards: [], now: NOW, newId });
    expect(plan.decks).toEqual([]);
    expect(new Set(plan.notes.map((x) => x.deckId))).toEqual(new Set([same.id]));
    expect(planImport({ collection: c, mappings: {}, target: { kind: 'perDeck' }, decks: [], notes: [], cards: [], now: NOW, newId }).summary.notes).toBe(0);
  });
});

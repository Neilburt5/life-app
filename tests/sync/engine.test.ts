import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { LifeDatabase } from '../../src/data/db';
import { allTableSpecs } from '../../src/data/modules';
import { LOCAL_TABLES } from '../../src/data/syncTracker';
import { createChineseRepository } from '../../src/modules/chinese/data/repository';
import { createTrainingRepository } from '../../src/modules/training/data/repository';
import { createSyncEngine } from '../../src/modules/sync/data/engine';
import { memoryVault } from './memoryVault';

const URL_ = 'https://sync.example';
const specs = allTableSpecs().filter((s) => !LOCAL_TABLES.has(s.name));
let n = 0;

function device(name: string, server: ReturnType<typeof memoryVault>) {
  const db = new LifeDatabase(`sync-${name}-${++n}-${Math.random()}`);
  const engine = createSyncEngine({ db, specs, fetch: server.fetch, device: `${name}${n}xx` });
  return { db, engine, zh: createChineseRepository(db), training: createTrainingRepository(db) };
}

const deck = { name: 'HSK 1', newPerDay: 20, reviewsPerDay: 200, directions: ['recognition' as const] };
const note = (deckId: string, hanzi: string) => ({ deckId, hanzi, pinyin: '', meaning: 'm', example: '', tags: [], origin: '' });

describe('sync engine (two devices, one Worker)', () => {
  it('pairs, merges both sides, follows edits and deletes, and the Worker only sees ciphertext', async () => {
    const server = memoryVault();
    const phone = device('phone', server);
    const ipad = device('ipad', server);

    const deckId = await phone.zh.saveDeck(deck);
    const n1 = await phone.zh.saveNote(note(deckId, '你好'));
    const own = await ipad.zh.saveDeck({ ...deck, name: 'Solo en el iPad' });

    expect(await phone.engine.activate(URL_)).toBe('ok');
    const pairing = (await phone.engine.pairing())!;
    expect(await ipad.engine.join(pairing)).toBe('ok');

    // The iPad has the phone's deck, note and card; the phone gets the iPad's own deck.
    expect(await ipad.db.zhNotes.get(n1)).toMatchObject({ hanzi: '你好' });
    const cards = await phone.db.zhCards.where('noteId').equals(n1).count();
    expect(cards).toBeGreaterThan(0);
    expect(await ipad.db.zhCards.where('noteId').equals(n1).count()).toBe(cards);
    await phone.engine.sync();
    expect((await phone.db.zhDecks.get(own))?.name).toBe('Solo en el iPad');

    // An edit on the iPad reaches the phone.
    await ipad.zh.saveNote({ ...note(deckId, '你好'), id: n1, meaning: 'hola' });
    await ipad.engine.sync();
    await phone.engine.sync();
    expect((await phone.db.zhNotes.get(n1))?.meaning).toBe('hola');

    // A delete on the phone (with its cascade) reaches the iPad.
    await phone.zh.deleteNote(n1);
    await phone.engine.sync();
    await ipad.engine.sync();
    expect(await ipad.db.zhNotes.get(n1)).toBeUndefined();
    expect(await ipad.db.zhCards.where('noteId').equals(n1).count()).toBe(0);

    // Nothing readable on the server.
    const stored = server.rows.map((r) => r.data).join('');
    expect(stored).not.toContain('你好');
    expect(stored).not.toContain('HSK');
    expect(stored).not.toContain('hola');

    // Nothing left to send once both are in step.
    expect(await phone.db.syncState.where('dirty').equals(1).count()).toBe(0);
    expect(await ipad.db.syncState.where('dirty').equals(1).count()).toBe(0);
  });

  it('the last change wins when both edit the same row', async () => {
    const server = memoryVault();
    const phone = device('phone', server);
    const ipad = device('ipad', server);
    const id = await phone.zh.saveDeck(deck);
    await phone.engine.activate(URL_);
    await ipad.engine.join((await phone.engine.pairing())!);

    await phone.zh.saveDeck({ ...deck, id, name: 'Primero' });
    await new Promise((r) => setTimeout(r, 5));
    await ipad.zh.saveDeck({ ...deck, id, name: 'Después' });
    await phone.engine.sync();
    await ipad.engine.sync();
    await phone.engine.sync();
    expect((await phone.db.zhDecks.get(id))?.name).toBe('Después');
    expect((await ipad.db.zhDecks.get(id))?.name).toBe('Después');
  });

  it('meal photos stay on the device that took them', async () => {
    const server = memoryVault();
    const phone = device('phone', server);
    const ipad = device('ipad', server);
    const photo = new Blob(['jpeg'], { type: 'image/jpeg' });
    const meal = await phone.training.saveMeal({ day: '2026-12-26', time: '13:00', type: 'lunch', text: 'Pasta', photo, kcal: 600, proteinG: 20 });
    await phone.engine.activate(URL_);
    await ipad.engine.join((await phone.engine.pairing())!);
    expect(await ipad.db.meals.get(meal)).toMatchObject({ text: 'Pasta', photo: null });

    await ipad.training.saveMeal({ id: meal, day: '2026-12-26', time: '13:00', type: 'lunch', text: 'Pasta con atún', photo: null, kcal: 650, proteinG: 30 });
    await ipad.engine.sync();
    await phone.engine.sync();
    const back = await phone.db.meals.get(meal);
    expect(back?.text).toBe('Pasta con atún');
    expect(back?.photo).toBeInstanceOf(Blob);
  });

  it('leaving with delete wipes the vault; a later join says it is gone', async () => {
    const server = memoryVault();
    const phone = device('phone', server);
    await phone.zh.saveDeck(deck);
    await phone.engine.activate(URL_);
    const pairing = (await phone.engine.pairing())!;
    expect(await phone.engine.leave(true)).toBe(true);
    expect(server.vaults.size).toBe(0);
    expect(await phone.engine.config()).toBeNull();
    const ipad = device('ipad', server);
    expect(await ipad.engine.join(pairing)).toBe('gone');
    expect(server.vaults.size).toBe(0);
  });

  it('offline: keeps the changes waiting and says so', async () => {
    const server = memoryVault();
    const db = new LifeDatabase(`sync-offline-${Math.random()}`);
    let online = true;
    const engine = createSyncEngine({ db, specs, device: 'solo1', fetch: (async (...a: Parameters<typeof fetch>) => { if (!online) throw new TypeError('Failed to fetch'); return server.fetch(...a); }) as typeof fetch });
    const zh = createChineseRepository(db);
    await engine.activate(URL_);
    online = false;
    await zh.saveDeck(deck);
    await engine.sync();
    expect((await engine.config())?.lastError).toBe('offline');
    expect(await db.syncState.where('dirty').equals(1).count()).toBe(1);
    online = true;
    await engine.sync();
    expect((await engine.config())?.lastError).toBeNull();
    expect(await db.syncState.where('dirty').equals(1).count()).toBe(0);
  });
});

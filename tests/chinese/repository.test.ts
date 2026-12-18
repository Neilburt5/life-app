import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildBackup, parseBackup } from '../../src/data/backupFormat';
import { exportTables, importTables } from '../../src/data/backupStore';
import { LifeDatabase } from '../../src/data/db';
import { allTableSpecs, MODULES } from '../../src/data/modules';
import { buildSheets } from '../../src/services/excelExport';
import { createChineseRepository, type ChineseRepository } from '../../src/modules/chinese/data/repository';
import { chineseSheets } from '../../src/modules/chinese/excelSheets';

let repo: ChineseRepository;
let clockNow = new Date('2026-12-14T10:00:00.000Z');
let counter = 0;
const freshDb = () => new LifeDatabase(`chinese-test-${++counter}-${Math.random()}`);

beforeEach(() => {
  clockNow = new Date('2026-12-14T10:00:00.000Z');
  repo = createChineseRepository(freshDb(), () => clockNow);
});

const deckDraft = { name: ' HSK 1 ', newPerDay: 20, reviewsPerDay: 200, directions: ['production', 'recognition'] as const };
const noteDraft = (deckId: string, hanzi = '你好') => ({ deckId, hanzi: ` ${hanzi} `, pinyin: 'nǐ hǎo', meaning: 'hola ', example: '', tags: ['hsk1', ' ', 'hsk1'], origin: ' Duolingo ' });

describe('chinese repository', () => {
  it('creates decks in order and notes with one card per direction', async () => {
    const a = await repo.saveDeck({ ...deckDraft, directions: [...deckDraft.directions] });
    const b = await repo.saveDeck({ ...deckDraft, name: 'Frases', directions: ['recognition'] });
    expect((await repo.db.zhDecks.get(a))).toMatchObject({ name: 'HSK 1', position: 0, directions: ['recognition', 'production'] });
    expect((await repo.db.zhDecks.get(b))?.position).toBe(1);

    const n1 = await repo.saveNote(noteDraft(a));
    const n2 = await repo.saveNote(noteDraft(a, '谢谢'));
    expect(await repo.db.zhNotes.get(n1)).toMatchObject({ hanzi: '你好', meaning: 'hola', tags: ['hsk1'], origin: 'Duolingo' });
    const cards = await repo.db.zhCards.where('noteId').equals(n2).toArray();
    expect(cards.map((c) => [c.direction, c.state, c.order])).toEqual([['production', 'new', 1], ['recognition', 'new', 1], ['writing', 'new', 1]]);
  });

  it('finds duplicates by characters within a deck', async () => {
    const a = await repo.saveDeck({ ...deckDraft, directions: ['recognition'] });
    const b = await repo.saveDeck({ ...deckDraft, directions: ['recognition'] });
    const id = await repo.saveNote(noteDraft(a));
    expect((await repo.findDuplicate(a, '你 好'))?.id).toBe(id);
    expect(await repo.findDuplicate(a, '你好', id)).toBeUndefined();
    expect(await repo.findDuplicate(b, '你好')).toBeUndefined();
  });

  it('moves a note with its cards to the end of another deck', async () => {
    const a = await repo.saveDeck({ ...deckDraft, directions: ['recognition'] });
    const b = await repo.saveDeck({ ...deckDraft, directions: ['recognition'] });
    await repo.saveNote(noteDraft(b, '一'));
    const id = await repo.saveNote(noteDraft(a));
    await repo.saveNote({ ...noteDraft(b), id });
    const cards = await repo.db.zhCards.where('noteId').equals(id).toArray();
    expect(cards.map((c) => [c.deckId, c.order])).toEqual([[b, 1], [b, 1], [b, 1]]);
  });

  it('answers, undoes and keeps history when deleting', async () => {
    const a = await repo.saveDeck({ ...deckDraft, directions: ['recognition'] });
    const id = await repo.saveNote(noteDraft(a));
    const cardId = `${id}|recognition`;
    const { before, logId } = await repo.answer(cardId, 3);
    expect(before.state).toBe('new');
    expect((await repo.db.zhCards.get(cardId))?.state).toBe('learning');
    expect(await repo.db.zhReviews.get(logId)).toMatchObject({ day: '2026-12-14', grade: 3, stateBefore: 'new' });

    await repo.undoAnswer(before, logId);
    expect(await repo.db.zhCards.get(cardId)).toEqual(before);
    expect(await repo.db.zhReviews.count()).toBe(0);

    await repo.answer(cardId, 4);
    await repo.deleteNote(id);
    expect(await repo.db.zhCards.count()).toBe(0);
    expect(await repo.db.zhReviews.count()).toBe(1);

    const id2 = await repo.saveNote(noteDraft(a, '好'));
    await repo.deleteDeck(a);
    expect([await repo.db.zhDecks.count(), await repo.db.zhNotes.count(), await repo.db.zhCards.count()]).toEqual([0, 0, 0]);
    expect(await repo.db.zhNotes.get(id2)).toBeUndefined();
    await expect(repo.answer(cardId, 3)).rejects.toThrow('La tarjeta ya no existe.');
  });

  it('round-trips through the global backup and exports Excel sheets', async () => {
    const a = await repo.saveDeck({ ...deckDraft, directions: ['recognition', 'production'] });
    const id = await repo.saveNote(noteDraft(a));
    await repo.answer(`${id}|recognition`, 1);

    const specs = allTableSpecs();
    const parsed = parseBackup(JSON.stringify(buildBackup(await exportTables(repo.db, specs, { photos: false }))), specs);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const other = createChineseRepository(freshDb());
    await importTables(other.db, specs, parsed.tables);
    expect([await other.db.zhDecks.count(), await other.db.zhNotes.count(), await other.db.zhCards.count(), await other.db.zhReviews.count()])
      .toEqual([1, 1, 3, 1]);

    const sheets = chineseSheets(parsed.tables);
    expect(sheets.MAZOS[0]).toMatchObject({ Mazo: 'HSK 1', 'Nuevas al día': 20, Direcciones: 'Hanzi → significado · Significado → hanzi', Notas: 1 });
    expect(sheets.NOTAS[0]).toMatchObject({ Hanzi: '你好', Pinyin: 'nǐ hǎo', Significado: 'hola', Etiquetas: 'hsk1', Creada: '2026-12-14 11:00' });
    expect(sheets.TARJETAS).toHaveLength(3);
    expect(sheets.TARJETAS[0]).toMatchObject({ Dirección: 'Hanzi → significado', Estado: 'Aprendiendo', Repasos: 1, Fallos: 0 });
    expect(sheets.TARJETAS[1]).toMatchObject({ Estado: 'Nueva', 'Próximo repaso': null });
    expect(sheets.REPASOS[0]).toMatchObject({ Fecha: '2026-12-14', Hora: '11:00', Hanzi: '你好', Respuesta: 'Otra vez', 'Estado previo': 'Nueva' });
    expect(Object.keys(buildSheets({}, MODULES))).toEqual(expect.arrayContaining(['MAZOS', 'NOTAS', 'TARJETAS', 'REPASOS']));
  });

  it('rejects damaged chinese rows', () => {
    const text = JSON.stringify({ app: 'life-app', schemaVersion: 6, exportedAt: 'x', tables: { zhCards: [{ id: 'c', state: 'nope' }] } });
    expect(parseBackup(text, allTableSpecs())).toMatchObject({ ok: false });
  });
});

describe('anki import into the database', () => {
  it('adds the planned decks, notes and cards together', async () => {
    const d = { id: 'd1', name: 'Anki', newPerDay: 20, reviewsPerDay: 200, directions: ['recognition' as const], position: 0, createdAt: '', updatedAt: '' };
    const n = { id: 'n1', deckId: 'd1', hanzi: '好', pinyin: 'hǎo', meaning: 'bien', example: '', tags: [], origin: '', createdAt: '', updatedAt: '' };
    const { newCard } = await import('../../src/modules/chinese/domain/scheduler');
    const cards = [newCard('n1', 'd1', 'recognition', 0, clockNow), newCard('n1', 'd1', 'production', 0, clockNow)];
    const summary = { notes: 1, withProgress: 0, learningAsNew: 0, newCards: 1, duplicates: 0, empty: 0, suspended: 0, decksCreated: 1 };
    await repo.importPlan({ decks: [d], notes: [n], cards, summary, needPinyin: [] });
    expect([await repo.db.zhDecks.count(), await repo.db.zhNotes.count(), await repo.db.zhCards.count()]).toEqual([1, 1, 3]); // + the writing card ensureCards adds
    // A clash rolls everything back.
    await expect(repo.importPlan({ decks: [{ ...d, id: 'd2' }], notes: [n], cards: [], summary, needPinyin: [] })).rejects.toThrow();
    expect(await repo.db.zhDecks.count()).toBe(1);
  });
});

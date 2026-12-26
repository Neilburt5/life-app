import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { BACKUP_SCHEMA_VERSION } from '../../src/data/backupFormat';
import { importTables } from '../../src/data/backupStore';
import { LifeDatabase } from '../../src/data/db';
import { allTableSpecs } from '../../src/data/modules';
import { chineseSheets } from '../../src/modules/chinese/excelSheets';
import { ANKI_ORIGIN } from '../../src/modules/chinese/domain/anki';
import { searchNotes } from '../../src/modules/chinese/domain/search';
import { isNote, MAX_ORIGIN, noteFromBackup, validateNote } from '../../src/modules/chinese/domain/validation';
import { deck, note } from './factories';

describe('note origin (phase 13)', () => {
  it('a v11 database gets origin "" on every note', async () => {
    const name = `zh-old-${Math.random()}`;
    const old = new Dexie(name);
    old.version(11).stores({ zhNotes: 'id, deckId' });
    const { origin: _drop, ...v11 } = note('d1');
    void _drop;
    await old.table('zhNotes').add(v11);
    old.close();
    const db = new LifeDatabase(name);
    expect((await db.zhNotes.toArray())[0].origin).toBe('');
    db.close();
  });

  it('backups before v12 import with origin ""; the schema version is 12 or later', async () => {
    expect(BACKUP_SCHEMA_VERSION).toBeGreaterThanOrEqual(12);
    const { origin: _drop, ...old } = note('d1', { id: 'old' });
    void _drop;
    expect(isNote(old)).toBe(true);
    expect(noteFromBackup(old).origin).toBe('');
    expect(noteFromBackup(note('d1', { origin: 'Duolingo' })).origin).toBe('Duolingo');
    const db = new LifeDatabase(`zh-restore-${Math.random()}`);
    await importTables(db, allTableSpecs(), { zhNotes: [old] });
    expect((await db.zhNotes.get('old'))?.origin).toBe('');
    db.close();
  });

  it('search, Excel and the form check use it', () => {
    const a = note('d1', { hanzi: '书', origin: 'Libro HSK2 L5' });
    const b = note('d1', { hanzi: '猫' });
    expect(searchNotes([a, b], 'libro')).toEqual([a]);
    const d = deck({ id: 'd1' });
    const sheets = chineseSheets({ zhDecks: [d], zhNotes: [a, b] });
    expect(sheets.NOTAS.map((r) => r.Origen)).toEqual(['Libro HSK2 L5', null]);
    const draft = { deckId: 'd1', hanzi: '书', pinyin: '', meaning: 'libro', example: '', tags: [] };
    expect(validateNote({ ...draft, origin: 'x'.repeat(MAX_ORIGIN + 1) })).toEqual(['El origen es demasiado largo.']);
    expect(ANKI_ORIGIN).toBe('Anki');
  });
});

import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { recordChanges, revertChanges } from '../../src/data/changeJournal';
import { LifeDatabase } from '../../src/data/db';

let counter = 0;
const freshDb = () => new LifeDatabase(`journal-test-${++counter}-${Math.random()}`);

describe('change journal (undo for deletes)', () => {
  it('puts back a deleted row and its cascaded rows exactly as they were', async () => {
    const db = freshDb();
    await db.table('zhNotes').bulkPut([{ id: 'n1', hanzi: '你好' }, { id: 'n2', hanzi: '谢谢' }]);
    await db.table('zhCards').bulkPut([
      { id: 'c1', noteId: 'n1', direction: 'recognition' },
      { id: 'c2', noteId: 'n1', direction: 'production' },
      { id: 'c3', noteId: 'n2', direction: 'recognition' },
    ]);

    const journal = await recordChanges(() => db.transaction('rw', db.table('zhNotes'), db.table('zhCards'), async () => {
      await db.table('zhCards').where('noteId').equals('n1').delete();
      await db.table('zhNotes').delete('n1');
    }));
    expect(await db.table('zhCards').count()).toBe(1);
    expect(journal).toHaveLength(3);

    await revertChanges(db, journal);
    expect(await db.table('zhNotes').get('n1')).toEqual({ id: 'n1', hanzi: '你好' });
    expect((await db.table('zhCards').where('noteId').equals('n1').toArray()).map((c) => c.id).sort()).toEqual(['c1', 'c2']);
    expect(await db.table('zhCards').count()).toBe(3);
  });

  it('undoes updates and removes rows the action created', async () => {
    const db = freshDb();
    await db.table('zhNotes').put({ id: 'n1', hanzi: '你好', meaning: 'hola' });
    const journal = await recordChanges(async () => {
      await db.table('zhNotes').put({ id: 'n1', hanzi: '你好', meaning: 'buenas' });
      await db.table('zhNotes').put({ id: 'n9', hanzi: '新' });
      await db.table('zhNotes').put({ id: 'n1', hanzi: '你好', meaning: 'otra' });
    });
    expect(journal).toHaveLength(2);
    await revertChanges(db, journal);
    expect(await db.table('zhNotes').toArray()).toEqual([{ id: 'n1', hanzi: '你好', meaning: 'hola' }]);
  });

  it('records nothing outside recordChanges', async () => {
    const db = freshDb();
    await db.table('zhNotes').put({ id: 'n1', hanzi: '你好' });
    const journal = await recordChanges(() => undefined);
    await db.table('zhNotes').delete('n1');
    expect(journal).toEqual([]);
  });
});

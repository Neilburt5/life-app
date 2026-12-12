import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { exportTables, importTables } from '../../src/data/backupStore';
import { noteSpec, tagSpec, TestDb } from './fixtures';

const specs = [noteSpec, tagSpec];
let db: TestDb;

beforeEach(() => {
  db = new TestDb();
});

describe('backup store', () => {
  it('exports every table', async () => {
    await db.notes.add({ id: 'n1', text: 'a' });
    await db.tags.add({ name: 't', color: 'blue' });
    expect(await exportTables(db, specs)).toEqual({ notes: [{ id: 'n1', text: 'a' }], tags: [{ name: 't', color: 'blue' }] });
  });

  it('adds only missing rows and never overwrites', async () => {
    await db.notes.add({ id: 'n1', text: 'mine' });
    const result = await importTables(db, specs, {
      notes: [{ id: 'n1', text: 'from backup' }, { id: 'n2', text: 'new' }],
      tags: [{ name: 't', color: 'blue' }],
    });
    expect(result).toEqual({ added: 2, skipped: 1 });
    expect(await db.notes.get('n1')).toEqual({ id: 'n1', text: 'mine' });
    expect(await db.notes.count()).toBe(2);
  });

  it('is idempotent', async () => {
    const data = { notes: [{ id: 'n1', text: 'a' }], tags: [] };
    await importTables(db, specs, data);
    expect(await importTables(db, specs, data)).toEqual({ added: 0, skipped: 1 });
  });

  it('keeps the first of duplicated keys inside one file', async () => {
    const result = await importTables(db, specs, { notes: [{ id: 'n1', text: 'first' }, { id: 'n1', text: 'second' }] });
    expect(result).toEqual({ added: 1, skipped: 1 });
    expect((await db.notes.get('n1'))?.text).toBe('first');
  });

  it('works with no modules', async () => {
    expect(await exportTables(db, [])).toEqual({});
    expect(await importTables(db, [], {})).toEqual({ added: 0, skipped: 0 });
  });
});

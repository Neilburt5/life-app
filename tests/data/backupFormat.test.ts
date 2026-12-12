import { describe, expect, it } from 'vitest';
import { BACKUP_SCHEMA_VERSION, buildBackup, countRows, parseBackup } from '../../src/data/backupFormat';
import { noteSpec, tagSpec } from './fixtures';

const specs = [noteSpec, tagSpec];
const file = (body: object) => JSON.stringify({ app: 'life-app', schemaVersion: 1, exportedAt: 'x', tables: {}, ...body });

describe('backup format', () => {
  it('round-trips tables', () => {
    const tables = { notes: [{ id: 'n1', text: 'hola' }], tags: [{ name: 'hsk3', color: 'red' }] };
    const backup = buildBackup(tables, new Date('2026-12-12T10:00:00Z'));
    expect(backup).toMatchObject({ app: 'life-app', schemaVersion: BACKUP_SCHEMA_VERSION, exportedAt: '2026-12-12T10:00:00.000Z' });
    const parsed = parseBackup(JSON.stringify(backup), specs);
    expect(parsed).toEqual({ ok: true, tables, schemaVersion: BACKUP_SCHEMA_VERSION });
    expect(countRows(tables)).toBe(2);
  });

  it('reads a table missing from an older file as empty', () => {
    const parsed = parseBackup(file({ tables: { notes: [] } }), specs);
    expect(parsed).toMatchObject({ ok: true, tables: { notes: [], tags: [] } });
  });

  it('rejects invalid JSON, other apps and newer versions', () => {
    expect(parseBackup('{', specs)).toMatchObject({ ok: false, error: expect.stringContaining('JSON') });
    expect(parseBackup(JSON.stringify({ app: 'other' }), specs)).toMatchObject({ ok: false });
    expect(parseBackup(file({ schemaVersion: BACKUP_SCHEMA_VERSION + 1 }), specs)).toMatchObject({
      ok: false,
      error: expect.stringContaining('más nueva'),
    });
  });

  it('points old Mis Finanzas backups to their own importer', () => {
    const parsed = parseBackup(JSON.stringify({ app: 'finance-tracker', schemaVersion: 2 }), specs);
    expect(parsed).toMatchObject({ ok: false, error: expect.stringContaining('Mis Finanzas') });
  });

  it('rejects the whole file if one row is damaged', () => {
    const parsed = parseBackup(file({ tables: { notes: [{ id: 'n1', text: 'ok' }, { id: 2 }] } }), specs);
    expect(parsed).toEqual({ ok: false, error: 'Hay un registro dañado en "Notas" (posición 2).' });
  });
});

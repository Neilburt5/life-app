import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { buildBackup, parseBackup } from '../../src/data/backupFormat';
import { exportTables, importTables } from '../../src/data/backupStore';
import { LifeDatabase } from '../../src/data/db';
import { allTableSpecs, MODULES } from '../../src/data/modules';
import { buildSheets } from '../../src/services/excelExport';
import { createGuitarRepository } from '../../src/modules/guitar/data/repository';
import { buildSourceFacts, effectiveValues, sourceDone } from '../../src/modules/habits/domain/sources';
import { describeSource } from '../../src/modules/habits/domain/describe';
import { isHabitSource } from '../../src/modules/habits/domain/validation';

const at = (iso: string) => () => new Date(iso);

describe('guitar rounds in the app', () => {
  it('saves valid rounds only, and they go through backup, restore and Excel', async () => {
    const db = new LifeDatabase(`gt-${Math.random()}`);
    const repo = createGuitarRepository(db, at('2026-12-20T18:00:00'));
    const saved = await repo.saveRound({ chords: ['C', 'G'], seconds: 60, changes: 31, bpm: null });
    expect(saved).toMatchObject({ day: '2026-12-20', changes: 31 });
    expect(await repo.saveRound({ chords: ['C'], seconds: 60, changes: 3, bpm: null })).toBeNull();
    expect(await repo.saveRound({ chords: ['C', 'G'], seconds: 60, changes: 3, bpm: 5 })).toBeNull();

    const specs = allTableSpecs();
    const parsed = parseBackup(JSON.stringify(buildBackup(await exportTables(db, specs), new Date())), specs);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const other = new LifeDatabase(`gt-${Math.random()}`);
    expect((await importTables(other, specs, parsed.tables)).added).toBe(1);
    expect(await other.guitarSessions.toArray()).toEqual([saved]);

    const sheet = buildSheets(parsed.tables, MODULES).GUITARRA;
    expect(sheet).toEqual([expect.objectContaining({ Fecha: '2026-12-20', Acordes: 'C – G', Cambios: 31, 'Cambios por minuto': 31, 'Metrónomo (bpm)': null })]);

    await repo.remove(saved!.id);
    expect(await db.guitarSessions.count()).toBe(0);
    db.close();
    other.close();
  });

  it('ticks a habit with the guitar source on days with a round', () => {
    expect(isHabitSource({ type: 'guitar' })).toBe(true);
    expect(describeSource({ type: 'guitar' })).toBe('Práctica de guitarra');
    const facts = buildSourceFacts({ guitarDays: ['2026-12-18', '2026-12-20'] });
    expect(sourceDone({ type: 'guitar' }, facts, '2026-12-18', '2026-12-20')).toBe(true);
    expect(sourceDone({ type: 'guitar' }, facts, '2026-12-19', '2026-12-20')).toBe(false);
    const values = effectiveValues({ source: { type: 'guitar' }, target: 1, startDate: '2026-12-01' }, new Map([['2026-12-20', 0]]), facts, '2026-12-20');
    expect([...values]).toEqual([['2026-12-20', 0], ['2026-12-18', 1]]);
  });
});

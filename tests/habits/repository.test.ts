import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildBackup, parseBackup } from '../../src/data/backupFormat';
import { exportTables, importTables } from '../../src/data/backupStore';
import { LifeDatabase } from '../../src/data/db';
import { allTableSpecs } from '../../src/data/modules';
import { createHabitsRepository, type HabitsRepository } from '../../src/modules/habits/data/repository';
import { describeFrequency, describeReminder, describeSource } from '../../src/modules/habits/domain/describe';
import type { HabitDraft } from '../../src/modules/habits/domain/validation';
import { habitFromBackup, isHabit, validateHabit } from '../../src/modules/habits/domain/validation';
import { habitSheets } from '../../src/modules/habits/excelSheets';

let repo: HabitsRepository;
let counter = 0;
const freshDb = () => new LifeDatabase(`habits-test-${++counter}-${Math.random()}`);

const draft = (over: Partial<HabitDraft> = {}): HabitDraft => ({
  name: 'Agua', icon: '💧', color: '#4a7fd6', kind: 'count', target: 8, unit: 'vasos', step: 1,
  frequency: { type: 'daily' }, time: '09:00', reminders: [{ id: 'r1', type: 'every', hours: 2, from: '09:00', to: '21:00' }],
  source: null, startDate: '2026-12-01', ...over,
});

beforeEach(() => {
  repo = createHabitsRepository(freshDb());
});

describe('habits repository', () => {
  it('cleans fields that do not apply to yes/no habits', async () => {
    const id = await repo.saveHabit(draft({ kind: 'check', target: 5, step: 2, unit: 'x', name: '  Leer ' }));
    expect(await repo.db.habits.get(id)).toMatchObject({ name: 'Leer', target: 1, step: 1, unit: '', archived: false });
  });

  it('adds taps, can undo, never goes below 0 and removes empty days', async () => {
    const id = await repo.saveHabit(draft());
    expect(await repo.addToDay(id, '2026-12-12', 1)).toBe(1);
    expect(await repo.addToDay(id, '2026-12-12', 1)).toBe(2);
    expect(await repo.addToDay(id, '2026-12-12', -1)).toBe(1);
    expect(await repo.addToDay(id, '2026-12-12', -5)).toBe(0);
    expect(await repo.db.habitLogs.count()).toBe(0);
  });

  it('toggles yes/no habits', async () => {
    const id = await repo.saveHabit(draft({ kind: 'check' }));
    await repo.toggle({ id, target: 1 }, '2026-12-12');
    expect((await repo.db.habitLogs.get(`${id}|2026-12-12`))?.value).toBe(1);
    await repo.toggle({ id, target: 1 }, '2026-12-12');
    expect(await repo.db.habitLogs.count()).toBe(0);
  });

  it('archives and deletes with its history', async () => {
    const id = await repo.saveHabit(draft());
    const other = await repo.saveHabit(draft({ name: 'Leer' }));
    await repo.addToDay(id, '2026-12-11', 3);
    await repo.addToDay(other, '2026-12-11', 1);
    await repo.setArchived(id, true);
    expect((await repo.db.habits.get(id))?.archived).toBe(true);
    await repo.deleteHabit(id);
    expect(await repo.db.habits.get(id)).toBeUndefined();
    expect(await repo.db.habitLogs.count()).toBe(1);
  });

  it('round-trips through the global backup', async () => {
    const id = await repo.saveHabit(draft());
    await repo.addToDay(id, '2026-12-11', 8);
    const text = JSON.stringify(buildBackup(await exportTables(repo.db, allTableSpecs())));
    const parsed = parseBackup(text, allTableSpecs());
    if (!parsed.ok) throw new Error(parsed.error);
    const other = freshDb();
    expect(await importTables(other, allTableSpecs(), parsed.tables)).toEqual({ added: 2, skipped: 0 });
    expect(await other.habits.get(id)).toEqual(await repo.db.habits.get(id));
  });

  it('reads habits from backups older than v9 as without source', () => {
    const old: Record<string, unknown> = { ...draft(), id: 'h', archived: false, createdAt: 'x', updatedAt: 'x' };
    delete old.source;
    expect(isHabit(old)).toBe(true);
    expect(habitFromBackup(old).source).toBeNull();
    expect(isHabit({ ...old, kind: 'check', source: { type: 'meals', count: 2 } })).toBe(true);
    expect(isHabit({ ...old, source: { type: 'meals', count: 2 } })).toBe(false); // only yes/no habits
    expect(isHabit({ ...old, kind: 'check', source: { type: 'steps' } })).toBe(false);
    expect(isHabit({ ...old, kind: 'limit', target: 0 })).toBe(true);
    expect(isHabit({ ...old, kind: 'count', target: 0 })).toBe(false);
  });

  it('upgrades habits stored by v3–v8 to source = null', async () => {
    const dbName = `habits-old-${Math.random()}`;
    const old = new Dexie(dbName);
    old.version(3).stores({ meta: 'key', habits: 'id', habitLogs: 'id, habitId, day' });
    const row: Record<string, unknown> = { ...draft(), id: 'h1', archived: false, createdAt: 'x', updatedAt: 'x' };
    delete row.source;
    await old.table('habits').add(row);
    old.close();
    const upgraded = new LifeDatabase(dbName);
    expect(await upgraded.habits.get('h1')).toMatchObject({ name: 'Agua', source: null });
    upgraded.close();
  });

  it('keeps the source only on yes/no habits and stores limits', async () => {
    const yes = await repo.saveHabit(draft({ kind: 'check', source: { type: 'training', routineId: null } }));
    expect((await repo.db.habits.get(yes))?.source).toEqual({ type: 'training', routineId: null });
    const phone = await repo.saveHabit(draft({ kind: 'limit', target: 120, unit: 'min', step: 5, source: { type: 'finance' } }));
    expect(await repo.db.habits.get(phone)).toMatchObject({ kind: 'limit', target: 120, unit: 'min', step: 1, source: null });
  });

  it('rejects damaged habit rows in a backup', () => {
    const text = JSON.stringify({ app: 'life-app', schemaVersion: 3, exportedAt: 'x', tables: { habits: [{ id: 'h', name: 'x' }] } });
    expect(parseBackup(text, allTableSpecs())).toMatchObject({ ok: false, error: expect.stringContaining('Hábitos') });
  });
});

describe('sources in texts and Excel', () => {
  it('describes each source', () => {
    expect(describeSource({ type: 'training', routineId: null })).toBe('Entreno terminado');
    expect(describeSource({ type: 'training', routineId: 'r' }, 'Pierna')).toBe('Entreno terminado: Pierna');
    expect(describeSource({ type: 'training', routineId: 'r' })).toBe('Entreno terminado: rutina borrada');
    expect(describeSource({ type: 'meals', count: 1 })).toBe('1 comida con kcal');
    expect(describeSource({ type: 'chinese' })).toBe('Repasos de chino terminados');
  });

  it('shows the kind and the source in the HÁBITOS sheet', () => {
    const base = { ...draft(), archived: false, createdAt: 'x', updatedAt: 'x' };
    const sheets = habitSheets(
      {
        habits: [
          { ...base, id: 'a', kind: 'check', target: 1, source: { type: 'training', routineId: 'r1' } },
          { ...base, id: 'b', kind: 'limit', target: 120, unit: 'min' },
        ],
        routines: [{ id: 'r1', name: 'Pierna' }],
      },
      '2026-12-11',
    );
    expect(sheets.HÁBITOS[0]).toMatchObject({ Tipo: 'Sí/No', 'Se marca solo con': 'Entreno terminado: Pierna' });
    expect(sheets.HÁBITOS[1]).toMatchObject({ Tipo: 'Límite', Objetivo: 120, Unidad: 'min', 'Se marca solo con': null });
  });
});

describe('validation and texts', () => {
  it('reports what to fix', () => {
    expect(validateHabit(draft())).toEqual([]);
    expect(validateHabit(draft({ name: ' ' }))).toContain('Ponle un nombre al hábito.');
    expect(validateHabit(draft({ frequency: { type: 'weekdays', days: [] } }))).toContain('Elige al menos un día.');
    expect(validateHabit(draft({ target: 0 }))).toHaveLength(1);
    expect(validateHabit(draft({ kind: 'limit', target: 0, unit: 'min' }))).toEqual([]);
    expect(validateHabit(draft({ kind: 'limit', target: -1 }))).toEqual(['El límite tiene que ser un número entero, 0 o más.']);
    expect(validateHabit(draft({ source: { type: 'chinese' } }))).toEqual(['Solo los hábitos Sí / No se pueden marcar solos.']);
    expect(validateHabit(draft({ kind: 'check', source: { type: 'meals', count: 0 } }))).toHaveLength(1);
    expect(validateHabit(draft({ kind: 'check', source: { type: 'meals', count: 3 } }))).toEqual([]);
    expect(validateHabit(draft({ reminders: [{ id: 'r', type: 'every', hours: 2, from: '21:00', to: '09:00' }] }))).toHaveLength(1);
  });

  it('describes frequencies and reminders in Spanish', () => {
    expect(describeFrequency({ type: 'weekdays', days: [5, 1, 3] })).toBe('L · X · V');
    expect(describeFrequency({ type: 'weekdays', days: [1, 2, 3, 4, 5] })).toBe('De lunes a viernes');
    expect(describeFrequency({ type: 'perWeek', times: 3 })).toBe('3 veces por semana');
    expect(describeReminder({ id: 'r', type: 'every', hours: 2, from: '09:00', to: '21:00' })).toBe('Cada 2 h de 09:00 a 21:00 (7 avisos)');
  });
});

describe('Excel sheets', () => {
  it('one row per habit with stats and one per day', () => {
    const sheets = habitSheets(
      {
        habits: [{ ...draft(), id: 'h1', archived: false, createdAt: 'x', updatedAt: 'x' }],
        habitLogs: [
          { id: 'h1|2026-12-10', habitId: 'h1', day: '2026-12-10', value: 8, updatedAt: 'x' },
          { id: 'h1|2026-12-11', habitId: 'h1', day: '2026-12-11', value: 5, updatedAt: 'x' },
        ],
      },
      '2026-12-11',
    );
    expect(sheets.HÁBITOS[0]).toMatchObject({ Hábito: 'Agua', Tipo: 'Cantidad', Objetivo: 8, 'Hora prevista': '09:00', 'Se marca solo con': null, 'Racha actual (días)': 1 });
    expect(sheets['REGISTRO HÁBITOS']).toEqual([
      { Fecha: '2026-12-11', Hábito: 'Agua', Valor: 5, Objetivo: 8, Cumplido: 0, Origen: 'Manual', 'ID hábito': 'h1' },
      { Fecha: '2026-12-10', Hábito: 'Agua', Valor: 8, Objetivo: 8, Cumplido: 1, Origen: 'Manual', 'ID hábito': 'h1' },
    ]);
  });
});

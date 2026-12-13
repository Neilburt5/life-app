import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { buildBackup, parseBackup } from '../../src/data/backupFormat';
import { exportTables, importTables } from '../../src/data/backupStore';
import { LifeDatabase } from '../../src/data/db';
import { allTableSpecs, MODULES } from '../../src/data/modules';
import { buildSheets } from '../../src/services/excelExport';
import { formatSleep, formatSleepShort } from '../../src/modules/health/domain/format';
import { isHealthDay } from '../../src/modules/health/domain/validation';
import type { HealthDay } from '../../src/modules/health/domain/types';
import { loadSourceFacts } from '../../src/modules/habits/data/sourceFacts';
import { describeSource } from '../../src/modules/habits/domain/describe';
import { buildSourceFacts, sourceDone } from '../../src/modules/habits/domain/sources';
import { validateHabit } from '../../src/modules/habits/domain/validation';
import { habit } from '../habits/factories';

const day = (over: Partial<HealthDay>): HealthDay => ({ day: '2026-12-12', steps: 9500, sleepMin: 410, restingHr: 54, activeKcal: 520, importedAt: '2026-12-13T10:00:00.000Z', ...over });

describe('Salud data', () => {
  it('validates days, with any field empty', () => {
    expect(isHealthDay(day({}))).toBe(true);
    expect(isHealthDay(day({ steps: null, sleepMin: null, restingHr: null, activeKcal: null }))).toBe(true);
    expect(isHealthDay(day({ sleepMin: 1500 }))).toBe(false);
    expect(isHealthDay(day({ restingHr: 5 }))).toBe(false);
    expect(isHealthDay(day({ steps: 1.5 }))).toBe(false);
  });

  it('round-trips through the backup and fills the SALUD sheet', async () => {
    const db = new LifeDatabase(`health-${Math.random()}`);
    await db.healthDays.bulkAdd([day({}), day({ day: '2026-12-13', sleepMin: null })]);
    const specs = allTableSpecs();
    const parsed = parseBackup(JSON.stringify(buildBackup(await exportTables(db, specs))), specs);
    if (!parsed.ok) throw new Error(parsed.error);
    const other = new LifeDatabase(`health-${Math.random()}`);
    await importTables(other, specs, parsed.tables);
    expect(await other.healthDays.get('2026-12-12')).toEqual(day({}));
    const sheets = buildSheets(parsed.tables, MODULES, new Date('2026-12-13T12:00:00'));
    expect(sheets.SALUD).toEqual([
      { Fecha: '2026-12-13', Pasos: 9500, 'Sueño (h)': null, 'Sueño (min)': null, 'Pulso en reposo (lpm)': 54, 'Kcal activas': 520, Importado: '2026-12-13' },
      { Fecha: '2026-12-12', Pasos: 9500, 'Sueño (h)': 6.83, 'Sueño (min)': 410, 'Pulso en reposo (lpm)': 54, 'Kcal activas': 520, Importado: '2026-12-13' },
    ]);
  });

  it('opens a v10 database and adds the table', async () => {
    const name = `health-old-${Math.random()}`;
    const old = new Dexie(name);
    old.version(1).stores({ meta: 'key' });
    await old.table('meta').put({ key: 'x', value: 1 });
    old.close();
    const db = new LifeDatabase(name);
    expect(await db.healthDays.count()).toBe(0);
    expect((await db.meta.get('x'))?.value).toBe(1);
    db.close();
  });

  it('formats sleep', () => {
    expect([45, 420, 410].map(formatSleep)).toEqual(['45 min', '7 h', '6 h 50 min']);
    expect([45, 420, 405].map(formatSleepShort)).toEqual(['0 h 45', '7 h', '6 h 45']);
  });
});

describe('habit source: steps', () => {
  it('ticks the day when the imported steps reach the number', async () => {
    const facts = buildSourceFacts({ healthDays: [{ day: '2026-12-12', steps: 9500 }, { day: '2026-12-11', steps: 7999 }, { day: '2026-12-10', steps: null }] });
    const src = { type: 'steps', min: 8000 } as const;
    expect(['2026-12-12', '2026-12-11', '2026-12-10'].map((d) => sourceDone(src, facts, d, '2026-12-13'))).toEqual([true, false, false]);
    expect(describeSource(src)).toBe('8000 pasos o más'.replace('8000', new Intl.NumberFormat('es-ES').format(8000)));
    const db = new LifeDatabase(`steps-${Math.random()}`);
    await db.healthDays.add(day({}));
    const loaded = await loadSourceFacts(db, [habit({ source: src })], '2026-12-13');
    expect(loaded.steps.get('2026-12-12')).toBe(9500);
  });

  it('checks the number in the form', () => {
    const h = habit({});
    expect(validateHabit({ ...h, source: { type: 'steps', min: 8000 } })).toEqual([]);
    expect(validateHabit({ ...h, source: { type: 'steps', min: Number.NaN } })).toEqual(['Los pasos tienen que ser un número entero entre 1 y 100.000.']);
  });
});

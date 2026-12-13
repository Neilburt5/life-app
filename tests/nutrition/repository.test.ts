import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildBackup, parseBackup } from '../../src/data/backupFormat';
import { exportTables, importTables } from '../../src/data/backupStore';
import { LifeDatabase } from '../../src/data/db';
import { allTableSpecs, MODULES } from '../../src/data/modules';
import { buildSheets } from '../../src/services/excelExport';
import { createNutritionRepository, sortSavedMeals, type NutritionRepository } from '../../src/modules/nutrition/data/repository';
import { isNutritionGoal, validateGoal, validateSavedMeal } from '../../src/modules/nutrition/domain/validation';
import { createTrainingRepository } from '../../src/modules/training/data/repository';
import { isMealRow, mealFromBackup, validateMeal } from '../../src/modules/training/domain/media';
import type { SavedMeal } from '../../src/modules/nutrition/domain/types';

let db: LifeDatabase;
let repo: NutritionRepository;
let counter = 0;
const name = () => `nutrition-test-${++counter}-${Math.random()}`;
const clock = () => new Date('2026-12-14T10:00:00.000Z');

beforeEach(() => {
  db = new LifeDatabase(name());
  repo = createNutritionRepository(db, clock);
});

describe('meals with kcal and protein', () => {
  it('saves them, null when left empty', async () => {
    const training = createTrainingRepository(db, clock);
    const a = await training.saveMeal({ day: '2026-12-14', time: '14:00', type: 'lunch', text: 'Lentejas', photo: null, kcal: 650, proteinG: 32 });
    const b = await training.saveMeal({ day: '2026-12-14', time: null, type: 'snack', text: 'Fruta', photo: null });
    expect(await db.meals.get(a)).toMatchObject({ kcal: 650, proteinG: 32 });
    expect(await db.meals.get(b)).toMatchObject({ kcal: null, proteinG: null });
  });

  it('checks the numbers in the form', () => {
    const base = { day: '2026-12-14', time: '14:00', text: 'x', photo: null };
    expect(validateMeal({ ...base, kcal: 650, proteinG: 30 })).toEqual([]);
    expect(validateMeal({ ...base, kcal: -1, proteinG: 2.5 })).toHaveLength(2);
    expect(validateMeal({ ...base, kcal: 10_001, proteinG: null })).toHaveLength(1);
  });

  it('reads meals from backups older than v8 as without kcal', () => {
    const old = { id: 'm', day: '2026-12-01', time: null, type: 'lunch', text: 'Arroz', photo: null, createdAt: 'x', updatedAt: 'x' };
    expect(isMealRow(old)).toBe(true);
    expect(mealFromBackup(old)).toMatchObject({ kcal: null, proteinG: null });
    expect(isMealRow({ ...old, kcal: 1.5 })).toBe(false);
  });

  it('upgrades meals stored by v5–v7 to kcal = null', async () => {
    const dbName = name();
    const old = new Dexie(dbName);
    old.version(5).stores({ meta: 'key', meals: 'id, day' });
    await old.table('meals').add({ id: 'm1', day: '2026-12-01', time: null, type: 'lunch', text: 'Arroz', photo: null, createdAt: 'x', updatedAt: 'x' });
    old.close();
    const upgraded = new LifeDatabase(dbName);
    expect(await upgraded.meals.get('m1')).toMatchObject({ text: 'Arroz', kcal: null, proteinG: null });
    upgraded.close();
  });
});

describe('Mis comidas', () => {
  it('logs a saved meal with one tap and counts the use', async () => {
    const id = await repo.saveSavedMeal({ name: 'Avena', type: 'breakfast', text: 'Avena con plátano', kcal: 420, proteinG: 18 });
    const mealId = await repo.logSavedMeal(id, '2026-12-14', '08:30');
    expect(await db.meals.get(mealId)).toMatchObject({ day: '2026-12-14', time: '08:30', type: 'breakfast', text: 'Avena con plátano', kcal: 420, proteinG: 18 });
    expect(await db.savedMeals.get(id)).toMatchObject({ uses: 1, lastUsedAt: '2026-12-14T10:00:00.000Z' });
  });

  it('guesses the meal type from the time when the saved one has none', async () => {
    const id = await repo.saveSavedMeal({ name: 'Yogur', type: null, text: '', kcal: 120, proteinG: 10 });
    const mealId = await repo.logSavedMeal(id, '2026-12-14', '21:00');
    expect(await db.meals.get(mealId)).toMatchObject({ type: 'dinner', text: 'Yogur' });
  });

  it('saves a logged meal as usual', async () => {
    const training = createTrainingRepository(db, clock);
    const mealId = await training.saveMeal({ day: '2026-12-14', time: '14:00', type: 'lunch', text: 'Pollo con arroz', photo: null, kcal: 700, proteinG: 45 });
    const id = await repo.saveMealAsUsual((await db.meals.get(mealId))!, '  Pollo  ');
    expect(await db.savedMeals.get(id)).toMatchObject({ name: 'Pollo', type: 'lunch', kcal: 700, proteinG: 45, uses: 1 });
  });

  it('sorts by use, then last use, then name', () => {
    const m = (name: string, uses: number, lastUsedAt: string | null) => ({ name, uses, lastUsedAt }) as SavedMeal;
    expect(sortSavedMeals([m('B', 1, null), m('A', 1, null), m('C', 5, null), m('D', 1, '2026-12-01')]).map((x) => x.name)).toEqual(['C', 'D', 'A', 'B']);
  });

  it('validates the form', () => {
    expect(validateSavedMeal({ name: ' ', type: null, text: '', kcal: null, proteinG: null })).toEqual(['Ponle un nombre.']);
    expect(validateSavedMeal({ name: 'x', type: null, text: '', kcal: 300, proteinG: 20 })).toEqual([]);
  });
});

describe('complete days and goals', () => {
  it('marks and unmarks a day', async () => {
    await repo.setDayComplete('2026-12-14', true);
    expect(await db.nutritionDays.get('2026-12-14')).toMatchObject({ complete: true });
    await repo.setDayComplete('2026-12-14', false);
    expect(await db.nutritionDays.get('2026-12-14')).toMatchObject({ complete: false });
  });

  it('saves the goals; keeping weight has no pace', async () => {
    await repo.saveGoal({ kcal: 2300, proteinG: 150, weightGoal: 'keep', paceG: 500 });
    const g = await repo.getGoal();
    expect(g).toMatchObject({ id: 'goal', kcal: 2300, proteinG: 150, weightGoal: 'keep', paceG: 0 });
    expect(isNutritionGoal(g)).toBe(true);
  });

  it('only accepts the offered paces', () => {
    expect(validateGoal({ kcal: 2000, proteinG: null, weightGoal: 'lose', paceG: 500 })).toEqual([]);
    expect(validateGoal({ kcal: 2000, proteinG: null, weightGoal: 'gain', paceG: 750 })).toEqual(['Elige un ritmo de la lista.']);
    expect(validateGoal({ kcal: 100, proteinG: 0, weightGoal: null, paceG: 0 })).toHaveLength(2);
  });
});

describe('backup and Excel', () => {
  it('round-trips every nutrition table and adds the sheets', async () => {
    const training = createTrainingRepository(db, clock);
    await training.saveMeal({ day: '2026-12-14', time: '14:00', type: 'lunch', text: 'Lentejas', photo: null, kcal: 650, proteinG: 32 });
    const id = await repo.saveSavedMeal({ name: 'Avena', type: 'breakfast', text: '', kcal: 420, proteinG: 18 });
    await repo.logSavedMeal(id, '2026-12-14', '08:30');
    await repo.setDayComplete('2026-12-14', true);
    await repo.saveGoal({ kcal: 2300, proteinG: 150, weightGoal: 'lose', paceG: 500 });

    const tables = await exportTables(db, allTableSpecs(), { photos: true });
    const parsed = parseBackup(JSON.stringify(buildBackup(tables)), allTableSpecs());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const other = new LifeDatabase(name());
    await importTables(other, allTableSpecs(), parsed.tables);
    expect(await other.savedMeals.count()).toBe(1);
    expect(await other.nutritionDays.get('2026-12-14')).toMatchObject({ complete: true });
    expect(await other.meals.where('day').equals('2026-12-14').count()).toBe(2);

    const sheets = buildSheets(tables, MODULES, new Date('2026-12-14T10:00:00'));
    expect(sheets['MIS COMIDAS'][0]).toMatchObject({ Nombre: 'Avena', Kcal: 420, Usos: 1 });
    expect(sheets['DÍAS COMPLETOS'][0]).toMatchObject({ Fecha: '2026-12-14', Completo: 'Sí' });
    expect(sheets.OBJETIVOS[0]).toMatchObject({ 'Kcal al día': 2300, 'Meta de peso': 'Perder', 'Ritmo (kg/semana)': 0.5 });
    expect(sheets.COMIDAS.find((r) => r.Descripción === 'Lentejas')).toMatchObject({ Kcal: 650, 'Proteína (g)': 32 });
  });
});

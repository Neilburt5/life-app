import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { buildBackup, parseBackup } from '../../src/data/backupFormat';
import { exportTables, importTables } from '../../src/data/backupStore';
import { LifeDatabase } from '../../src/data/db';
import { allTableSpecs } from '../../src/data/modules';
import { createTrainingRepository } from '../../src/modules/training/data/repository';
import { defaultMealType, fitSize, sortMeals, validateMeal } from '../../src/modules/training/domain/media';
import { base64Size, blobToDataUrl, dataUrlToBlob, isDataUrl } from '../../src/shared/blobCodec';

const jpeg = (bytes: number[]) => new Blob([new Uint8Array(bytes)], { type: 'image/jpeg' });
let n = 0;
const freshRepo = () => createTrainingRepository(new LifeDatabase(`media-test-${++n}-${Math.random()}`));

describe('blob codec', () => {
  it('round-trips bytes and type through a data URL', async () => {
    const bytes = Array.from({ length: 70_000 }, (_, i) => (i * 7) % 256);
    const url = await blobToDataUrl(jpeg(bytes));
    expect(url.startsWith('data:image/jpeg;base64,')).toBe(true);
    expect(isDataUrl(url)).toBe(true);
    const back = dataUrlToBlob(url);
    expect(back.type).toBe('image/jpeg');
    expect([...new Uint8Array(await back.arrayBuffer())]).toEqual(bytes);
    expect(url.length - 'data:image/jpeg;base64,'.length).toBe(base64Size(bytes.length));
  });

  it('rejects things that are not data URLs', () => {
    expect(isDataUrl('hola')).toBe(false);
    expect(isDataUrl({})).toBe(false);
  });
});

describe('photo size', () => {
  it('fits the long side in 1080 px and never enlarges', () => {
    expect(fitSize(4032, 3024)).toEqual({ width: 1080, height: 810 });
    expect(fitSize(3024, 4032)).toEqual({ width: 810, height: 1080 });
    expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
  });
});

describe('meals', () => {
  it('needs a text or a photo', () => {
    expect(validateMeal({ day: '2026-12-14', time: '14:00', text: ' ', photo: null })).toEqual(['Escribe qué has comido o añade una foto.']);
    expect(validateMeal({ day: '2026-12-14', time: null, text: '', photo: jpeg([1]) })).toEqual([]);
    expect(validateMeal({ day: '2026-12-14', time: '25:00', text: 'x', photo: null })).toEqual(['La hora no es válida.']);
  });
});

describe('photos and meals in the backup', () => {
  const fill = async () => {
    const repo = freshRepo();
    await repo.addPhoto({ day: '2026-12-14', blob: jpeg([1, 2, 3]), width: 810, height: 1080, note: 'frente' });
    await repo.saveMeal({ day: '2026-12-14', time: '14:00', type: 'lunch', text: 'Lentejas', photo: jpeg([9, 9]) });
    await repo.saveMeal({ day: '2026-12-14', time: null, type: 'snack', text: 'Fruta', photo: null });
    return repo;
  };

  it('travels as data URLs and comes back as Blobs', async () => {
    const repo = await fill();
    const specs = allTableSpecs();
    const text = JSON.stringify(buildBackup(await exportTables(repo.db, specs)));
    const parsed = parseBackup(text, specs);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const other = freshRepo();
    await importTables(other.db, specs, parsed.tables);
    const [photo] = await other.db.progressPhotos.toArray();
    expect(photo.blob).toBeInstanceOf(Blob);
    expect([...new Uint8Array(await photo.blob.arrayBuffer())]).toEqual([1, 2, 3]);
    const lunch = (await other.db.meals.toArray()).find((m) => m.type === 'lunch');
    expect(lunch?.photo).toBeInstanceOf(Blob);
    expect((await other.db.meals.toArray()).find((m) => m.type === 'snack')?.photo).toBeNull();
  });

  it('can leave the photos out', async () => {
    const repo = await fill();
    const tables = await exportTables(repo.db, allTableSpecs(), { photos: false });
    expect(tables.progressPhotos).toEqual([]);
    expect((tables.meals as { photo: unknown }[]).map((m) => m.photo)).toEqual([null, null]);
    expect(parseBackup(JSON.stringify(buildBackup(tables)), allTableSpecs()).ok).toBe(true);
  });

  it('rejects a photo row without a valid image', () => {
    const text = JSON.stringify({ app: 'life-app', schemaVersion: 5, exportedAt: 'x', tables: { progressPhotos: [{ id: 'p', day: '2026-12-14', blob: {}, width: 1, height: 1, note: '', createdAt: '', updatedAt: '' }] } });
    expect(parseBackup(text, allTableSpecs())).toMatchObject({ ok: false });
  });
});

describe('meal helpers', () => {
  it('guesses the meal from the time', () => {
    expect(defaultMealType('08:15')).toBe('breakfast');
    expect(defaultMealType('14:30')).toBe('lunch');
    expect(defaultMealType('18:00')).toBe('snack');
    expect(defaultMealType('21:45')).toBe('dinner');
  });

  it('orders by time, then the untimed ones by type', () => {
    const m = (type: 'breakfast' | 'lunch' | 'dinner' | 'snack', time: string | null, createdAt = '1') => ({ type, time, createdAt });
    expect(sortMeals([m('dinner', null), m('lunch', '14:00'), m('snack', null), m('breakfast', '08:00')]).map((x) => x.type))
      .toEqual(['breakfast', 'lunch', 'snack', 'dinner']);
  });
});

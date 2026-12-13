import { describe, expect, it } from 'vitest';
import { buildSheets } from '../../src/services/excelExport';
import { MODULES } from '../../src/data/modules';
import { trainingSheets } from '../../src/modules/training/excelSheets';
import { exercise, routine, set, workout } from './factories';

describe('trainingSheets', () => {
  it('builds one row per workout, set, routine, weight and meal', () => {
    const w1 = workout('2026-11-01', [exercise('lib-press-banca', [set(80, 5)])]);
    const w2 = workout('2026-11-08', [exercise('lib-press-banca', [set(82.5, 5), set(60, 10, { kind: 'drop' }), set(1, 1, { done: false })])]);
    const draft = workout('2026-11-09', [exercise('lib-press-banca', [set(100, 1)])], { status: 'active', endedAt: null });
    const sheets = trainingSheets({
      workouts: [w1, w2, draft],
      routines: [routine({ name: 'Pecho', days: [1, 4] })],
      exercises: [{ id: 'own', name: 'Mío', muscle: 'core', equipment: 'other', logType: 'time', archived: false, createdAt: '', updatedAt: '' }],
      bodyWeights: [{ day: '2026-11-01', grams: 75_000, updatedAt: '' }, { day: '2026-11-02', grams: 74_500, updatedAt: '' }],
      meals: [{ id: 'm1', day: '2026-11-01', time: '14:00', type: 'lunch', text: 'Lentejas', photo: null, createdAt: '', updatedAt: '' }],
    });
    expect(Object.keys(sheets)).toEqual(['ENTRENOS', 'SERIES', 'EJERCICIOS', 'RUTINAS', 'PESO CORPORAL', 'COMIDAS']);
    expect(sheets.ENTRENOS).toHaveLength(2);
    expect(sheets.ENTRENOS[0]).toMatchObject({ Fecha: '2026-11-08', 'Duración (min)': 65, 'Volumen (kg)': 1012.5, Series: 2, Récords: 2 });
    expect(sheets.SERIES).toHaveLength(3);
    expect(sheets.SERIES[1]).toMatchObject({ Ejercicio: 'Press banca', Tipo: 'Drop set', 'Peso (kg)': 60, Reps: 10, '1RM estimado (kg)': 80 });
    expect(sheets.EJERCICIOS[0]).toMatchObject({ Ejercicio: 'Mío', 'Grupo muscular': 'Core', Registro: 'Tiempo' });
    expect(sheets.RUTINAS[0]).toMatchObject({ Rutina: 'Pecho', Días: 'L · J', Ejercicios: 'Press banca', Series: 2 });
    expect(sheets['PESO CORPORAL'][0]).toMatchObject({ Fecha: '2026-11-02', 'Peso (kg)': 74.5, 'Media 7 días (kg)': 74.8 });
    expect(sheets.COMIDAS[0]).toMatchObject({ Tipo: 'Comida', Descripción: 'Lentejas' });
  });

  it('fits in the workbook with the other modules and works empty', () => {
    expect(Object.keys(buildSheets({}, MODULES))).toContain('ENTRENOS');
    expect(trainingSheets({}).SERIES).toEqual([]);
  });
});

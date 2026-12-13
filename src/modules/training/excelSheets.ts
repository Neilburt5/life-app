import type { BackupTables } from '../../data/backupFormat';
import type { SheetRows } from '../../services/excelExport';
import { describeDays } from './domain/workout';
import { EQUIPMENT_LABELS, exerciseIndex, LOG_TYPE_LABELS, MUSCLE_LABELS, unknownExercise } from './domain/catalog';
import { MEAL_LABELS, sortMeals } from './domain/media';
import { bodyWeightSeries, epley1RM, history, recordsByWorkout, workoutVolume } from './domain/metrics';
import type { BodyWeight, CustomExercise, Meal, Routine, Workout } from './domain/types';
import { durationMinutes, startClock } from './domain/workout';

/** Grams -> kg as a number Excel can sum (up to 3 decimals). */
const kg = (g: number | null) => (g === null ? null : Math.round(g) / 1000);
const km = (m: number | null) => (m === null ? null : Math.round(m) / 1000);

/**
 * ENTRENOS (one row per finished workout), SERIES (one per set), EJERCICIOS (own exercises),
 * RUTINAS (one per routine), PESO CORPORAL (one per day), COMIDAS (one per meal). Photos are never exported.
 */
export function trainingSheets(tables: BackupTables): Record<string, SheetRows> {
  const custom = (tables.exercises ?? []) as CustomExercise[];
  const routines = (tables.routines ?? []) as Routine[];
  const workouts = (tables.workouts ?? []) as Workout[];
  const weights = (tables.bodyWeights ?? []) as BodyWeight[];
  const meals = (tables.meals ?? []) as Meal[];
  const index = exerciseIndex(custom);
  const ex = (id: string) => index.get(id) ?? unknownExercise(id);
  const routineName = new Map(routines.map((r) => [r.id, r.name]));
  const done = history(workouts);
  const records = recordsByWorkout(workouts, (id) => ex(id).logType);

  const workoutRows = done.map((w) => ({
    Fecha: w.day,
    Inicio: startClock(w),
    Entreno: w.name,
    Rutina: w.routineId ? (routineName.get(w.routineId) ?? null) : null,
    'Duración (min)': durationMinutes(w),
    'Volumen (kg)': kg(workoutVolume(w)),
    Series: w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0),
    Récords: records.get(w.id)?.length ?? 0,
    Nota: w.note || null,
    ID: w.id,
  }));

  const setRows = done.flatMap((w) =>
    w.exercises.flatMap((e) =>
      e.sets.filter((s) => s.done).map((s, i) => {
        const x = ex(e.exerciseId);
        return {
          Fecha: w.day,
          Entreno: w.name,
          Ejercicio: x.name,
          'Grupo muscular': MUSCLE_LABELS[x.muscle],
          Serie: i + 1,
          Tipo: s.kind === 'drop' ? 'Drop set' : 'Normal',
          'Peso (kg)': kg(s.weightG),
          Reps: s.reps,
          'Tiempo (s)': s.seconds,
          'Distancia (km)': km(s.meters),
          '1RM estimado (kg)': s.weightG && s.reps ? kg(epley1RM(s.weightG, s.reps)) : null,
          'ID entreno': w.id,
        };
      }),
    ),
  );

  const exerciseRows = custom.map((e) => ({
    Ejercicio: e.name,
    'Grupo muscular': MUSCLE_LABELS[e.muscle],
    Equipo: EQUIPMENT_LABELS[e.equipment],
    Registro: LOG_TYPE_LABELS[e.logType],
    Archivado: e.archived ? 1 : 0,
    ID: e.id,
  }));

  const routineRows = [...routines].sort((a, b) => a.position - b.position).map((r) => ({
    Rutina: r.name,
    Días: describeDays(r.days),
    Ejercicios: r.exercises.map((e) => ex(e.exerciseId).name).join(', '),
    Series: r.exercises.reduce((n, e) => n + e.sets.length, 0),
    ID: r.id,
  }));

  const weightRows = bodyWeightSeries(weights).reverse().map((p) => ({
    Fecha: p.day,
    'Peso (kg)': kg(p.grams),
    'Media 7 días (kg)': Math.round(p.avg7G / 100) / 10,
  }));

  const byDay = new Map<string, Meal[]>();
  for (const m of meals) byDay.set(m.day, [...(byDay.get(m.day) ?? []), m]);
  const mealRows = [...byDay.keys()].sort().reverse().flatMap((day) =>
    sortMeals(byDay.get(day) ?? []).map((m) => ({ Fecha: m.day, Hora: m.time, Tipo: MEAL_LABELS[m.type], Descripción: m.text, Kcal: m.kcal ?? null, 'Proteína (g)': m.proteinG ?? null, ID: m.id })),
  );

  return {
    ENTRENOS: workoutRows,
    SERIES: setRows,
    EJERCICIOS: exerciseRows,
    RUTINAS: routineRows,
    'PESO CORPORAL': weightRows,
    COMIDAS: mealRows,
  };
}

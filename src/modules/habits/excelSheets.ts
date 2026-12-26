import type { BackupTables } from '../../data/backupFormat';
import type { SheetRows } from '../../services/excelExport';
import type { IsoDay } from '../../shared/dates';
import { describeFrequency, describeReminder, describeSource, KIND_LABEL } from './domain/describe';
import { expectedTime, groupLogs, isDone } from './domain/schedule';
import { buildSourceFacts, effectiveValues, type FactRows } from './domain/sources';
import { completionRate, streaks } from './domain/stats';
import type { Habit, HabitLog } from './domain/types';

/**
 * HÁBITOS: one row per habit (with its current stats). REGISTRO HÁBITOS: one row per habit and day,
 * including the days a habit's source marked ("Automático"); those are derived, never stored.
 * Chinese "no cards left today" is not in the backup, so today's Chinese auto mark is left out.
 */
export function habitSheets(tables: BackupTables, today: IsoDay): Record<string, SheetRows> {
  const habits = (tables.habits ?? []) as Habit[];
  const logs = (tables.habitLogs ?? []) as HabitLog[];
  const logged = groupLogs(logs);
  const facts = buildSourceFacts({
    workouts: tables.workouts as FactRows['workouts'],
    reviewDays: ((tables.zhReviews ?? []) as { day: IsoDay }[]).map((r) => r.day),
    transactionDays: ((tables.financeTransactions ?? []) as { date: IsoDay }[]).map((t) => t.date),
    meals: tables.meals as FactRows['meals'],
    healthDays: tables.healthDays as FactRows['healthDays'],
    guitarDays: ((tables.guitarSessions ?? []) as { day: IsoDay }[]).map((s) => s.day),
  });
  const byHabit = new Map(habits.map((h) => [h.id, effectiveValues(h, logged.get(h.id) ?? new Map(), facts, today)]));
  const autoRows = habits.flatMap((h) => {
    const own = logged.get(h.id) ?? new Map();
    return [...(byHabit.get(h.id) ?? new Map())].filter(([day]) => !own.has(day)).map(([day, value]) => ({ habitId: h.id, day, value, auto: true }));
  });
  const byId = new Map(habits.map((h) => [h.id, h]));
  const routineNames = new Map(((tables.routines ?? []) as { id: string; name: string }[]).map((r) => [r.id, r.name]));

  const habitRows = habits.map((h) => {
    const values = byHabit.get(h.id) ?? new Map();
    const s = streaks(h, values, today);
    const rate = completionRate(h, values, today);
    return {
      Hábito: h.name,
      Icono: h.icon,
      Tipo: KIND_LABEL[h.kind],
      Objetivo: h.target,
      Unidad: h.unit || null,
      'Suma por toque': h.step,
      Frecuencia: describeFrequency(h.frequency),
      'Hora prevista': expectedTime(h),
      Recordatorios: h.reminders.map(describeReminder).join('; ') || null,
      'Se marca solo con': h.source ? describeSource(h.source, h.source.type === 'training' && h.source.routineId ? routineNames.get(h.source.routineId) : undefined) : null,
      Inicio: h.startDate,
      Archivado: h.archived ? 1 : 0,
      'Racha actual (días)': s.current,
      'Mejor racha (días)': s.best,
      '% 30 días': rate === null ? null : Math.round(rate * 100),
      ID: h.id,
    };
  });

  const logRows = [...logs.map((l) => ({ habitId: l.habitId, day: l.day, value: l.value, auto: false })), ...autoRows]
    .sort((a, b) => b.day.localeCompare(a.day) || a.habitId.localeCompare(b.habitId))
    .map((l) => {
      const h = byId.get(l.habitId);
      return {
        Fecha: l.day,
        Hábito: h?.name ?? 'Hábito borrado',
        Valor: l.value,
        Objetivo: h?.target ?? null,
        Cumplido: h ? (isDone(h, l.value) ? 1 : 0) : null,
        Origen: l.auto ? 'Automático' : 'Manual',
        'ID hábito': l.habitId,
      };
    });

  return { HÁBITOS: habitRows, 'REGISTRO HÁBITOS': logRows };
}

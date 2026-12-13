import type { BackupTables } from '../../data/backupFormat';
import type { SheetRows } from '../../services/excelExport';
import type { IsoDay } from '../../shared/dates';
import { describeFrequency, describeReminder, describeSource, KIND_LABEL } from './domain/describe';
import { expectedTime, groupLogs } from './domain/schedule';
import { completionRate, streaks } from './domain/stats';
import type { Habit, HabitLog } from './domain/types';

/** HÁBITOS: one row per habit (with its current stats). REGISTRO HÁBITOS: one row per habit and day. */
export function habitSheets(tables: BackupTables, today: IsoDay): Record<string, SheetRows> {
  const habits = (tables.habits ?? []) as Habit[];
  const logs = (tables.habitLogs ?? []) as HabitLog[];
  const byHabit = groupLogs(logs);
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

  const logRows = [...logs]
    .sort((a, b) => b.day.localeCompare(a.day) || a.habitId.localeCompare(b.habitId))
    .map((l) => {
      const h = byId.get(l.habitId);
      return {
        Fecha: l.day,
        Hábito: h?.name ?? 'Hábito borrado',
        Valor: l.value,
        Objetivo: h?.target ?? null,
        Cumplido: h ? (l.value >= h.target ? 1 : 0) : null,
        'ID hábito': l.habitId,
      };
    });

  return { HÁBITOS: habitRows, 'REGISTRO HÁBITOS': logRows };
}

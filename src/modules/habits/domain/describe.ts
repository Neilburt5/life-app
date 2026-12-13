import { WEEKDAY_LONG, WEEKDAY_SHORT } from './catalog';
import { reminderTimes } from './schedule';
import type { Frequency, Habit, HabitKind, HabitSource, Reminder } from './types';

export function describeFrequency(f: Frequency): string {
  switch (f.type) {
    case 'daily':
      return 'Cada día';
    case 'weekdays': {
      const days = [...f.days].sort((a, b) => a - b);
      if (days.length === 7) return 'Cada día';
      if (days.join() === '1,2,3,4,5') return 'De lunes a viernes';
      if (days.join() === '6,7') return 'Fines de semana';
      if (days.length === 1) return `Los ${WEEKDAY_LONG[days[0] - 1]}`;
      return days.map((d) => WEEKDAY_SHORT[d - 1]).join(' · ');
    }
    case 'perWeek':
      return f.times === 1 ? '1 vez por semana' : `${f.times} veces por semana`;
  }
}

export function describeReminder(r: Reminder): string {
  if (r.type === 'at') return `A las ${r.time}`;
  const n = reminderTimes(r).length;
  return `Cada ${r.hours} h de ${r.from} a ${r.to} (${n} ${n === 1 ? 'aviso' : 'avisos'})`;
}

/** "3/8 vasos" or "Hecho" / "Pendiente". */
export function describeProgress(habit: Pick<Habit, 'kind' | 'target' | 'unit'>, value: number): string {
  if (habit.kind === 'check') return value >= habit.target ? 'Hecho' : 'Pendiente';
  return `${value}/${habit.target}${habit.unit ? ` ${habit.unit}` : ''}`;
}

export const KIND_LABEL: Record<HabitKind, string> = { check: 'Sí/No', count: 'Cantidad', limit: 'Límite' };

/** "Entreno terminado: Pierna", "2 comidas con kcal"… `routineName` undefined = the routine was deleted. */
export function describeSource(source: HabitSource, routineName?: string): string {
  switch (source.type) {
    case 'training':
      if (source.routineId === null) return 'Entreno terminado';
      return `Entreno terminado: ${routineName ?? 'rutina borrada'}`;
    case 'chinese':
      return 'Repasos de chino terminados';
    case 'finance':
      return 'Movimiento apuntado en Finanzas';
    case 'meals':
      return `${source.count} ${source.count === 1 ? 'comida' : 'comidas'} con kcal`;
  }
}

export const daysLabel = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`;

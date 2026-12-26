import { WEEKDAY_LONG, WEEKDAY_SHORT } from './catalog';
import { reminderTimes } from './schedule';
import { TIME_UNIT, type Frequency, type Habit, type HabitKind, type HabitSource, type Reminder } from './types';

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

/** 95 -> "1 h 35 min", 120 -> "2 h", 40 -> "40 min", 0 -> "0 min". */
export function formatMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** A 'count' or 'limit' amount with its unit: "8 vasos", "1 h 35 min". */
export function formatAmount(habit: Pick<Habit, 'unit'>, value: number): string {
  if (habit.unit === TIME_UNIT) return formatMinutes(value);
  return `${value}${habit.unit ? ` ${habit.unit}` : ''}`;
}

/** "Como mucho 2 h" for limits. */
export const describeLimit = (habit: Pick<Habit, 'unit' | 'target'>) => `Como mucho ${formatAmount(habit, habit.target)}`;

/** "3/8 vasos", "Hecho" / "Pendiente", or for limits "1 h 35 min de 2 h" / "Sin apuntar". `value` undefined = nothing logged. */
export function describeProgress(habit: Pick<Habit, 'kind' | 'target' | 'unit'>, value: number | undefined): string {
  if (habit.kind === 'check') return (value ?? 0) >= habit.target ? 'Hecho' : 'Pendiente';
  if (habit.kind === 'limit') return value === undefined ? 'Sin apuntar' : `${formatAmount(habit, value)} de ${formatAmount(habit, habit.target)}`;
  return `${value ?? 0}/${habit.target}${habit.unit ? ` ${habit.unit}` : ''}`;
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
    case 'steps':
      return `${new Intl.NumberFormat('es-ES').format(source.min)} pasos o más`;
    case 'guitar':
      return 'Práctica de guitarra';
  }
}

export const daysLabel = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`;

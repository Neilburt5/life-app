import type { DayValues, Habit } from '../../src/modules/habits/domain/types';

let n = 0;
export function habit(over: Partial<Habit> = {}): Habit {
  n += 1;
  return {
    id: `h${n}`, name: 'Leer', icon: '📚', color: '#4a7fd6', kind: 'check', target: 1, unit: '', step: 1,
    frequency: { type: 'daily' }, time: null, reminders: [], source: null, startDate: '2026-01-01', archived: false,
    createdAt: `2026-01-01T00:00:${String(n % 60).padStart(2, '0')}Z`, updatedAt: '2026-01-01T00:00:00Z', ...over,
  };
}

/** values('2026-12-01', '2026-12-02') -> each day done with value 1; or pass [day, value] pairs. */
export function values(...entries: (string | [string, number])[]): DayValues {
  return new Map(entries.map((e) => (typeof e === 'string' ? [e, 1] : e)));
}

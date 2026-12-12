import type { LogType, SetKind, SetValues } from './types';
import { formatDuration, formatKg, formatKm } from './units';

/** How a set value is typed in. */
export type Unit = 'kg' | 'reps' | 'km' | 'time';

/** The columns of the set grid for a log type. */
export function setColumns(logType: LogType): { unit: Unit; field: keyof SetValues; label: string }[] {
  switch (logType) {
    case 'weightReps':
      return [{ unit: 'kg', field: 'weightG', label: 'kg' }, { unit: 'reps', field: 'reps', label: 'Reps' }];
    case 'reps':
      return [{ unit: 'reps', field: 'reps', label: 'Reps' }];
    case 'time':
      return [{ unit: 'time', field: 'seconds', label: 'Tiempo' }];
    case 'distanceTime':
      return [{ unit: 'km', field: 'meters', label: 'km' }, { unit: 'time', field: 'seconds', label: 'Tiempo' }];
  }
}

/** Numbers of the sets: normal sets count 1, 2, 3…; a drop set keeps the number of the set it follows. */
export function setNumbers(sets: { kind: SetKind }[]): number[] {
  let n = 0;
  return sets.map((s) => (s.kind === 'normal' ? ++n : Math.max(n, 1)));
}

/** One set in words: '60 × 8', '12 reps', '1:30', '5,2 km · 25:00'. */
export function describeSet(logType: LogType, s: SetValues): string {
  switch (logType) {
    case 'weightReps':
      return `${s.weightG === null ? '–' : formatKg(s.weightG)} × ${s.reps ?? '–'}`;
    case 'reps':
      return `${s.reps ?? '–'} reps`;
    case 'time':
      return s.seconds === null ? '–' : formatDuration(s.seconds);
    case 'distanceTime':
      return `${s.meters === null ? '–' : `${formatKm(s.meters)} km`} · ${s.seconds === null ? '–' : formatDuration(s.seconds)}`;
  }
}

/** Whether the values the log type needs are filled in. Weight may be 0 (body weight only). */
export function isSetComplete(logType: LogType, s: SetValues): boolean {
  return setColumns(logType).every((c) => {
    const v = s[c.field];
    return v !== null && (c.field === 'weightG' ? v >= 0 : v > 0);
  });
}

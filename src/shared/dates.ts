/** A local calendar day, 'YYYY-MM-DD'. */
export type IsoDay = string;

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Indexed by weekday − 1. */
export const WEEKDAY_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;
/** Plural, for "los lunes". */
export const WEEKDAY_LONG = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados', 'domingos'] as const;

export function weekdayOf(day: IsoDay): Weekday {
  const js = parseIsoDay(day).getDay();
  return (js === 0 ? 7 : js) as Weekday;
}

/** Monday of the week that contains `day`. */
export function weekStart(day: IsoDay): IsoDay {
  return addDays(day, 1 - weekdayOf(day));
}

/** Today as a local calendar day. */
export function todayIso(now: Date = new Date()): IsoDay {
  return toIsoDay(now);
}

export function toIsoDay(date: Date): IsoDay {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDay(day: IsoDay): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function isIsoDay(value: unknown): value is IsoDay {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return toIsoDay(parseIsoDay(value)) === value;
}

/** 'YYYY-MM' of a day. */
export function monthKey(day: IsoDay): string {
  return day.slice(0, 7);
}

export function shiftMonth(key: string, delta: number): string {
  const [y, m] = key.split('-').map(Number);
  const date = new Date(y, m - 1 + delta, 1);
  return toIsoDay(date).slice(0, 7);
}

/** Adds months keeping the day, clamped to the end of the month (31 Jan + 1 = 28/29 Feb). */
export function addMonths(day: IsoDay, months: number, anchorDay?: number): IsoDay {
  const [y, m, d] = day.split('-').map(Number);
  const wanted = anchorDay ?? d;
  const first = new Date(y, m - 1 + months, 1);
  const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return toIsoDay(new Date(first.getFullYear(), first.getMonth(), Math.min(wanted, lastDay)));
}

export function addDays(day: IsoDay, days: number): IsoDay {
  const date = parseIsoDay(day);
  date.setDate(date.getDate() + days);
  return toIsoDay(date);
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: IsoDay, to: IsoDay): number {
  const ms = parseIsoDay(to).getTime() - parseIsoDay(from).getTime();
  return Math.round(ms / 86_400_000);
}

const monthNames = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' });
const dayLong = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
const dayShort = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });

/** '2026-12' -> 'Diciembre de 2026' */
export function formatMonth(key: string): string {
  const [y, m] = key.split('-').map(Number);
  const text = monthNames.format(new Date(y, m - 1, 1));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** 'miércoles, 9 de diciembre' */
export function formatDayLong(day: IsoDay): string {
  return dayLong.format(parseIsoDay(day));
}

/** '9 dic' */
export function formatDayShort(day: IsoDay): string {
  return dayShort.format(parseIsoDay(day)).replace('.', '');
}

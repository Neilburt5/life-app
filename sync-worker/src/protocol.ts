/**
 * The Hoy summary the app publishes for the iPhone widget (phase 14), shared by the app and the
 * sync Worker. Keys in English, texts in Spanish. Only these totals ever leave the phone.
 */

export const MAX_SUMMARY_BYTES = 8 * 1024;
/** Read id: random, URL-safe, at least 32 characters (the app makes 43 from 32 bytes). */
export const ID_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;

export interface SummaryHabit {
  name: string;
  done: boolean;
  /** 'HH:MM' or null ("any time"). */
  time: string | null;
}

export interface TodaySummary {
  /** ISO 8601 UTC time of the upload. */
  at: string;
  /** The user's local day, 'YYYY-MM-DD'. */
  date: string;
  habits: SummaryHabit[];
  habitsDone: number;
  habitsTotal: number;
  /** What training today brings; null when no routine is scheduled on any day. */
  workout: { title: string; isRestDay: boolean } | null;
  meals: { kcal: number; kcalGoal: number | null; protein: number; proteinGoal: number | null; count: number };
  /** Cards left today; null without cards. */
  chinese: { dueCards: number; newCards: number | null } | null;
  /** This month, in euros (2 decimals). */
  finance: { month: string; spent: number; income: number | null; budget: number | null; currency: 'EUR' } | null;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 1_000_000;
const isAmount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1e10;
const orNull = <T>(v: unknown, ok: (x: unknown) => x is T): boolean => v === null || ok(v);
const isClock = (v: unknown): boolean => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

/** Shape check only; the Worker stores what passes as it came. */
export function isTodaySummary(v: unknown): v is TodaySummary {
  if (!isObj(v)) return false;
  if (!isStr(v.at, 40) || Number.isNaN(Date.parse(v.at)) || !isStr(v.date, 10) || !/^\d{4}-\d{2}-\d{2}$/.test(v.date)) return false;
  if (!Array.isArray(v.habits) || v.habits.length > 100) return false;
  if (!v.habits.every((h) => isObj(h) && isStr(h.name, 120) && typeof h.done === 'boolean' && (h.time === null || isClock(h.time)))) return false;
  if (!isCount(v.habitsDone) || !isCount(v.habitsTotal) || v.habitsDone > v.habitsTotal) return false;
  const w = v.workout;
  if (w !== null && !(isObj(w) && isStr(w.title, 200) && typeof w.isRestDay === 'boolean')) return false;
  const m = v.meals;
  if (!isObj(m) || !isCount(m.kcal) || !orNull(m.kcalGoal, isCount) || !isCount(m.protein) || !orNull(m.proteinGoal, isCount) || !isCount(m.count)) return false;
  const c = v.chinese;
  if (c !== null && !(isObj(c) && isCount(c.dueCards) && orNull(c.newCards, isCount))) return false;
  const f = v.finance;
  if (f !== null && !(isObj(f) && isStr(f.month, 7) && /^\d{4}-\d{2}$/.test(f.month) && isAmount(f.spent)
    && orNull(f.income, isAmount) && orNull(f.budget, isAmount) && f.currency === 'EUR')) return false;
  return true;
}

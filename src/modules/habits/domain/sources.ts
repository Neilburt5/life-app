import type { IsoDay } from '../../../shared/dates';
import type { DayValues, Habit, HabitSource } from './types';

/**
 * What the other modules did, day by day: everything a habit source needs. Pure data, built by
 * the hook (live) or by the Excel export (from the backup tables).
 */
export interface SourceFacts {
  /** day -> routine of each finished workout (null for a free workout). */
  workouts: Map<IsoDay, (string | null)[]>;
  /** Days with at least one Chinese review. */
  chineseDays: Set<IsoDay>;
  /** Chinese cards left today; null when unknown or without cards. */
  chineseLeftToday: number | null;
  /** Days with at least one finance entry. */
  financeDays: Set<IsoDay>;
  /** day -> meals logged with kcal. */
  mealsWithKcal: Map<IsoDay, number>;
  /** day -> steps imported from Salud. */
  steps: Map<IsoDay, number>;
  /** Days with a guitar round. */
  guitarDays: Set<IsoDay>;
}

export const NO_FACTS: SourceFacts = {
  workouts: new Map(),
  chineseDays: new Set(),
  chineseLeftToday: null,
  financeDays: new Set(),
  mealsWithKcal: new Map(),
  steps: new Map(),
  guitarDays: new Set(),
};

export interface FactRows {
  workouts?: { status: string; day: IsoDay; routineId: string | null }[];
  reviewDays?: IsoDay[];
  chineseLeftToday?: number | null;
  transactionDays?: IsoDay[];
  meals?: { day: IsoDay; kcal: number | null }[];
  healthDays?: { day: IsoDay; steps: number | null }[];
  guitarDays?: IsoDay[];
}

export function buildSourceFacts(rows: FactRows): SourceFacts {
  const workouts = new Map<IsoDay, (string | null)[]>();
  for (const w of rows.workouts ?? []) {
    if (w.status !== 'done') continue;
    const list = workouts.get(w.day);
    if (list) list.push(w.routineId);
    else workouts.set(w.day, [w.routineId]);
  }
  const mealsWithKcal = new Map<IsoDay, number>();
  for (const m of rows.meals ?? []) {
    if (m.kcal !== null) mealsWithKcal.set(m.day, (mealsWithKcal.get(m.day) ?? 0) + 1);
  }
  return {
    workouts,
    chineseDays: new Set(rows.reviewDays ?? []),
    chineseLeftToday: rows.chineseLeftToday ?? null,
    financeDays: new Set(rows.transactionDays ?? []),
    mealsWithKcal,
    steps: new Map((rows.healthDays ?? []).flatMap((h) => (h.steps === null ? [] : [[h.day, h.steps] as const]))),
    guitarDays: new Set(rows.guitarDays ?? []),
  };
}

/**
 * Whether the source counts `day` as done.
 * Chinese: the app cannot know how many cards were left on a past day, so a past day needs one
 * review; today also needs no cards left.
 */
export function sourceDone(source: HabitSource, facts: SourceFacts, day: IsoDay, today: IsoDay): boolean {
  switch (source.type) {
    case 'training': {
      const list = facts.workouts.get(day) ?? [];
      return source.routineId === null ? list.length > 0 : list.includes(source.routineId);
    }
    case 'chinese':
      return facts.chineseDays.has(day) && (day !== today || facts.chineseLeftToday === 0);
    case 'finance':
      return facts.financeDays.has(day);
    case 'meals':
      return (facts.mealsWithKcal.get(day) ?? 0) >= source.count;
    case 'steps':
      return (facts.steps.get(day) ?? 0) >= source.min;
    case 'guitar':
      return facts.guitarDays.has(day);
  }
}

/** Days a source could mark, so effectiveValues does not walk the whole calendar. */
function candidateDays(source: HabitSource, facts: SourceFacts): Iterable<IsoDay> {
  switch (source.type) {
    case 'training':
      return facts.workouts.keys();
    case 'chinese':
      return facts.chineseDays;
    case 'finance':
      return facts.financeDays;
    case 'meals':
      return facts.mealsWithKcal.keys();
    case 'steps':
      return facts.steps.keys();
    case 'guitar':
      return facts.guitarDays;
  }
}

/**
 * The values the rest of the app works with: the logged ones, plus `target` on every day the
 * source counts as done and that has no log row. A row always wins, even with 0 (manual untick).
 * Days before the start or after today are never marked.
 */
export function effectiveValues(habit: Pick<Habit, 'source' | 'target' | 'startDate'>, logged: DayValues, facts: SourceFacts, today: IsoDay): DayValues {
  const source = habit.source;
  if (!source) return logged;
  let out: DayValues | null = null;
  for (const day of candidateDays(source, facts)) {
    if (day < habit.startDate || day > today || logged.has(day) || !sourceDone(source, facts, day, today)) continue;
    out ??= new Map(logged);
    out.set(day, habit.target);
  }
  return out ?? logged;
}

/** Whether the day's value comes from the source (shown as "Automático"). */
export function isAutoDay(habit: Pick<Habit, 'source' | 'startDate'>, logged: DayValues, facts: SourceFacts, day: IsoDay, today: IsoDay): boolean {
  return !!habit.source && day >= habit.startDate && day <= today && !logged.has(day) && sourceDone(habit.source, facts, day, today);
}

import type { IsoDay, Weekday } from '../../../shared/dates';

export type { Weekday };

/**
 * 'check': done / not done. 'count': add up to a target (e.g. 8 glasses of water).
 * 'limit': at most `target` (e.g. phone ≤ 120 min); a logged value ≤ target is done, above it is failed.
 */
export type HabitKind = 'check' | 'count' | 'limit';

/** Unit of 'limit' habits measured in time: values are minutes, shown as hours and minutes. */
export const TIME_UNIT = 'min';

/**
 * What ticks a 'check' habit automatically (phase 9). The day counts as done when the source says so,
 * unless the day has a log row (a manual tap always wins).
 */
export type HabitSource =
  | { type: 'training'; routineId: string | null }
  | { type: 'chinese' }
  | { type: 'finance' }
  | { type: 'meals'; count: number }
  /** Steps imported from Salud (phase 11) on that day ≥ min. */
  | { type: 'steps'; min: number }
  /** A guitar round of chord changes that day (phase 20). */
  | { type: 'guitar' };

export type Frequency =
  | { type: 'daily' }
  | { type: 'weekdays'; days: Weekday[] }
  | { type: 'perWeek'; times: number };

/** 'HH:MM', 24 h, local time. */
export type ClockTime = string;

/**
 * Stored from phase 2, sent as push notifications from phase 5.
 * 'at': once a day at a time. 'every': every N hours between two times (both included).
 */
export type Reminder =
  | { id: string; type: 'at'; time: ClockTime }
  | { id: string; type: 'every'; hours: number; from: ClockTime; to: ClockTime };

export interface Habit {
  id: string;
  name: string;
  /** An emoji. */
  icon: string;
  /** Hex colour from HABIT_COLORS. */
  color: string;
  kind: HabitKind;
  /** 1 for 'check'; the goal for 'count'; the maximum for 'limit' (minutes when unit is TIME_UNIT). */
  target: number;
  /** 'count' and 'limit', e.g. "vasos"; TIME_UNIT for time limits. */
  unit: string;
  /** How much one tap adds ('count'). 1 for 'check'. */
  step: number;
  frequency: Frequency;
  /** When the habit is usually done; orders the lists. null: use the first reminder, else "any time". */
  time: ClockTime | null;
  reminders: Reminder[];
  /** 'check' habits only; null = ticked by hand. Added in v9. */
  source: HabitSource | null;
  /** Days before this do not count for streaks or percentages. */
  startDate: IsoDay;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

/** What was done on one day. One row per habit and day; no row means 0. */
export interface HabitLog {
  /** `${habitId}|${day}` */
  id: string;
  habitId: string;
  day: IsoDay;
  value: number;
  updatedAt: string;
}

export const logId = (habitId: string, day: IsoDay) => `${habitId}|${day}`;

/** day -> value, for one habit. */
export type DayValues = Map<IsoDay, number>;

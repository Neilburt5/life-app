import type { IsoDay } from '../../../shared/dates';

/** 'check': done / not done. 'count': add up to a target (e.g. 8 glasses of water). */
export type HabitKind = 'check' | 'count';

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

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
  /** 1 for 'check'. */
  target: number;
  /** 'count' only, e.g. "vasos". */
  unit: string;
  /** How much one tap adds ('count'). 1 for 'check'. */
  step: number;
  frequency: Frequency;
  /** When the habit is usually done; orders the lists. null: use the first reminder, else "any time". */
  time: ClockTime | null;
  reminders: Reminder[];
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

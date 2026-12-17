import type { IsoDay } from '../../../shared/dates';
import { streak } from './stats';
import type { ReviewLog } from './types';

export interface ChineseWeek {
  reviews: number;
  /** Days with at least one review. */
  days: number;
  /** Streak at the end of the week (as on its last day). */
  streak: number;
}

export function chineseWeek(logs: Pick<ReviewLog, 'day'>[], from: IsoDay, to: IsoDay): ChineseWeek {
  const week = logs.filter((l) => l.day >= from && l.day <= to);
  return {
    reviews: week.length,
    days: new Set(week.map((l) => l.day)).size,
    streak: streak(logs.filter((l) => l.day <= to), to),
  };
}

import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db } from '../../../data/db';
import { groupLogs } from '../domain/schedule';
import type { DayValues, Habit } from '../domain/types';

export interface HabitsData {
  habits: Habit[];
  /** habitId -> (day -> value) */
  values: Map<string, DayValues>;
  valuesOf: (habitId: string) => DayValues;
}

const EMPTY: DayValues = new Map();

/** All habits and their logs, live. A few years of daily logs is a few thousand rows. */
export function useHabitsData(): HabitsData | undefined {
  const raw = useLiveQuery(async () => {
    const [habits, logs] = await Promise.all([db.habits.toArray(), db.habitLogs.toArray()]);
    return { habits, logs };
  }, []);
  return useMemo(() => {
    if (!raw) return undefined;
    const values = groupLogs(raw.logs);
    return { habits: raw.habits, values, valuesOf: (id: string) => values.get(id) ?? EMPTY };
  }, [raw]);
}

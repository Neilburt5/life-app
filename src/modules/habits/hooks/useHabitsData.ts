import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db } from '../../../data/db';
import { todayIso, type IsoDay } from '../../../shared/dates';
import { loadSourceFacts } from '../data/sourceFacts';
import { groupLogs } from '../domain/schedule';
import { effectiveValues, isAutoDay, sourceDone, type SourceFacts } from '../domain/sources';
import type { DayValues, Habit } from '../domain/types';

export interface HabitsData {
  habits: Habit[];
  /** habitId -> (day -> value), with the days the habit's source marks (see effectiveValues). */
  values: Map<string, DayValues>;
  valuesOf: (habitId: string) => DayValues;
  /** Only what was logged by hand. */
  loggedOf: (habitId: string) => DayValues;
  facts: SourceFacts;
  /** The day's value comes from the source ("Automático"). */
  isAuto: (habit: Habit, day: IsoDay) => boolean;
  /** The source counts the day as done, logged or not (for toggle). */
  sourceSaysDone: (habit: Habit, day: IsoDay) => boolean;
}

const EMPTY: DayValues = new Map();

/** All habits and their logs, live, plus what other modules did for linked habits. */
export function useHabitsData(): HabitsData | undefined {
  const today = todayIso();
  const raw = useLiveQuery(async () => {
    const [habits, logs] = await Promise.all([db.habits.toArray(), db.habitLogs.toArray()]);
    const facts = await loadSourceFacts(db, habits, today);
    return { habits, logs, facts };
  }, [today]);
  return useMemo(() => {
    if (!raw) return undefined;
    const { habits, facts } = raw;
    const logged = groupLogs(raw.logs);
    const loggedOf = (id: string) => logged.get(id) ?? EMPTY;
    const values = new Map(habits.map((h) => [h.id, effectiveValues(h, loggedOf(h.id), facts, today)]));
    return {
      habits,
      values,
      valuesOf: (id: string) => values.get(id) ?? EMPTY,
      loggedOf,
      facts,
      isAuto: (h: Habit, day: IsoDay) => isAutoDay(h, loggedOf(h.id), facts, day, today),
      sourceSaysDone: (h: Habit, day: IsoDay) => !!h.source && sourceDone(h.source, facts, day, today),
    };
  }, [raw, today]);
}

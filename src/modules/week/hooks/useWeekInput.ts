import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db } from '../../../data/db';
import { todayIso, type IsoDay } from '../../../shared/dates';
import { useHabitsData } from '../../habits/hooks/useHabitsData';
import { completeDayKcal } from '../../nutrition/domain/maintenance';
import { kcalByDay } from '../../nutrition/domain/totals';
import { useTrainingData } from '../../training/hooks/useTrainingData';
import type { WeekInput } from '../domain/week';

export interface WeekData {
  input: WeekInput;
  /** Exercise name, for the records line. */
  exerciseName: (id: string) => string;
}

/** Everything Tu semana needs, live; habits and training come from their own hooks. */
export function useWeekInput(): WeekData | undefined {
  const today = todayIso();
  const habits = useHabitsData();
  const training = useTrainingData();
  const rest = useLiveQuery(async () => {
    const [meals, nutritionDays, bodyWeights, healthDays, transactions, reviewDays, guitarSessions] = await Promise.all([
      db.meals.toArray(), db.nutritionDays.toArray(), db.bodyWeights.toArray(), db.healthDays.toArray(),
      db.financeTransactions.toArray(), db.zhReviews.orderBy('day').keys() as Promise<IsoDay[]>,
      db.guitarSessions.toArray(),
    ]);
    return { meals, nutritionDays, bodyWeights, healthDays, transactions, reviewDays, guitarSessions };
  }, []);
  return useMemo(() => {
    if (!habits || !training || !rest) return undefined;
    const complete = completeDayKcal(rest.nutritionDays.filter((d) => d.complete).map((d) => d.day), kcalByDay(rest.meals));
    return {
      input: {
        today,
        habits: habits.habits,
        habitValues: habits.values,
        workouts: training.workouts,
        routines: training.routines,
        muscleOf: (id) => training.exercise(id).muscle,
        logTypeOf: (id) => training.exercise(id).logType,
        meals: rest.meals,
        weighIns: rest.bodyWeights.map((w) => ({ day: w.day, grams: w.grams })),
        completeKcal: complete,
        healthDays: rest.healthDays,
        transactions: rest.transactions,
        reviewLogs: rest.reviewDays.map((day) => ({ day })),
        guitarSessions: rest.guitarSessions,
      },
      exerciseName: (id) => training.exercise(id).name,
    };
  }, [habits, training, rest, today]);
}

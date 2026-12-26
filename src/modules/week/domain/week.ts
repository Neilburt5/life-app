/**
 * Tu semana (phase 12): each module's block for one week (Monday–Sunday) and the same stretch of
 * the week before. Pure: every row in, numbers out. A block is null when its module has no data
 * in that stretch, so the screen hides it.
 */
import { addDays, daysBetween, type IsoDay, weekStart } from '../../../shared/dates';
import { chineseWeek, type ChineseWeek } from '../../chinese/domain/week';
import type { ReviewLog } from '../../chinese/domain/types';
import { guitarWeek, type GuitarSession, type GuitarWeek } from '../../guitar/domain/practice';
import type { Transaction } from '../../finance/domain/types';
import { periodTotals, type PeriodTotals } from '../../finance/domain/week';
import type { DayValues, Habit } from '../../habits/domain/types';
import { habitsWeek, type HabitsWeek } from '../../habits/domain/week';
import { healthWeek } from '../../health/domain/summary';
import type { HealthDay } from '../../health/domain/types';
import type { WeighIn } from '../../nutrition/domain/maintenance';
import { nutritionWeek, type NutritionWeek } from '../../nutrition/domain/week';
import { recordsByWorkout, type PersonalRecord } from '../../training/domain/metrics';
import type { LogType, Meal, Muscle, Routine, Workout } from '../../training/domain/types';
import { trainingWeek, type TrainingWeek } from '../../training/domain/week';

export interface WeekInput {
  today: IsoDay;
  habits: Habit[];
  /** habitId -> day -> value, with the days the habit's source marks. */
  habitValues: Map<string, DayValues>;
  workouts: Workout[];
  routines: Routine[];
  muscleOf: (exerciseId: string) => Muscle;
  logTypeOf: (exerciseId: string) => LogType;
  meals: Pick<Meal, 'day' | 'kcal' | 'proteinG'>[];
  weighIns: WeighIn[];
  /** kcal of each day marked "Día completo" (for the maintenance estimate). */
  completeKcal: Map<IsoDay, number>;
  healthDays: HealthDay[];
  transactions: Transaction[];
  reviewLogs: Pick<ReviewLog, 'day'>[];
  guitarSessions: Pick<GuitarSession, 'day' | 'seconds'>[];
}

type Avg = { value: number; days: number } | null;

export interface WeekBlocks {
  from: IsoDay;
  to: IsoDay;
  habits: HabitsWeek | null;
  training: TrainingWeek | null;
  nutrition: NutritionWeek | null;
  health: { steps: Avg; sleepMin: Avg } | null;
  finance: PeriodTotals | null;
  chinese: ChineseWeek | null;
  guitar: GuitarWeek | null;
}

export interface WeekSummary {
  /** Monday of the week. */
  monday: IsoDay;
  sunday: IsoDay;
  /** The week holds today: its stretch ends today and is compared with the same stretch before. */
  isCurrent: boolean;
  now: WeekBlocks;
  before: WeekBlocks;
}

const EMPTY_VALUES: DayValues = new Map();

function blocks(input: WeekInput, records: Map<string, PersonalRecord[]>, from: IsoDay, to: IsoDay): WeekBlocks {
  const habits = habitsWeek(input.habits, (id) => input.habitValues.get(id) ?? EMPTY_VALUES, from, to, input.today);
  const training = trainingWeek(input.workouts, input.routines, input.muscleOf, records, from, to);
  const nutrition = nutritionWeek(input.meals, input.weighIns, input.completeKcal, from, to);
  const weighedIn = input.weighIns.some((w) => w.day >= from && w.day <= to);
  const health = healthWeek(input.healthDays, from, to);
  const finance = periodTotals(input.transactions, from, to);
  const chinese = chineseWeek(input.reviewLogs, from, to);
  const guitar = guitarWeek(input.guitarSessions, from, to);
  return {
    from,
    to,
    habits: habits.rate === null ? null : habits,
    training: training.done === 0 && !training.planned ? null : training,
    nutrition: nutrition.avgKcal === null && nutrition.avgProteinG === null && !weighedIn ? null : nutrition,
    health: health.steps === null && health.sleepMin === null ? null : health,
    finance: finance.count === 0 ? null : finance,
    chinese: chinese.reviews === 0 ? null : chinese,
    guitar: guitar.rounds === 0 ? null : guitar,
  };
}

/**
 * The week that contains `day`. A past week runs Monday–Sunday against the whole week before;
 * the current week runs Monday–today against the same days of the week before (fair totals).
 */
export function weekSummary(input: WeekInput, day: IsoDay): WeekSummary {
  const monday = weekStart(day);
  const sunday = addDays(monday, 6);
  const isCurrent = monday <= input.today && input.today <= sunday;
  const to = isCurrent ? input.today : sunday;
  const span = daysBetween(monday, to);
  const records = recordsByWorkout(input.workouts, input.logTypeOf);
  return {
    monday,
    sunday,
    isCurrent,
    now: blocks(input, records, monday, to),
    before: blocks(input, records, addDays(monday, -7), addDays(monday, span - 7)),
  };
}

export type Trend = 'up' | 'down' | 'same';

/** Direction of a number against the week before; null when either side is missing. */
export function trendOf(now: number | null | undefined, before: number | null | undefined): Trend | null {
  if (now === null || now === undefined || before === null || before === undefined) return null;
  return now > before ? 'up' : now < before ? 'down' : 'same';
}

import { Link } from 'react-router-dom';
import type { IsoDay } from '../../../shared/dates';
import { daysLabel, describeFrequency, describeLimit, describeProgress } from '../domain/describe';
import { doneInWeek, expectedTime, isDone } from '../domain/schedule';
import { streaks } from '../domain/stats';
import type { DayValues, Habit } from '../domain/types';
import { HabitControl } from './HabitControl';
import { HabitIcon } from './HabitIcon';
import { joinParts } from '../../../shared/text';

/**
 * A habit on a day's list: icon, name, time and progress, and its one-tap control.
 * `auto`: the day's value comes from the habit's source; `sourceDone`: the source counts the day as done.
 */
export function HabitRow({ habit, values, day, today, showControl = true, auto = false, sourceDone = false }: {
  habit: Habit; values: DayValues; day: IsoDay; today: IsoDay; showControl?: boolean; auto?: boolean; sourceDone?: boolean;
}) {
  const value = values.get(day);
  const time = expectedTime(habit);
  const parts: string[] = [time ?? 'Cuando quieras'];
  if (!showControl) parts.push(describeFrequency(habit.frequency));
  else {
    if (habit.kind === 'count') parts.push(describeProgress(habit, value));
    if (habit.kind === 'limit') parts.push(describeLimit(habit));
    if (auto) parts.push('Automático');
    if (habit.frequency.type === 'perWeek') parts.push(`${doneInWeek(habit, values, day)}/${habit.frequency.times} esta semana`);
  }
  const streak = streaks(habit, values, today).current;
  if (streak > 0) parts.push(`racha ${daysLabel(streak)}`);

  return (
    <li className={`habit-row ${showControl && isDone(habit, value) ? 'is-done' : ''}`}>
      <Link to={`/habitos/${habit.id}`} className="habit-main">
        <HabitIcon icon={habit.icon} color={habit.color} />
        <span className="tx-text">
          <span className="tx-title">{habit.name}</span>
          <span className="tx-sub">{joinParts(...parts)}</span>
        </span>
      </Link>
      {showControl && <HabitControl habit={habit} day={day} value={value} sourceDone={sourceDone} />}
    </li>
  );
}

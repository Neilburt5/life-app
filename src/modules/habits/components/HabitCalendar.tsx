import type { CSSProperties } from 'react';
import { addDays, formatMonth, monthKey, shiftMonth, type IsoDay } from '../../../shared/dates';
import { WEEKDAY_SHORT } from '../domain/catalog';
import { weekdayOf } from '../domain/schedule';
import { dayStatus, type DayStatus } from '../domain/stats';
import type { DayValues, Habit } from '../domain/types';

const STATUS_LABEL: Record<DayStatus, string> = {
  future: 'futuro', before: 'antes de empezar', done: 'hecho', extra: 'hecho (extra)', partial: 'a medias',
  missed: 'no hecho', pending: 'pendiente', off: 'no tocaba', over: 'pasado del límite', unlogged: 'sin apuntar',
};

/** The last `months` months, newest first. Tapping a day selects it. */
export function HabitCalendar({ habit, values, today, selected, onSelect, months = 4 }: {
  habit: Habit; values: DayValues; today: IsoDay; selected: IsoDay; onSelect: (day: IsoDay) => void; months?: number;
}) {
  const keys = Array.from({ length: months }, (_, i) => shiftMonth(monthKey(today), -i));
  return (
    <div className="calendars" style={{ '--habit': habit.color } as CSSProperties}>
      {keys.map((key) => {
        const first = `${key}-01`;
        const blanks = weekdayOf(first) - 1;
        const cells: IsoDay[] = [];
        for (let d = first; monthKey(d) === key; d = addDays(d, 1)) cells.push(d);
        return (
          <section key={key} className="cal-month" aria-label={formatMonth(key)}>
            <h3 className="cal-title">{formatMonth(key)}</h3>
            <div className="cal-grid">
              {WEEKDAY_SHORT.map((w) => <span key={w} className="cal-head" aria-hidden="true">{w}</span>)}
              {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
              {cells.map((d) => {
                const status = dayStatus(habit, values, d, today);
                const disabled = status === 'future' || status === 'before';
                return (
                  <button
                    key={d}
                    type="button"
                    className={`cal-day s-${status} ${d === selected ? 'selected' : ''} ${d === today ? 'today' : ''}`}
                    disabled={disabled}
                    aria-pressed={d === selected}
                    aria-label={`${Number(d.slice(8))}: ${STATUS_LABEL[status]}`}
                    onClick={() => onSelect(d)}
                  >
                    {Number(d.slice(8))}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

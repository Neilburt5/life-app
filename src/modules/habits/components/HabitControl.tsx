import { useState, type CSSProperties } from 'react';
import type { IsoDay } from '../../../shared/dates';
import { habitsRepo } from '../data/repository';
import { isDone } from '../domain/schedule';
import type { Habit } from '../domain/types';

/**
 * One-tap control for a day: a check for yes/no habits, "−" and "+step" for quantities.
 * Tapping a done check again undoes it; "−" undoes the last tap.
 */
export function HabitControl({ habit, day, value }: { habit: Habit; day: IsoDay; value: number | undefined }) {
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      navigator.vibrate?.(10);
    } finally {
      setBusy(false);
    }
  };
  const done = isDone(habit, value);
  const style = { '--habit': habit.color } as CSSProperties;

  if (habit.kind === 'check') {
    return (
      <button
        type="button"
        className={`habit-check ${done ? 'done' : ''}`}
        style={style}
        aria-pressed={done}
        aria-label={done ? `Desmarcar ${habit.name}` : `Marcar ${habit.name}`}
        onClick={() => run(() => habitsRepo.toggle(habit, day))}
      >
        {done ? '✓' : ''}
      </button>
    );
  }

  return (
    <span className="habit-count" style={style}>
      {(value ?? 0) > 0 && (
        <button type="button" className="habit-minus" aria-label={`Quitar ${habit.step} de ${habit.name}`} onClick={() => run(() => habitsRepo.addToDay(habit.id, day, -habit.step))}>
          −
        </button>
      )}
      <button
        type="button"
        className={`habit-plus ${done ? 'done' : ''}`}
        aria-label={`Sumar ${habit.step} a ${habit.name}`}
        onClick={() => run(() => habitsRepo.addToDay(habit.id, day, habit.step))}
      >
        +{habit.step}
      </button>
    </span>
  );
}

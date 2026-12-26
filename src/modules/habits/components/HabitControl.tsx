import { useState, type CSSProperties } from 'react';
import type { IsoDay } from '../../../shared/dates';
import { CheckMark } from '../../../shared/icons';
import { habitsRepo } from '../data/repository';
import { formatAmount } from '../domain/describe';
import { isDone, isOver } from '../domain/schedule';
import { TIME_UNIT, type Habit } from '../domain/types';

function useRun() {
  const [busy, setBusy] = useState(false);
  return async (action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      navigator.vibrate?.(10);
    } finally {
      setBusy(false);
    }
  };
}

/**
 * One-tap control for a day: a check for yes/no habits, "−" and "+step" for quantities, and for
 * limits a button with the day's amount that opens a small editor below the row.
 * Tapping a done check again undoes it; "−" undoes the last tap.
 * `sourceDone`: the habit's source counts the day as done (an untick then sticks).
 */
export function HabitControl({ habit, day, value, sourceDone = false }: { habit: Habit; day: IsoDay; value: number | undefined; sourceDone?: boolean }) {
  const run = useRun();
  const done = isDone(habit, value);
  const style = { '--habit': habit.color } as CSSProperties;

  if (habit.kind === 'limit') return <LimitControl key={`${habit.id}|${day}`} habit={habit} day={day} value={value} />;

  if (habit.kind === 'check') {
    return (
      <button
        type="button"
        className={`habit-check ${done ? 'done' : ''}`}
        style={style}
        aria-pressed={done}
        aria-label={done ? `Desmarcar ${habit.name}` : `Marcar ${habit.name}`}
        onClick={() => run(() => habitsRepo.toggle(habit, day, sourceDone))}
      >
        <CheckMark />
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
        <span className="habit-plus-label">+{habit.step}</span>
        <CheckMark />
      </button>
    </span>
  );
}

const digits = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : text.trim() === '' ? 0 : NaN);

/** The day's amount of a limit habit; time limits are typed in hours and minutes. */
function LimitControl({ habit, day, value }: { habit: Habit; day: IsoDay; value: number | undefined }) {
  const run = useRun();
  const time = habit.unit === TIME_UNIT;
  const [open, setOpen] = useState(false);
  const [hours, setHours] = useState(value === undefined ? '' : String(Math.floor(value / 60)));
  const [mins, setMins] = useState(value === undefined ? '' : String(value % 60));
  const [amount, setAmount] = useState(value === undefined ? '' : String(value));
  const [error, setError] = useState('');
  const over = isOver(habit, value);
  const done = isDone(habit, value);

  const save = () => {
    const h = digits(hours);
    const m = digits(mins);
    const total = time ? (m >= 60 ? NaN : h * 60 + m) : digits(amount);
    if (!Number.isInteger(total) || total > 100_000 || (!time && amount.trim() === '') || (time && hours.trim() === '' && mins.trim() === '')) {
      setError(time ? 'Escribe horas y minutos (los minutos, de 0 a 59).' : 'Escribe un número entero.');
      return;
    }
    setError('');
    void run(async () => {
      await habitsRepo.setLimitValue(habit.id, day, total);
      setOpen(false);
    });
  };

  return (
    <>
      <button
        type="button"
        className={`habit-limit ${done ? 'done' : ''} ${over ? 'over' : ''}`}
        style={{ '--habit': habit.color } as CSSProperties}
        aria-expanded={open}
        aria-label={value === undefined ? `Apuntar ${habit.name}` : `${habit.name}: ${formatAmount(habit, value)}. Cambiar`}
        onClick={() => setOpen((o) => !o)}
      >
        {value === undefined ? 'Apuntar' : `${over ? '✕ ' : ''}${formatAmount(habit, value)}`}
      </button>
      {open && (
        <div className="limit-editor">
          {time ? (
            <>
              <label className="inline-field">
                <input type="text" inputMode="numeric" value={hours} onChange={(e) => setHours(e.target.value)} aria-label="Horas" autoFocus />
                h
              </label>
              <label className="inline-field">
                <input type="text" inputMode="numeric" value={mins} onChange={(e) => setMins(e.target.value)} aria-label="Minutos" />
                min
              </label>
            </>
          ) : (
            <label className="inline-field">
              <input type="text" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Cantidad" autoFocus />
              {habit.unit}
            </label>
          )}
          <button type="button" className="btn-small" onClick={save}>Guardar</button>
          {value !== undefined && (
            <button type="button" className="link-quiet" onClick={() => run(async () => { await habitsRepo.setLimitValue(habit.id, day, null); setHours(''); setMins(''); setAmount(''); setOpen(false); })}>
              Sin apuntar
            </button>
          )}
          {error && <p className="limit-error" role="alert">{error}</p>}
        </div>
      )}
    </>
  );
}

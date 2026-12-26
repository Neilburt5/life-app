import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { addDays, formatDayLong, formatMonth, shiftMonth, type IsoDay } from './dates';
import { undoable } from '../data/undo';
import { slideNavigate, slideTransition } from './motion';
import { useSlidingIndicator } from './useSlidingIndicator';
import { useWide } from './layout';

/** `back="pocket"`: a section reached from Más on the iPhone, top level in the iPad side bar (T89). */
export function PageHeader({ title, back, action }: { title: string; back?: boolean | 'pocket'; action?: ReactNode }) {
  const navigate = useNavigate();
  const wide = useWide();
  return (
    <header className="page-header">
      {(back === true || (back === 'pocket' && !wide)) && (
        <button type="button" className="back" onClick={() => slideNavigate('back', () => navigate(-1))} aria-label="Volver">
          ‹
        </button>
      )}
      <h1>{title}</h1>
      {action && <div className="page-header-action">{action}</div>}
    </header>
  );
}

export function MonthSwitcher({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  return (
    <div className="month-switcher">
      <button type="button" onClick={() => slideTransition('back', () => onChange(shiftMonth(month, -1)))} aria-label="Mes anterior">‹</button>
      <span>{formatMonth(month)}</span>
      <button type="button" onClick={() => slideTransition('forward', () => onChange(shiftMonth(month, 1)))} aria-label="Mes siguiente">›</button>
    </div>
  );
}

/** ‹ day › ; never goes past `max` (usually today). */
export function DaySwitcher({ day, onChange, max }: { day: IsoDay; onChange: (d: IsoDay) => void; max?: IsoDay }) {
  const label = max && day === max ? 'Hoy' : formatDayLong(day);
  return (
    <div className="month-switcher day-switcher">
      <button type="button" onClick={() => slideTransition('back', () => onChange(addDays(day, -1)))} aria-label="Día anterior">‹</button>
      <span>{label}</span>
      <button type="button" disabled={!!max && day >= max} onClick={() => slideTransition('forward', () => onChange(addDays(day, 1)))} aria-label="Día siguiente">›</button>
    </div>
  );
}

export interface Choice<T extends string> {
  value: T;
  label: ReactNode;
}

export function Segmented<T extends string>({ value, choices, onChange, label }: { value: T; choices: Choice<T>[]; onChange: (v: T) => void; label: string }) {
  const { container, indicator } = useSlidingIndicator<HTMLDivElement>(`segmented:${label}`, 'fill');
  return (
    <div ref={container} className="segmented" role="group" aria-label={label}>
      <span ref={indicator} className="segmented-thumb" aria-hidden="true" />
      {choices.map((c) => (
        <button key={c.value} type="button" aria-pressed={c.value === value} onClick={() => onChange(c.value)}>
          {c.label}
        </button>
      ))}
    </div>
  );
}

export function Chips<T extends string>({ value, choices, onChange, label }: { value: T | null; choices: Choice<T>[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {choices.map((c) => (
        <button key={c.value} type="button" className="chip" aria-pressed={c.value === value} onClick={() => onChange(c.value)}>
          {c.label}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

/**
 * Two taps to delete: the first arms the button, the second confirms. With `undo` (what to say,
 * e.g. "Movimiento borrado"), the shell then offers "Deshacer" for a few seconds (T82).
 */
export function DeleteButton({ onConfirm, label = 'Borrar', confirmLabel = 'Toca otra vez para borrar', undo }: { onConfirm: () => void | Promise<void>; label?: string; confirmLabel?: string; undo?: string }) {
  const [armed, setArmed] = useState(false);
  const confirm = () => (undo ? void undoable(undo, onConfirm) : void onConfirm());
  return (
    <button
      type="button"
      className={`btn btn-danger ${armed ? 'armed' : ''}`}
      onClick={() => (armed ? confirm() : setArmed(true))}
      onBlur={() => setArmed(false)}
    >
      {armed ? confirmLabel : label}
    </button>
  );
}

export function Errors({ errors }: { errors: string[] }) {
  if (errors.length === 0) return null;
  return (
    <ul className="errors" role="alert">
      {errors.map((e) => (
        <li key={e}>{e}</li>
      ))}
    </ul>
  );
}

export function Empty({ text, to, cta }: { text: string; to?: string; cta?: string }) {
  return (
    <div className="empty">
      <p>{text}</p>
      {to && cta && (
        <Link className="btn btn-secondary" to={to}>
          {cta}
        </Link>
      )}
    </div>
  );
}

export function Loading() {
  return <p className="muted loading">Cargando…</p>;
}

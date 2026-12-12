import { useState } from 'react';
import { setColumns, type Unit } from '../domain/sets';
import type { LogType, SetKind, SetValues } from '../domain/types';
import { formatDuration, formatKg, formatKm, parseCount, parseDuration, parseKg, parseKm } from '../domain/units';

const FORMAT: Record<Unit, (v: number) => string> = { kg: formatKg, reps: String, km: formatKm, time: formatDuration };
const PARSE: Record<Unit, (t: string) => number | null> = { kg: parseKg, reps: parseCount, km: parseKm, time: parseDuration };

/**
 * A number field that keeps what is being typed ("22," while typing 22,5) and reports the parsed
 * integer value (g, reps, m, s), or null when empty or not valid yet.
 */
export function UnitInput({ unit, value, onChange, label, placeholder }: {
  unit: Unit;
  value: number | null;
  onChange: (v: number | null) => void;
  label: string;
  placeholder?: string;
}) {
  const fmt = (v: number | null) => (v === null ? '' : FORMAT[unit](v));
  const [text, setText] = useState(fmt(value));
  const [prev, setPrev] = useState(value);
  // The value changed from outside (e.g. "copy last set"): show it, unless it is what is being typed.
  if (value !== prev) {
    setPrev(value);
    if (PARSE[unit](text) !== value) setText(fmt(value));
  }
  return (
    <input
      type="text"
      className={`unit-input unit-${unit}`}
      inputMode={unit === 'reps' ? 'numeric' : 'decimal'}
      enterKeyHint="done"
      aria-label={label}
      placeholder={placeholder ?? (unit === 'time' ? 'm,ss' : unit === 'kg' ? 'kg' : unit === 'km' ? 'km' : 'reps')}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const parsed = PARSE[unit](e.target.value);
        setPrev(parsed);
        onChange(parsed);
      }}
    />
  );
}

/** The inputs of one set. */
export function SetValueInputs({ logType, values, onChange, labelPrefix }: {
  logType: LogType;
  values: SetValues;
  onChange: (patch: Partial<SetValues>) => void;
  labelPrefix: string;
}) {
  return (
    <>
      {setColumns(logType).map((c) => (
        <UnitInput key={c.field} unit={c.unit} label={`${labelPrefix}: ${c.label}`} value={values[c.field]} onChange={(v) => onChange({ [c.field]: v })} />
      ))}
    </>
  );
}

/** Set number, or "D" for a drop set; tapping switches between normal and drop. */
export function SetKindButton({ kind, number, onToggle }: { kind: SetKind; number: number; onToggle: () => void }) {
  return (
    <button
      type="button"
      className={`set-kind ${kind === 'drop' ? 'is-drop' : ''}`}
      onClick={onToggle}
      aria-label={kind === 'drop' ? `Serie ${number}, drop set. Toca para hacerla normal` : `Serie ${number}. Toca para hacerla drop set`}
    >
      {kind === 'drop' ? 'D' : number}
    </button>
  );
}

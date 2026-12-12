import { Chips, Field } from '../../../shared/ui';
import { EQUIPMENT_LABELS, EQUIPMENTS, LOG_TYPE_LABELS, LOG_TYPES, MUSCLE_LABELS, MUSCLES } from '../domain/catalog';
import type { Equipment, LogType, Muscle } from '../domain/types';
import type { ExerciseDraft } from '../domain/validation';

/** Name, muscle, equipment and log type of an own exercise. */
export function ExerciseFields({ value, onChange, logTypeLocked = false }: {
  value: ExerciseDraft;
  onChange: (patch: Partial<ExerciseDraft>) => void;
  /** Once used in workouts, the log type cannot change (old sets would not fit). */
  logTypeLocked?: boolean;
}) {
  return (
    <>
      <Field label="Nombre">
        <input type="text" value={value.name} maxLength={60} placeholder="Press landmine, remo Kroc…" onChange={(e) => onChange({ name: e.target.value })} />
      </Field>
      <fieldset className="field">
        <legend className="field-label">Grupo muscular</legend>
        <Chips<Muscle> label="Grupo muscular" value={value.muscle} onChange={(muscle) => onChange({ muscle })} choices={MUSCLES.map((m) => ({ value: m, label: MUSCLE_LABELS[m] }))} />
      </fieldset>
      <fieldset className="field">
        <legend className="field-label">Equipo</legend>
        <Chips<Equipment> label="Equipo" value={value.equipment} onChange={(equipment) => onChange({ equipment })} choices={EQUIPMENTS.map((e) => ({ value: e, label: EQUIPMENT_LABELS[e] }))} />
      </fieldset>
      <fieldset className="field" disabled={logTypeLocked}>
        <legend className="field-label">Se apunta como</legend>
        <Chips<LogType> label="Tipo de registro" value={value.logType} onChange={(logType) => onChange({ logType })} choices={LOG_TYPES.map((t) => ({ value: t, label: LOG_TYPE_LABELS[t] }))} />
        {logTypeLocked && <span className="field-hint">Ya tiene entrenos o rutinas, así que no se puede cambiar.</span>}
      </fieldset>
    </>
  );
}

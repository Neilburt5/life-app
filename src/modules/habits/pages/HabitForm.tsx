import { useState, type CSSProperties } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { todayIso } from '../../../shared/dates';
import { DeleteButton, Errors, Field, Loading, PageHeader, Segmented } from '../../../shared/ui';
import { habitsRepo } from '../data/repository';
import { HABIT_COLORS, HABIT_ICONS, WEEKDAY_SHORT } from '../domain/catalog';
import { describeReminder } from '../domain/describe';
import type { Frequency, Habit, HabitKind, Reminder, Weekday } from '../domain/types';
import { validateHabit, type HabitDraft } from '../domain/validation';
import { useHabitsData } from '../hooks/useHabitsData';

export function HabitForm() {
  const { id } = useParams();
  const data = useHabitsData();
  if (!data) return <Loading />;
  const existing = id ? data.habits.find((h) => h.id === id) : undefined;
  if (id && !existing) return <div className="screen"><PageHeader title="Hábito" back /><p className="muted">Este hábito ya no existe.</p></div>;
  // New habits take the next colour in turn, so the list is not all one colour.
  const defaultColor = HABIT_COLORS[data.habits.length % HABIT_COLORS.length];
  return <HabitEditor key={id ?? 'new'} existing={existing} defaultColor={defaultColor} />;
}

type FreqType = Frequency['type'];
const toInt = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : NaN);
const newReminderId = () => crypto.randomUUID();

function HabitEditor({ existing, defaultColor }: { existing?: Habit; defaultColor: string }) {
  const navigate = useNavigate();
  const [name, setName] = useState(existing?.name ?? '');
  const [icon, setIcon] = useState(existing?.icon ?? HABIT_ICONS[0]);
  const [color, setColor] = useState(existing?.color ?? defaultColor);
  const [kind, setKind] = useState<HabitKind>(existing?.kind ?? 'check');
  const [target, setTarget] = useState(String(existing?.kind === 'count' ? existing.target : 8));
  const [unit, setUnit] = useState(existing?.unit ?? '');
  const [step, setStep] = useState(String(existing?.step ?? 1));
  const f = existing?.frequency;
  const [freqType, setFreqType] = useState<FreqType>(f?.type ?? 'daily');
  const [days, setDays] = useState<Weekday[]>(f?.type === 'weekdays' ? f.days : [1, 2, 3, 4, 5]);
  const [times, setTimes] = useState(f?.type === 'perWeek' ? f.times : 3);
  const [time, setTime] = useState(existing?.time ?? '');
  const [reminders, setReminders] = useState<Reminder[]>(existing?.reminders ?? []);
  const [startDate, setStartDate] = useState(existing?.startDate ?? todayIso());
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const frequency: Frequency = freqType === 'daily' ? { type: 'daily' } : freqType === 'weekdays' ? { type: 'weekdays', days } : { type: 'perWeek', times };
  const toggleDay = (d: Weekday) => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]));
  const updateReminder = (rid: string, patch: Partial<Reminder>) =>
    setReminders((cur) => cur.map((r) => (r.id === rid ? ({ ...r, ...patch } as Reminder) : r)));

  const save = async () => {
    const draft: HabitDraft = {
      name, icon, color, kind, unit, frequency, reminders, startDate,
      target: kind === 'count' ? toInt(target) : 1,
      step: kind === 'count' ? toInt(step) : 1,
      time: time === '' ? null : time,
      source: existing?.source ?? null,
    };
    const found = validateHabit(draft);
    setErrors(found);
    if (found.length > 0) return;
    setSaving(true);
    try {
      await habitsRepo.saveHabit({ ...draft, id: existing?.id });
      navigate(-1);
    } catch (e) {
      setErrors([e instanceof Error ? e.message : 'No se pudo guardar.']);
      setSaving(false);
    }
  };

  return (
    <div className="screen form-screen">
      <PageHeader title={existing ? 'Editar hábito' : 'Nuevo hábito'} back />

      <Field label="Nombre">
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Beber agua, leer, estirar…" autoFocus={!existing} maxLength={60} />
      </Field>

      <fieldset className="field">
        <legend className="field-label">Icono</legend>
        <div className="emoji-grid" role="group" aria-label="Icono">
          {HABIT_ICONS.map((e) => (
            <button key={e} type="button" className="emoji" aria-pressed={e === icon} onClick={() => setIcon(e)}>{e}</button>
          ))}
        </div>
      </fieldset>

      <fieldset className="field">
        <legend className="field-label">Color</legend>
        <div className="swatches" role="group" aria-label="Color">
          {HABIT_COLORS.map((c) => (
            <button key={c} type="button" className="swatch" style={{ '--habit': c } as CSSProperties} aria-pressed={c === color} aria-label={`Color ${c}`} onClick={() => setColor(c)} />
          ))}
        </div>
      </fieldset>

      <fieldset className="field">
        <legend className="field-label">Tipo</legend>
        <Segmented<HabitKind> label="Tipo" value={kind} onChange={setKind} choices={[{ value: 'check', label: 'Sí / No' }, { value: 'count', label: 'Cantidad' }]} />
      </fieldset>

      {kind === 'count' && (
        <div className="field-row">
          <Field label="Objetivo al día">
            <input type="text" inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} />
          </Field>
          <Field label="Unidad">
            <input type="text" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="vasos" maxLength={20} />
          </Field>
          <Field label="Por toque">
            <input type="text" inputMode="numeric" value={step} onChange={(e) => setStep(e.target.value)} />
          </Field>
        </div>
      )}

      <fieldset className="field">
        <legend className="field-label">Frecuencia</legend>
        <Segmented<FreqType> label="Frecuencia" value={freqType} onChange={setFreqType} choices={[{ value: 'daily', label: 'Cada día' }, { value: 'weekdays', label: 'Algunos días' }, { value: 'perWeek', label: 'Por semana' }]} />
        {freqType === 'weekdays' && (
          <div className="day-chips" role="group" aria-label="Días">
            {WEEKDAY_SHORT.map((label, i) => {
              const d = (i + 1) as Weekday;
              return <button key={d} type="button" className="chip" aria-pressed={days.includes(d)} onClick={() => toggleDay(d)}>{label}</button>;
            })}
          </div>
        )}
        {freqType === 'perWeek' && (
          <div className="stepper">
            <button type="button" onClick={() => setTimes((t) => Math.max(1, t - 1))} aria-label="Menos veces">−</button>
            <span>{times} {times === 1 ? 'vez' : 'veces'} por semana</span>
            <button type="button" onClick={() => setTimes((t) => Math.min(7, t + 1))} aria-label="Más veces">+</button>
          </div>
        )}
      </fieldset>

      <Field label="Hora prevista (opcional)" hint="Ordena tus listas. Sin hora, va al final en «Cuando quieras».">
        <div className="date-row">
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          {time && <button type="button" className="chip" onClick={() => setTime('')}>Sin hora</button>}
        </div>
      </Field>

      <fieldset className="field">
        <legend className="field-label">Recordatorios</legend>
        <span className="field-hint">Se guardan ya; los avisos al móvil llegan en la Fase 5.</span>
        {reminders.map((r) => (
          <div key={r.id} className="reminder">
            <span className="small">{describeReminder(r)}</span>
            {r.type === 'at' ? (
              <div className="date-row">
                <input type="time" value={r.time} aria-label="Hora" onChange={(e) => updateReminder(r.id, { time: e.target.value })} />
              </div>
            ) : (
              <div className="date-row">
                <label className="inline-field">Cada
                  <input type="text" inputMode="numeric" value={String(r.hours)} aria-label="Horas" onChange={(e) => updateReminder(r.id, { hours: toInt(e.target.value) || 0 })} />
                  h</label>
                <input type="time" value={r.from} aria-label="Desde" onChange={(e) => updateReminder(r.id, { from: e.target.value })} />
                <input type="time" value={r.to} aria-label="Hasta" onChange={(e) => updateReminder(r.id, { to: e.target.value })} />
              </div>
            )}
            <button type="button" className="link-quiet" onClick={() => setReminders((cur) => cur.filter((x) => x.id !== r.id))}>Quitar</button>
          </div>
        ))}
        <div className="chips">
          <button type="button" className="chip" onClick={() => setReminders((cur) => [...cur, { id: newReminderId(), type: 'at', time: time || '09:00' }])}>+ A una hora</button>
          <button type="button" className="chip" onClick={() => setReminders((cur) => [...cur, { id: newReminderId(), type: 'every', hours: 2, from: time || '09:00', to: '21:00' }])}>+ Cada N horas</button>
        </div>
      </fieldset>

      <Field label="Empieza el" hint="Los días anteriores no cuentan para rachas ni porcentajes.">
        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
      </Field>

      <Errors errors={errors} />

      <div className="form-actions">
        <button type="button" className="btn btn-primary" onClick={save} disabled={saving}>{existing ? 'Guardar cambios' : 'Crear hábito'}</button>
        {existing && (
          <>
            <button type="button" className="btn btn-secondary" onClick={async () => { await habitsRepo.setArchived(existing.id, !existing.archived); if (existing.archived) navigate(-1); else navigate('/habitos', { replace: true }); }}>
              {existing.archived ? 'Recuperar hábito' : 'Archivar (conserva el historial)'}
            </button>
            <DeleteButton label="Borrar hábito e historial" onConfirm={async () => { await habitsRepo.deleteHabit(existing.id); navigate('/habitos', { replace: true }); }} />
          </>
        )}
      </div>
    </div>
  );
}

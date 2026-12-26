import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type CSSProperties } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { db } from '../../../data/db';
import { todayIso } from '../../../shared/dates';
import { isIpad } from '../../../shared/layout';
import { Chips, DeleteButton, Errors, Field, Loading, PageHeader, Segmented } from '../../../shared/ui';
import { habitsRepo } from '../data/repository';
import { HABIT_COLORS, HABIT_ICONS, WEEKDAY_SHORT } from '../domain/catalog';
import { describeReminder, formatAmount } from '../domain/describe';
import { TIME_UNIT, type Frequency, type Habit, type HabitKind, type HabitSource, type Reminder, type Weekday } from '../domain/types';
import { MAX_MEALS_SOURCE, validateHabit, type HabitDraft } from '../domain/validation';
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
type SourceType = HabitSource['type'] | 'none';
type Measure = 'time' | 'other';

const SOURCE_CHOICES: { value: SourceType; label: string }[] = [
  { value: 'none', label: 'A mano' },
  { value: 'training', label: 'Entreno' },
  { value: 'chinese', label: 'Chino' },
  { value: 'finance', label: 'Finanzas' },
  { value: 'meals', label: 'Comidas' },
  { value: 'steps', label: 'Pasos' },
  { value: 'guitar', label: 'Guitarra' },
];

const SOURCE_HINT: Record<SourceType, string> = {
  none: 'Lo marcas tú cada día.',
  training: 'Se marca solo cuando terminas un entreno.',
  chinese: 'Se marca solo cuando terminas los repasos de chino: has repasado y no queda ninguna tarjeta.',
  finance: 'Se marca solo cuando apuntas un movimiento en Finanzas ese día (también los importados).',
  meals: 'Se marca solo cuando apuntas comidas con sus kcal.',
  steps: 'Se marca solo cuando los pasos importados de Salud llegan al número (Entreno → Salud).',
  guitar: 'Se marca solo cuando guardas una ronda de cambios de acordes en Guitarra (en el iPad).',
};
const toInt = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : NaN);
const newReminderId = () => crypto.randomUUID();

function HabitEditor({ existing, defaultColor }: { existing?: Habit; defaultColor: string }) {
  const navigate = useNavigate();
  const [name, setName] = useState(existing?.name ?? '');
  const [icon, setIcon] = useState(existing?.icon ?? HABIT_ICONS[0]);
  const [color, setColor] = useState(existing?.color ?? defaultColor);
  const [kind, setKind] = useState<HabitKind>(existing?.kind ?? 'check');
  const [target, setTarget] = useState(String(existing?.kind === 'count' ? existing.target : 8));
  const [unit, setUnit] = useState(existing?.kind === 'count' ? existing.unit : '');
  const isLimit = existing?.kind === 'limit';
  const [measure, setMeasure] = useState<Measure>(isLimit && existing.unit !== TIME_UNIT ? 'other' : 'time');
  const [limitHours, setLimitHours] = useState(isLimit && existing.unit === TIME_UNIT ? String(Math.floor(existing.target / 60)) : '2');
  const [limitMins, setLimitMins] = useState(isLimit && existing.unit === TIME_UNIT ? String(existing.target % 60) : '0');
  const [limitTarget, setLimitTarget] = useState(isLimit && existing.unit !== TIME_UNIT ? String(existing.target) : '');
  const [limitUnit, setLimitUnit] = useState(isLimit && existing.unit !== TIME_UNIT ? existing.unit : '');
  const s = existing?.source ?? null;
  const [sourceType, setSourceType] = useState<SourceType>(s?.type ?? 'none');
  const [routineId, setRoutineId] = useState(s?.type === 'training' ? s.routineId ?? '' : '');
  const [mealCount, setMealCount] = useState(s?.type === 'meals' ? s.count : 3);
  const [minSteps, setMinSteps] = useState(String(s?.type === 'steps' ? s.min : 8000));
  const routines = useLiveQuery(async () => (await db.routines.toArray()).sort((a, b) => a.position - b.position), []);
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
  const chooseKind = (k: HabitKind) => {
    setKind(k);
    if (k === 'limit' && freqType === 'perWeek') setFreqType('daily');
  };
  const source: HabitSource | null =
    kind !== 'check' || sourceType === 'none' ? null
    : sourceType === 'training' ? { type: 'training', routineId: routineId || null }
    : sourceType === 'meals' ? { type: 'meals', count: mealCount }
    : sourceType === 'steps' ? { type: 'steps', min: toInt(minSteps.replace(/[.\s]/g, '')) }
    : { type: sourceType };
  const limitValue = () => {
    if (measure === 'other') return toInt(limitTarget);
    const h = limitHours.trim() === '' ? 0 : toInt(limitHours);
    const m = limitMins.trim() === '' ? 0 : toInt(limitMins);
    return m >= 60 ? NaN : h * 60 + m;
  };
  const toggleDay = (d: Weekday) => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]));
  const updateReminder = (rid: string, patch: Partial<Reminder>) =>
    setReminders((cur) => cur.map((r) => (r.id === rid ? ({ ...r, ...patch } as Reminder) : r)));

  const save = async () => {
    const draft: HabitDraft = {
      name, icon, color, kind, frequency, reminders, startDate, source,
      unit: kind === 'limit' ? (measure === 'time' ? TIME_UNIT : limitUnit) : unit,
      target: kind === 'count' ? toInt(target) : kind === 'limit' ? limitValue() : 1,
      step: kind === 'count' ? toInt(step) : 1,
      time: time === '' ? null : time,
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
        <Segmented<HabitKind> label="Tipo" value={kind} onChange={chooseKind} choices={[{ value: 'check', label: 'Sí / No' }, { value: 'count', label: 'Cantidad' }, { value: 'limit', label: 'Límite' }]} />
        {kind === 'limit' && <span className="field-hint">Como mucho una cantidad al día, por ejemplo el tiempo de uso del móvil. Si te pasas, el día queda fallado ✕.</span>}
      </fieldset>

      {kind === 'limit' && (
        <fieldset className="field">
          <legend className="field-label">Qué mides</legend>
          <Segmented<Measure> label="Qué mides" value={measure} onChange={setMeasure} choices={[{ value: 'time', label: 'Tiempo' }, { value: 'other', label: 'Otra cosa' }]} />
          {measure === 'time' ? (
            <div className="field-row">
              <Field label="Horas">
                <input type="text" inputMode="numeric" value={limitHours} onChange={(e) => setLimitHours(e.target.value)} />
              </Field>
              <Field label="Minutos">
                <input type="text" inputMode="numeric" value={limitMins} onChange={(e) => setLimitMins(e.target.value)} />
              </Field>
            </div>
          ) : (
            <div className="field-row">
              <Field label="Como mucho">
                <input type="text" inputMode="numeric" value={limitTarget} onChange={(e) => setLimitTarget(e.target.value)} placeholder="2" />
              </Field>
              <Field label="Unidad">
                <input type="text" value={limitUnit} onChange={(e) => setLimitUnit(e.target.value)} placeholder="cafés" maxLength={20} />
              </Field>
            </div>
          )}
          {Number.isInteger(limitValue()) && <span className="field-hint">Como mucho {formatAmount({ unit: measure === 'time' ? TIME_UNIT : limitUnit.trim() }, limitValue())} al día.</span>}
        </fieldset>
      )}

      {kind === 'check' && (
        <fieldset className="field">
          <legend className="field-label">Se marca solo con…</legend>
          <Chips<SourceType> label="Se marca solo con" value={sourceType} onChange={setSourceType} choices={SOURCE_CHOICES.filter((c) => c.value !== 'guitar' || isIpad() || sourceType === 'guitar')} />
          {sourceType === 'training' && (
            <select value={routineId} aria-label="Qué entreno" onChange={(e) => setRoutineId(e.target.value)}>
              <option value="">Cualquier entreno</option>
              {(routines ?? []).map((r) => <option key={r.id} value={r.id}>Rutina: {r.name}</option>)}
              {routineId && routines && !routines.some((r) => r.id === routineId) && <option value={routineId}>Rutina borrada</option>}
            </select>
          )}
          {sourceType === 'meals' && (
            <div className="stepper">
              <button type="button" onClick={() => setMealCount((n) => Math.max(1, n - 1))} aria-label="Menos comidas">−</button>
              <span>{mealCount} {mealCount === 1 ? 'comida' : 'comidas'} con kcal</span>
              <button type="button" onClick={() => setMealCount((n) => Math.min(MAX_MEALS_SOURCE, n + 1))} aria-label="Más comidas">+</button>
            </div>
          )}
          {sourceType === 'steps' && (
            <label className="inline-field">
              <input type="text" inputMode="numeric" className="steps-input" value={minSteps} onChange={(e) => setMinSteps(e.target.value)} aria-label="Pasos mínimos" />
              pasos o más
            </label>
          )}
          <span className="field-hint">
            {SOURCE_HINT[sourceType]}
            {sourceType !== 'none' && ' Puedes marcarlo o desmarcarlo a mano; si lo desmarcas, ese día ya no se marca solo.'}
          </span>
        </fieldset>
      )}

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
        <Segmented<FreqType>
          label="Frecuencia"
          value={freqType}
          onChange={setFreqType}
          choices={[{ value: 'daily', label: 'Cada día' }, { value: 'weekdays', label: 'Algunos días' }, ...(kind === 'limit' ? [] : [{ value: 'perWeek' as const, label: 'Por semana' }])]}
        />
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
        <span className="field-hint">Llegan al móvil si activas los avisos en Ajustes. Al tocarlos se abre el hábito.</span>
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
            <DeleteButton undo="Hábito borrado" label="Borrar hábito e historial" onConfirm={async () => { await habitsRepo.deleteHabit(existing.id); navigate('/habitos', { replace: true }); }} />
          </>
        )}
      </div>
    </div>
  );
}

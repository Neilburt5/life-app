import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { WEEKDAY_SHORT, type Weekday } from '../../../shared/dates';
import { useFlip } from '../../../shared/useFlip';
import { DeleteButton, Errors, Field, Loading, PageHeader } from '../../../shared/ui';
import { ExercisePicker } from '../components/ExercisePicker';
import { SetKindButton, SetValueInputs } from '../components/SetInputs';
import { trainingRepo } from '../data/repository';
import { describeExercise } from '../domain/catalog';
import { setColumns, setNumbers } from '../domain/sets';
import type { CustomExercise, Exercise, Routine, RoutineExercise, RoutineSet } from '../domain/types';
import { validateRoutine } from '../domain/validation';
import { DEFAULT_REST_SEC, emptyValues, move, REST_CHOICES } from '../domain/workout';
import { useTrainingData } from '../hooks/useTrainingData';
import { formatDuration } from '../domain/units';


export function RoutineForm() {
  const { id } = useParams();
  const data = useTrainingData();
  if (!data) return <Loading />;
  const existing = id ? data.routines.find((r) => r.id === id) : undefined;
  if (id && !existing) return <div className="screen"><PageHeader title="Rutina" back /><p className="muted">Esta rutina ya no existe.</p></div>;
  return <RoutineEditor key={id ?? 'new'} existing={existing} custom={data.custom} exercise={data.exercise} />;
}

const newId = () => crypto.randomUUID();

function RoutineEditor({ existing, custom, exercise }: { existing?: Routine; custom: CustomExercise[]; exercise: (id: string) => Exercise }) {
  const navigate = useNavigate();
  const exList = useRef<HTMLElement>(null);
  useFlip(exList);
  const [name, setName] = useState(existing?.name ?? '');
  const [days, setDays] = useState<Weekday[]>(existing?.days ?? []);
  const [items, setItems] = useState<RoutineExercise[]>(existing?.exercises ?? []);
  const [picking, setPicking] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const toggleDay = (d: Weekday) => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]));
  const updateItem = (itemId: string, patch: Partial<RoutineExercise>) => setItems((cur) => cur.map((e) => (e.id === itemId ? { ...e, ...patch } : e)));
  const updateSet = (item: RoutineExercise, index: number, patch: Partial<RoutineSet>) =>
    updateItem(item.id, { sets: item.sets.map((s, i) => (i === index ? { ...s, ...patch } : s)) });
  const addSet = (item: RoutineExercise) => {
    const last = item.sets[item.sets.length - 1];
    updateItem(item.id, { sets: [...item.sets, last ? { ...last } : { kind: 'normal', ...emptyValues() }] });
  };

  const addExercises = (ids: string[]) => {
    setItems((cur) => [...cur, ...ids.map((exerciseId): RoutineExercise => ({
      id: newId(), exerciseId, restSec: DEFAULT_REST_SEC, sets: [1, 2, 3].map(() => ({ kind: 'normal', ...emptyValues() })),
    }))]);
    setPicking(false);
  };

  const save = async () => {
    const found = validateRoutine({ name, exercises: items });
    setErrors(found);
    if (found.length > 0) return;
    await trainingRepo.saveRoutine({ id: existing?.id, name, days, exercises: items });
    navigate(-1);
  };

  return (
    <div className="screen form-screen">
      <PageHeader title={existing ? 'Editar rutina' : 'Nueva rutina'} back />

      <Field label="Nombre">
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Pecho y tríceps, Pierna, Full body…" maxLength={60} />
      </Field>

      <fieldset className="field">
        <legend className="field-label">Días que toca</legend>
        <div className="day-chips" role="group" aria-label="Días">
          {WEEKDAY_SHORT.map((label, i) => {
            const d = (i + 1) as Weekday;
            return <button key={d} type="button" className="chip" aria-pressed={days.includes(d)} onClick={() => toggleDay(d)}>{label}</button>;
          })}
        </div>
        <span className="field-hint">Hoy te propondrá esta rutina esos días. Sin días, la eliges tú cuando quieras.</span>
      </fieldset>

      <section ref={exList} className="stack" aria-label="Ejercicios">
        {items.map((item, index) => {
          const ex = exercise(item.exerciseId);
          const cols = setColumns(ex.logType);
          const numbers = setNumbers(item.sets);
          return (
            <article key={item.id} data-flip-key={item.id} className="ex-card">
              <header className="ex-card-head">
                <span className="tx-text">
                  <span className="tx-title">{ex.name}</span>
                  <span className="tx-sub">{describeExercise(ex)}</span>
                </span>
                <div className="reorder">
                  <button type="button" className="icon-btn" disabled={index === 0} onClick={() => setItems(move(items, index, -1))} aria-label={`Subir ${ex.name}`}>↑</button>
                  <button type="button" className="icon-btn" disabled={index === items.length - 1} onClick={() => setItems(move(items, index, 1))} aria-label={`Bajar ${ex.name}`}>↓</button>
                </div>
              </header>

              <div className={`set-grid cols-${cols.length}`}>
                <span className="set-head">Serie</span>
                {cols.map((c) => <span key={c.field} className="set-head">{c.label}</span>)}
                <span className="set-head" aria-hidden="true" />
                {item.sets.map((s, i) => (
                  <div key={i} className="set-row">
                    <SetKindButton kind={s.kind} number={numbers[i]} onToggle={() => updateSet(item, i, { kind: s.kind === 'drop' ? 'normal' : 'drop' })} />
                    <SetValueInputs logType={ex.logType} values={s} labelPrefix={`${ex.name}, serie ${i + 1}`} onChange={(patch) => updateSet(item, i, patch)} />
                    <button type="button" className="icon-btn quiet" onClick={() => updateItem(item.id, { sets: item.sets.filter((_, j) => j !== i) })} aria-label={`Quitar serie ${i + 1}`}>×</button>
                  </div>
                ))}
              </div>

              <div className="ex-card-foot">
                <button type="button" className="chip" onClick={() => addSet(item)}>+ Serie</button>
                <label className="rest-select">
                  Descanso
                  <select value={item.restSec} onChange={(e) => updateItem(item.id, { restSec: Number(e.target.value) })}>
                    {REST_CHOICES.map((sec) => <option key={sec} value={sec}>{sec === 0 ? 'Sin descanso' : formatDuration(sec)}</option>)}
                  </select>
                </label>
                <button type="button" className="link-quiet" onClick={() => setItems(items.filter((e) => e.id !== item.id))}>Quitar</button>
              </div>
            </article>
          );
        })}
        <button type="button" className="btn btn-secondary" onClick={() => setPicking(true)}>+ Añadir ejercicios</button>
        <span className="field-hint">Los pesos y repeticiones son orientativos: en el entreno verás también lo que hiciste la última vez. Toca el número de una serie para convertirla en drop set (D).</span>
      </section>

      <Errors errors={errors} />

      <div className="form-actions">
        <button type="button" className="btn btn-primary" onClick={save}>{existing ? 'Guardar rutina' : 'Crear rutina'}</button>
        {existing && (
          <>
            <button type="button" className="btn btn-secondary" onClick={async () => { const copyId = await trainingRepo.duplicateRoutine(existing.id); navigate(`/entreno/rutina/${copyId}`, { replace: true }); }}>Duplicar rutina</button>
            <DeleteButton undo="Rutina borrada" label="Borrar rutina (los entrenos se conservan)" onConfirm={async () => { await trainingRepo.deleteRoutine(existing.id); navigate('/entreno', { replace: true }); }} />
          </>
        )}
      </div>

      {picking && <ExercisePicker custom={custom} onAdd={addExercises} onClose={() => setPicking(false)} />}
    </div>
  );
}

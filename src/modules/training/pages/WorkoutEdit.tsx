import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { isIsoDay } from '../../../shared/dates';
import { Errors, Field, Loading, PageHeader } from '../../../shared/ui';
import { ExercisePicker } from '../components/ExercisePicker';
import { SetKindButton, SetValueInputs } from '../components/SetInputs';
import { trainingRepo } from '../data/repository';
import { describeExercise } from '../domain/catalog';
import { isSetComplete, setColumns, setNumbers } from '../domain/sets';
import type { Workout } from '../domain/types';
import {
  addExercises, addSetTo, cleanEdited, durationMinutes, moveExercise, patchSet, removeExercise, removeSet, startClock, withTimes,
} from '../domain/workout';
import { useTrainingData, type TrainingData } from '../hooks/useTrainingData';

const newId = () => crypto.randomUUID();

export function WorkoutEdit() {
  const { id } = useParams();
  const data = useTrainingData();
  if (!data) return <Loading />;
  const w = data.workouts.find((x) => x.id === id && x.status === 'done');
  if (!w) return <div className="screen"><PageHeader title="Editar entreno" back /><p className="muted">Este entreno ya no existe.</p></div>;
  return <WorkoutEditor key={w.id} initial={w} data={data} />;
}

function WorkoutEditor({ initial, data }: { initial: Workout; data: TrainingData }) {
  const navigate = useNavigate();
  const [w, setW] = useState(initial);
  const [day, setDay] = useState(initial.day);
  const [clock, setClock] = useState(startClock(initial));
  const [minutes, setMinutes] = useState(String(durationMinutes(initial)));
  const [picking, setPicking] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const update = (fn: (cur: Workout) => Workout) => setW(fn);

  const save = async () => {
    const found: string[] = [];
    if (w.name.trim() === '') found.push('Ponle un nombre al entreno.');
    if (!isIsoDay(day)) found.push('La fecha no es válida.');
    if (!/^\d{2}:\d{2}$/.test(clock)) found.push('La hora de inicio no es válida.');
    const mins = /^\d+$/.test(minutes.trim()) ? Number(minutes.trim()) : NaN;
    if (!Number.isInteger(mins) || mins < 0 || mins > 24 * 60) found.push('La duración tiene que ser un número de minutos.');
    const cleaned = cleanEdited({ ...w, name: w.name.trim() }, (exId, s) => isSetComplete(data.exercise(exId).logType, s), new Date());
    if (cleaned.exercises.length === 0) found.push('Deja al menos una serie con sus datos.');
    setErrors(found);
    if (found.length > 0) return;
    await trainingRepo.saveWorkout(withTimes(cleaned, day, clock, mins));
    navigate(-1);
  };

  return (
    <div className="screen form-screen">
      <PageHeader title="Editar entreno" back />

      <Field label="Nombre">
        <input type="text" value={w.name} maxLength={60} onChange={(e) => { const name = e.target.value; update((cur) => ({ ...cur, name })); }} />
      </Field>
      <Field label="Fecha"><input type="date" value={day} onChange={(e) => setDay(e.target.value)} /></Field>
      <div className="field-row two">
        <Field label="Empezó a las"><input type="time" value={clock} onChange={(e) => setClock(e.target.value)} /></Field>
        <Field label="Minutos"><input type="text" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} /></Field>
      </div>

      {w.exercises.map((ex, index) => {
        const exercise = data.exercise(ex.exerciseId);
        const cols = setColumns(exercise.logType);
        const numbers = setNumbers(ex.sets);
        return (
          <article key={ex.id} className="ex-card">
            <header className="ex-card-head">
              <span className="tx-text"><span className="tx-title">{exercise.name}</span><span className="tx-sub">{describeExercise(exercise)}</span></span>
              <div className="reorder">
                <button type="button" className="icon-btn" disabled={index === 0} onClick={() => update((cur) => moveExercise(cur, index, -1))} aria-label={`Subir ${exercise.name}`}>↑</button>
                <button type="button" className="icon-btn" disabled={index === w.exercises.length - 1} onClick={() => update((cur) => moveExercise(cur, index, 1))} aria-label={`Bajar ${exercise.name}`}>↓</button>
              </div>
            </header>
            <div className={`set-grid cols-${cols.length}`}>
              <span className="set-head">Serie</span>
              {cols.map((c) => <span key={c.field} className="set-head">{c.label}</span>)}
              <span className="set-head" aria-hidden="true" />
              {ex.sets.map((s, i) => (
                <div key={s.id} className="set-row">
                  <SetKindButton kind={s.kind} number={numbers[i]} onToggle={() => update((cur) => patchSet(cur, ex.id, s.id, { kind: s.kind === 'drop' ? 'normal' : 'drop' }))} />
                  <SetValueInputs logType={exercise.logType} values={s} labelPrefix={`${exercise.name}, serie ${i + 1}`} onChange={(patch) => update((cur) => patchSet(cur, ex.id, s.id, patch))} />
                  <button type="button" className="icon-btn quiet" onClick={() => update((cur) => removeSet(cur, ex.id, s.id))} aria-label={`Quitar serie ${i + 1}`}>×</button>
                </div>
              ))}
            </div>
            <div className="ex-card-foot">
              <button type="button" className="chip" onClick={() => update((cur) => addSetTo(cur, ex.id, newId))}>+ Serie</button>
              <button type="button" className="link-quiet" onClick={() => update((cur) => removeExercise(cur, ex.id))}>Quitar</button>
            </div>
          </article>
        );
      })}

      <button type="button" className="btn btn-secondary" onClick={() => setPicking(true)}>+ Añadir ejercicios</button>
      <span className="field-hint">Las series sin datos se quitan al guardar.</span>
      <Errors errors={errors} />
      <div className="form-actions">
        <button type="button" className="btn btn-primary" onClick={save}>Guardar cambios</button>
      </div>

      {picking && (
        <ExercisePicker custom={data.custom} onClose={() => setPicking(false)} onAdd={(ids) => { update((cur) => addExercises(cur, ids, newId)); setPicking(false); }} />
      )}
    </div>
  );
}

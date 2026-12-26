import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useFlip } from '../../../shared/useFlip';
import { DeleteButton, Loading, PageHeader } from '../../../shared/ui';
import { useNow } from '../../../shared/useNow';
import { ExercisePicker } from '../components/ExercisePicker';
import { FinishSheet } from '../components/FinishSheet';
import { RestBar } from '../components/RestBar';
import { SetKindButton, SetValueInputs } from '../components/SetInputs';
import { trainingRepo } from '../data/repository';
import { describeExercise } from '../domain/catalog';
import { lastPerformance, workoutSeconds, workoutVolume } from '../domain/metrics';
import { describeSet, isSetComplete, setColumns, setNumbers } from '../domain/sets';
import type { Exercise, Workout, WorkoutExercise, WorkoutSet } from '../domain/types';
import { formatDuration, formatVolume } from '../domain/units';
import {
  addExercises, addSetTo, moveExercise, patchExercise, patchSet, removeExercise, removeSet, restoreExercise, restoreSet, REST_CHOICES, setCounts,
} from '../domain/workout';
import { useRest } from '../hooks/useRest';
import { useTrainingData, type TrainingData } from '../hooks/useTrainingData';
import { offerUndo } from '../../../data/undo';

const newId = () => crypto.randomUUID();

/** The live workout. Loads the draft once and saves it on every change. */
export function LiveWorkout() {
  const data = useTrainingData();
  if (!data) return <Loading />;
  if (!data.active) {
    return (
      <div className="screen">
        <PageHeader title="Entreno" back />
        <div className="empty">
          <p>No hay ningún entreno en curso.</p>
          <Link className="btn btn-secondary" to="/entreno">Ir a Entrenar</Link>
        </div>
      </div>
    );
  }
  return <LiveEditor key={data.active.id} initial={data.active} data={data} />;
}

function LiveEditor({ initial, data }: { initial: Workout; data: TrainingData }) {
  const navigate = useNavigate();
  const [w, setW] = useState(initial);
  const [picking, setPicking] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [missing, setMissing] = useState<string | null>(null);
  const first = useRef(true);
  const rest = useRest();
  const exList = useRef<HTMLDivElement>(null);
  useFlip(exList);
  const now = useNow(1000);

  // Save the draft on every change (not on the first render: nothing changed yet).
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    void trainingRepo.saveDraft(w);
  }, [w]);

  const update = (fn: (cur: Workout) => Workout) => setW(fn);
  const counts = setCounts(w);

  const toggleDone = (ex: WorkoutExercise, exercise: Exercise, set: WorkoutSet, previous: WorkoutSet | undefined) => {
    if (set.done) {
      update((cur) => patchSet(cur, ex.id, set.id, { done: false }));
      return;
    }
    let values = set;
    // Empty fields take last time's values (what the grey hints show).
    if (!isSetComplete(exercise.logType, set) && previous) {
      values = { ...set, ...pickFilled(set, previous) };
    }
    if (!isSetComplete(exercise.logType, values)) {
      setMissing(set.id);
      return;
    }
    setMissing(null);
    update((cur) => patchSet(cur, ex.id, set.id, { ...pickValues(values), done: true }));
    if (ex.restSec > 0) rest.start(ex.restSec, exercise.name);
  };

  return (
    <div className="screen live">
      <header className="live-head">
        <div className="live-title">
          <h1>{w.name}</h1>
          <span className="tx-sub">{formatDuration(workoutSeconds(w, now))} · {formatVolume(workoutVolume(w))} · {counts.done} {counts.done === 1 ? 'serie' : 'series'}</span>
        </div>
        <button type="button" className="btn-small" onClick={() => setFinishing(true)}>Terminar</button>
      </header>

      {w.exercises.length === 0 && (
        <div className="empty"><p>Añade el primer ejercicio para empezar.</p></div>
      )}

      <div ref={exList} className="ex-list">
      {w.exercises.map((ex, index) => {
        const exercise = data.exercise(ex.exerciseId);
        const cols = setColumns(exercise.logType);
        const numbers = setNumbers(ex.sets);
        const previous = lastPerformance(data.workouts, ex.exerciseId, w.startedAt);
        return (
          <article key={ex.id} data-flip-key={ex.id} className="ex-card">
            <header className="ex-card-head">
              <span className="tx-text">
                <span className="tx-title">{exercise.name}</span>
                <span className="tx-sub">{describeExercise(exercise)}</span>
              </span>
              <div className="reorder">
                <button type="button" className="icon-btn" disabled={index === 0} onClick={() => update((cur) => moveExercise(cur, index, -1))} aria-label={`Subir ${exercise.name}`}>↑</button>
                <button type="button" className="icon-btn" disabled={index === w.exercises.length - 1} onClick={() => update((cur) => moveExercise(cur, index, 1))} aria-label={`Bajar ${exercise.name}`}>↓</button>
              </div>
            </header>

            <div className={`set-grid live-grid cols-${cols.length}`}>
              <span className="set-head">Serie</span>
              <span className="set-head">Anterior</span>
              {cols.map((c) => <span key={c.field} className="set-head">{c.label}</span>)}
              <span className="set-head" aria-hidden="true">✓</span>
              {ex.sets.map((s, i) => {
                const prev = previous[i];
                return (
                  <div key={s.id} className={`set-row ${s.done ? 'is-done' : ''} ${missing === s.id ? 'is-missing' : ''}`}>
                    <SetKindButton kind={s.kind} number={numbers[i]} onToggle={() => update((cur) => patchSet(cur, ex.id, s.id, { kind: s.kind === 'drop' ? 'normal' : 'drop' }))} />
                    <button
                      type="button"
                      className="prev-btn"
                      disabled={!prev}
                      onClick={() => prev && update((cur) => patchSet(cur, ex.id, s.id, pickValues(prev)))}
                      aria-label={prev ? `Última vez ${describeSet(exercise.logType, prev)}. Toca para copiarlo` : 'Sin datos de la última vez'}
                    >
                      {prev ? describeSet(exercise.logType, prev) : '–'}
                    </button>
                    <SetValueInputs logType={exercise.logType} values={s} labelPrefix={`${exercise.name}, serie ${i + 1}`} onChange={(patch) => update((cur) => patchSet(cur, ex.id, s.id, patch))} />
                    <button type="button" className={`done-btn ${s.done ? 'on' : ''}`} onClick={() => toggleDone(ex, exercise, s, prev)} aria-pressed={s.done} aria-label={s.done ? `Serie ${i + 1} hecha. Toca para desmarcar` : `Marcar serie ${i + 1} como hecha`}>✓</button>
                  </div>
                );
              })}
            </div>
            {ex.sets.some((s) => s.id === missing) && <p className="small error">Escribe {cols.map((c) => c.label.toLowerCase()).join(' y ')} para marcar la serie.</p>}

            <div className="ex-card-foot">
              <button type="button" className="chip" onClick={() => update((cur) => addSetTo(cur, ex.id, newId))}>+ Serie</button>
              {ex.sets.length > 0 && !ex.sets[ex.sets.length - 1].done && (
                <button type="button" className="chip" onClick={() => {
                  const index = ex.sets.length - 1;
                  const set = ex.sets[index];
                  update((cur) => removeSet(cur, ex.id, set.id));
                  offerUndo('Serie quitada', () => update((cur) => restoreSet(cur, ex.id, set, index)));
                }}>− Serie</button>
              )}
              <label className="rest-select">
                Descanso
                <select value={ex.restSec} onChange={(e) => update((cur) => patchExercise(cur, ex.id, { restSec: Number(e.target.value) }))}>
                  {REST_CHOICES.map((sec) => <option key={sec} value={sec}>{sec === 0 ? 'No' : formatDuration(sec)}</option>)}
                </select>
              </label>
            </div>
            <RemoveExercise onConfirm={() => {
              const index = w.exercises.findIndex((e) => e.id === ex.id);
              update((cur) => removeExercise(cur, ex.id));
              offerUndo('Ejercicio quitado', () => update((cur) => restoreExercise(cur, ex, index)));
            }} />
          </article>
        );
      })}
      </div>

      <button type="button" className="btn btn-secondary" onClick={() => setPicking(true)}>+ Añadir ejercicios</button>
      <button type="button" className="btn btn-primary" onClick={() => setFinishing(true)}>Terminar entreno</button>
      <DeleteButton label="Descartar entreno" confirmLabel="Toca otra vez para descartarlo" onConfirm={async () => { rest.skip(); await trainingRepo.discardWorkout(w.id); navigate('/entreno', { replace: true }); }} />

      <RestBar controls={rest} />

      {picking && (
        <ExercisePicker
          custom={data.custom}
          onClose={() => setPicking(false)}
          onAdd={(ids) => { update((cur) => addExercises(cur, ids, newId)); setPicking(false); }}
        />
      )}
      {finishing && (
        <FinishSheet
          workout={w}
          data={data}
          onClose={() => setFinishing(false)}
          onSaved={() => { rest.skip(); navigate('/entreno', { replace: true }); }}
        />
      )}
    </div>
  );
}

/** Removing an exercise takes two taps (it may have done sets). */
function RemoveExercise({ onConfirm }: { onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  return (
    <button type="button" className={`link-quiet remove-ex ${armed ? 'armed' : ''}`} onClick={() => (armed ? onConfirm() : setArmed(true))} onBlur={() => setArmed(false)}>
      {armed ? 'Toca otra vez para quitar el ejercicio' : 'Quitar ejercicio'}
    </button>
  );
}

function pickValues(s: WorkoutSet) {
  return { weightG: s.weightG, reps: s.reps, seconds: s.seconds, meters: s.meters };
}

/** Values of `from` for the fields still empty in `set`. */
function pickFilled(set: WorkoutSet, from: WorkoutSet) {
  return {
    weightG: set.weightG ?? from.weightG,
    reps: set.reps ?? from.reps,
    seconds: set.seconds ?? from.seconds,
    meters: set.meters ?? from.meters,
  };
}

import { useState } from 'react';
import { trainingRepo } from '../data/repository';
import { describeRecord } from '../domain/describe';
import { workoutRecords, workoutSeconds, workoutVolume } from '../domain/metrics';
import type { Workout } from '../domain/types';
import { formatLength, formatVolume } from '../domain/units';
import { finishWorkout, hasDoneSets, setCounts } from '../domain/workout';
import type { TrainingData } from '../hooks/useTrainingData';

/** Summary before saving: duration, volume, sets, records, and "update the routine". */
export function FinishSheet({ workout, data, onClose, onSaved }: {
  workout: Workout;
  data: TrainingData;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [updateRoutine, setUpdateRoutine] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const now = new Date();
  const routine = workout.routineId ? data.routines.find((r) => r.id === workout.routineId) : undefined;
  const preview = finishWorkout(workout, now);
  const records = workoutRecords(preview, data.workouts, (id) => data.exercise(id).logType);
  const counts = setCounts(workout);
  const anything = hasDoneSets(workout);

  const save = async () => {
    setSaving(true);
    try {
      await trainingRepo.finishWorkout(workout, updateRoutine);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar.');
      setSaving(false);
    }
  };

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Terminar entreno">
      <header className="sheet-head">
        <button type="button" className="btn-small" onClick={onClose}>Seguir</button>
        <h2>Terminar entreno</h2>
        <span style={{ width: 60 }} />
      </header>
      <div className="sheet-body stack">
        {!anything ? (
          <div className="empty">
            <p>No has marcado ninguna serie como hecha. Si terminas ahora, el entreno no se guarda.</p>
          </div>
        ) : (
          <>
            <dl className="strip">
              <div><dt>Duración</dt><dd>{formatLength(workoutSeconds(preview, now))}</dd></div>
              <div><dt>Volumen</dt><dd>{formatVolume(workoutVolume(preview))}</dd></div>
              <div><dt>Series</dt><dd>{counts.done}</dd></div>
            </dl>

            {records.length > 0 ? (
              <section className="panel records" aria-label="Récords">
                <div className="panel-head"><h2>🏆 {records.length === 1 ? 'Nuevo récord' : `${records.length} récords nuevos`}</h2></div>
                <ul className="plain-list">
                  {records.map((r, i) => (
                    <li key={i} className="record-row">
                      <span className="tx-title">{data.exercise(r.exerciseId).name}</span>
                      <span className="tx-sub">{describeRecord(r)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : (
              <p className="muted small">Sin récords esta vez. Los récords se comparan con tus entrenos anteriores de cada ejercicio.</p>
            )}

            {counts.pending > 0 && (
              <p className="notice">{counts.pending === 1 ? 'Hay 1 serie sin marcar: no se guardará.' : `Hay ${counts.pending} series sin marcar: no se guardarán.`}</p>
            )}

            {routine && (
              <label className="import-check">
                <input type="checkbox" checked={updateRoutine} onChange={(e) => setUpdateRoutine(e.target.checked)} />
                <span>Actualizar la rutina «{routine.name}» con lo de hoy (ejercicios, series, pesos y descansos)</span>
              </label>
            )}
          </>
        )}
        {error && <p className="error">{error}</p>}
      </div>
      <footer className="sheet-foot stack">
        <button type="button" className="btn btn-primary" disabled={saving} onClick={save}>{anything ? 'Guardar entreno' : 'Terminar sin guardar'}</button>
        <button type="button" className="btn btn-secondary" onClick={onClose}>Seguir entrenando</button>
      </footer>
    </div>
  );
}

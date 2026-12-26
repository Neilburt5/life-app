import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { db } from '../../../data/db';
import { formatSleepShort } from '../../health/domain/format';
import { formatDayLong } from '../../../shared/dates';
import { DeleteButton, Loading, PageHeader } from '../../../shared/ui';
import { trainingRepo } from '../data/repository';
import { describeExercise } from '../domain/catalog';
import { describeRecord } from '../domain/describe';
import { workoutRecords, workoutVolume } from '../domain/metrics';
import { describeSet, setNumbers } from '../domain/sets';
import { formatLength, formatVolume } from '../domain/units';
import { durationMinutes, startClock } from '../domain/workout';
import { useTrainingData } from '../hooks/useTrainingData';

export function WorkoutDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const data = useTrainingData();
  const w = data?.workouts.find((x) => x.id === id && x.status === 'done');
  // The night before the workout (Salud's sleep of that day); null when it was not imported.
  const sleepMin = useLiveQuery(async () => (w ? (await db.healthDays.get(w.day))?.sleepMin ?? null : null), [w?.day]);
  if (!data) return <Loading />;
  if (!w) return <div className="screen"><PageHeader title="Entreno" back /><p className="muted">Este entreno ya no existe.</p></div>;

  const records = workoutRecords(w, data.workouts, (exId) => data.exercise(exId).logType);
  const sets = w.exercises.reduce((n, e) => n + e.sets.length, 0);
  const routine = w.routineId ? data.routines.find((r) => r.id === w.routineId) : undefined;

  return (
    <div className="screen">
      <PageHeader title={w.name} back action={<Link to={`/entreno/historial/${w.id}/editar`} className="btn-small">Editar</Link>} />
      <p className="muted day-line">{formatDayLong(w.day)} · {startClock(w)}{routine ? ` · rutina «${routine.name}»` : ''}</p>

      <dl className={sleepMin != null ? 'strip four' : 'strip'}>
        <div><dt>Duración</dt><dd>{formatLength(durationMinutes(w) * 60)}</dd></div>
        <div><dt>Volumen</dt><dd>{formatVolume(workoutVolume(w))}</dd></div>
        <div><dt>Series</dt><dd>{sets}</dd></div>
        {sleepMin != null && <div><dt>Sueño</dt><dd>{formatSleepShort(sleepMin)}</dd></div>}
      </dl>

      {records.length > 0 && (
        <section className="panel records" aria-label="Récords">
          <div className="panel-head"><h2>🏆 {records.length === 1 ? 'Récord' : `${records.length} récords`}</h2></div>
          <ul className="plain-list">
            {records.map((r, i) => (
              <li key={i} className="record-row">
                <span className="tx-title">{data.exercise(r.exerciseId).name}</span>
                <span className="tx-sub">{describeRecord(r)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {w.exercises.map((e) => {
        const ex = data.exercise(e.exerciseId);
        const numbers = setNumbers(e.sets);
        return (
          <section key={e.id} className="panel" aria-label={ex.name}>
            <div className="panel-head">
              <span className="tx-text"><span className="tx-title">{ex.name}</span><span className="tx-sub">{describeExercise(ex)}</span></span>
            </div>
            <ol className="set-lines">
              {e.sets.map((s, i) => (
                <li key={s.id}>
                  <span className={`set-tag ${s.kind === 'drop' ? 'is-drop' : ''}`}>{s.kind === 'drop' ? 'D' : numbers[i]}</span>
                  <span className="set-value">{describeSet(ex.logType, s)}</span>
                </li>
              ))}
            </ol>
          </section>
        );
      })}

      {w.note && <p className="muted">{w.note}</p>}

      <DeleteButton undo="Entreno borrado" label="Borrar entreno" onConfirm={async () => { await trainingRepo.deleteWorkout(w.id); navigate('/entreno/historial', { replace: true }); }} />
    </div>
  );
}

import { Link, useParams } from 'react-router-dom';
import { CHART_SLOT_1, CHART_SLOT_2 } from '../../../shared/charts/colors';
import { LineChart } from '../../../shared/charts/LineChart';
import { formatDayLong, formatDayShort, parseIsoDay, toIsoDay } from '../../../shared/dates';
import { Loading, PageHeader } from '../../../shared/ui';
import { describeExercise } from '../domain/catalog';
import { roundTo100g } from '../domain/describe';
import { bestsByExercise, exerciseProgress, history } from '../domain/metrics';
import { describeSet } from '../domain/sets';
import { formatDuration, formatKg, formatKm } from '../domain/units';
import { useTrainingData } from '../hooks/useTrainingData';

/** One exercise: bests, the 1RM / heaviest-weight chart and every session. */
export function ExerciseProgress() {
  const { exerciseId = '' } = useParams();
  const data = useTrainingData();
  if (!data) return <Loading />;
  const ex = data.exercise(exerciseId);
  const done = history(data.workouts);
  const bests = bestsByExercise(done).get(exerciseId);
  const points = exerciseProgress(data.workouts, exerciseId);
  const sessions = done
    .map((w) => ({ w, sets: w.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets.filter((s) => s.done)) }))
    .filter((s) => s.sets.length > 0);

  const tiles: [string, string][] = [];
  if (bests) {
    if (ex.logType === 'weightReps') {
      tiles.push(['Mejor peso', `${formatKg(bests.weightG)} kg`], ['Mejor 1RM est.', `${formatKg(roundTo100g(bests.oneRmG))} kg`]);
    } else if (ex.logType === 'reps') tiles.push(['Más reps', String(bests.reps)]);
    else if (ex.logType === 'time') tiles.push(['Más tiempo', formatDuration(bests.seconds)]);
    else tiles.push(['Más distancia', `${formatKm(bests.meters)} km`]);
  }
  tiles.push(['Sesiones', String(sessions.length)]);

  return (
    <div className="screen">
      <PageHeader title={ex.name} back />
      <p className="muted">{describeExercise(ex)}</p>

      <dl className="strip">
        {tiles.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>

      {points.length > 0 && (
        <section className="panel" aria-label="Evolución">
          <div className="panel-head"><h2>Evolución</h2></div>
          <LineChart
            ariaLabel={`Evolución de ${ex.name}: 1RM estimado y peso máximo por sesión`}
            tableTitle="Ver los datos de cada sesión"
            formatY={(v) => formatKg(roundTo100g(v))}
            formatX={(x) => formatDayShort(toIsoDay(new Date(x)))}
            series={[
              { id: 'orm', label: '1RM estimado', color: CHART_SLOT_1, mark: 'line', points: points.map((p) => ({ x: parseIsoDay(p.day).getTime(), y: p.oneRmG })) },
              { id: 'max', label: 'Peso máximo', color: CHART_SLOT_2, mark: 'line', format: formatKg, points: points.map((p) => ({ x: parseIsoDay(p.day).getTime(), y: p.weightG })) },
            ]}
          />
          <p className="small muted">1RM estimado con la fórmula de Epley: peso × (1 + reps ÷ 30).</p>
        </section>
      )}

      <section className="panel" aria-label="Sesiones">
        <div className="panel-head"><h2>Sesiones</h2></div>
        {sessions.length === 0 ? (
          <p className="muted">Todavía no has hecho este ejercicio.</p>
        ) : (
          <ul className="plain-list">
            {sessions.map(({ w, sets }) => (
              <li key={w.id}>
                <Link to={`/entreno/historial/${w.id}`} className="plain-row">
                  <span className="tx-text">
                    <span className="tx-title day-line">{formatDayLong(w.day)}</span>
                    <span className="tx-sub">{sets.map((s) => `${s.kind === 'drop' ? 'D ' : ''}${describeSet(ex.logType, s)}`).join(' · ')}</span>
                  </span>
                  <span className="nav-chevron" aria-hidden="true">›</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

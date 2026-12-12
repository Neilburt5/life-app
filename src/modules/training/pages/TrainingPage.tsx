import { Link } from 'react-router-dom';
import { todayIso } from '../../../shared/dates';
import { Empty, Loading } from '../../../shared/ui';
import { TrainingHeader } from '../components/TrainingHeader';
import { trainingRepo } from '../data/repository';
import { describeDays, describeRoutine, move, routinesForDay } from '../domain/workout';
import { useTrainingData } from '../hooks/useTrainingData';

/** Entrenar: today's routine, the routine list and the exercise library. */
export function TrainingPage() {
  const data = useTrainingData();
  if (!data) return <Loading />;
  const { routines, custom } = data;
  const todays = routinesForDay(routines, todayIso());
  const ownCount = custom.filter((e) => !e.archived).length;

  const reorder = (index: number, delta: -1 | 1) => trainingRepo.reorderRoutines(move(routines, index, delta).map((r) => r.id));

  return (
    <div className="screen">
      <TrainingHeader action={<Link to="/entreno/rutina/nueva" className="btn-small">Nueva rutina</Link>} />

      {todays.length > 0 && (
        <section className="panel" aria-label="Hoy toca">
          <div className="panel-head"><h2>Hoy toca</h2></div>
          <ul className="plain-list">
            {todays.map((r) => (
              <li key={r.id}>
                <Link to={`/entreno/rutina/${r.id}`} className="plain-row">
                  <span className="tx-text"><span className="tx-title">{r.name}</span><span className="tx-sub">{describeRoutine(r)}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {routines.length === 0 ? (
        <Empty text="Crea tu primera rutina: elige los ejercicios, las series objetivo, el descanso y los días que toca." to="/entreno/rutina/nueva" cta="Crear rutina" />
      ) : (
        <section className="panel" aria-label="Rutinas">
          <div className="panel-head"><h2>Rutinas</h2></div>
          <ul className="routine-list">
            {routines.map((r, i) => (
              <li key={r.id} className="routine-row">
                <Link to={`/entreno/rutina/${r.id}`} className="routine-main">
                  <span className="tx-title">{r.name}</span>
                  <span className="tx-sub">{describeDays(r.days)} · {describeRoutine(r)}</span>
                </Link>
                <div className="reorder">
                  <button type="button" className="icon-btn" disabled={i === 0} onClick={() => reorder(i, -1)} aria-label={`Subir ${r.name}`}>↑</button>
                  <button type="button" className="icon-btn" disabled={i === routines.length - 1} onClick={() => reorder(i, 1)} aria-label={`Bajar ${r.name}`}>↓</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ul className="nav-list">
        <li>
          <Link to="/entreno/ejercicios" className="nav-row">
            <span className="tx-text">
              <span className="tx-title">Ejercicios</span>
              <span className="tx-sub">Biblioteca{ownCount > 0 ? ` y ${ownCount} ${ownCount === 1 ? 'propio' : 'propios'}` : ''}</span>
            </span>
            <span className="nav-chevron" aria-hidden="true">›</span>
          </Link>
        </li>
      </ul>
    </div>
  );
}

import { Link, useNavigate } from 'react-router-dom';
import { todayIso } from '../../../shared/dates';
import { Empty, Loading } from '../../../shared/ui';
import { useNow } from '../../../shared/useNow';
import { TrainingHeader } from '../components/TrainingHeader';
import { trainingRepo } from '../data/repository';
import { workoutSeconds } from '../domain/metrics';
import { formatDuration } from '../domain/units';
import { describeDays, describeRoutine, move, routinesForDay } from '../domain/workout';
import { useTrainingData } from '../hooks/useTrainingData';

/** Entrenar: today's routine, the routine list and the exercise library. */
export function TrainingPage() {
  const data = useTrainingData();
  const navigate = useNavigate();
  const now = useNow(1000, !!data?.active);
  if (!data) return <Loading />;
  const { routines, custom, active } = data;
  const start = async (routineId: string | null) => {
    await trainingRepo.startWorkout(routineId);
    navigate('/entreno/en-curso');
  };
  /** Today's routine gets the strong button; the rest of the list a quiet one, so only one call to action stands out. */
  const startButton = (routineId: string, quiet = false) => !active && <button type="button" className={quiet ? 'btn-small quiet' : 'btn-small'} onClick={() => start(routineId)}>Empezar</button>;
  const todays = routinesForDay(routines, todayIso());
  const ownCount = custom.filter((e) => !e.archived).length;

  const reorder = (index: number, delta: -1 | 1) => trainingRepo.reorderRoutines(move(routines, index, delta).map((r) => r.id));

  return (
    <div className="screen">
      <TrainingHeader action={<Link to="/entreno/rutina/nueva" className="btn-small">Nueva rutina</Link>} />

      {active ? (
        <Link to="/entreno/en-curso" className="live-banner">
          <span className="tx-text"><span className="tx-title">Entreno en curso · {active.name}</span><span className="tx-sub">{formatDuration(workoutSeconds(active, now))}</span></span>
          <span className="btn-small">Continuar</span>
        </Link>
      ) : (
        <button type="button" className="btn btn-secondary" onClick={() => start(null)}>Empezar entreno vacío</button>
      )}

      {todays.length > 0 && (
        <section className="panel" aria-label="Hoy toca">
          <div className="panel-head"><h2>Hoy toca</h2></div>
          <ul className="plain-list">
            {todays.map((r) => (
              <li key={r.id}>
                <div className="routine-row">
                  <Link to={`/entreno/rutina/${r.id}`} className="routine-main"><span className="tx-title">{r.name}</span><span className="tx-sub">{describeRoutine(r)}</span></Link>
                  {startButton(r.id)}
                </div>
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
                  <span className="tx-sub">{describeDays(r.days)}</span>
                  <span className="tx-sub">{describeRoutine(r)}</span>
                </Link>
                {startButton(r.id, true)}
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

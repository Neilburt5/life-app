import { Link, useNavigate } from 'react-router-dom';
import { daysBetween, formatDayShort } from '../../../shared/dates';
import { useNow } from '../../../shared/useNow';
import { trainingRepo } from '../data/repository';
import { history, workoutSeconds, workoutVolume } from '../domain/metrics';
import { formatDuration, formatVolume } from '../domain/units';
import { describeRoutine, routinesForDay } from '../domain/workout';
import { useTrainingData } from '../hooks/useTrainingData';

/** Hoy: the workout in progress, else today's planned routines, else the last workout. */
export function TodayTrainingCard({ today }: { today: string }) {
  const data = useTrainingData();
  const navigate = useNavigate();
  const now = useNow(1000, !!data?.active);
  if (!data) return null;
  const { active } = data;
  const planned = routinesForDay(data.routines, today);
  const last = history(data.workouts)[0];
  if (!active && planned.length === 0 && !last) return null;

  const start = async (routineId: string) => {
    await trainingRepo.startWorkout(routineId);
    navigate('/entreno/en-curso');
  };

  if (active) {
    return (
      <Link to="/entreno/en-curso" className="live-banner" aria-label="Entreno en curso">
        <span className="tx-text">
          <span className="tx-title">Entreno en curso · {active.name}</span>
          <span className="tx-sub">{formatDuration(workoutSeconds(active, now))}</span>
        </span>
        <span className="btn-small">Continuar</span>
      </Link>
    );
  }

  const ago = last ? daysBetween(last.day, today) : 0;
  return (
    <section className="panel today-card" aria-label="Entreno">
      <div className="panel-head">
        <h2>{planned.length > 0 ? 'Hoy toca entrenar' : 'Entreno'}</h2>
        <Link to="/entreno" className="nav-chevron" aria-label="Ir a Entreno">›</Link>
      </div>
      {planned.length > 0 && (
        <ul className="plain-list">
          {planned.map((r) => (
            <li key={r.id} className="routine-row">
              <span className="routine-main"><span className="tx-title">{r.name}</span><span className="tx-sub">{describeRoutine(r)}</span></span>
              <button type="button" className="btn-small" onClick={() => start(r.id)}>Empezar</button>
            </li>
          ))}
        </ul>
      )}
      {last && (
        <Link to={`/entreno/historial/${last.id}`} className="small muted today-last">
          Último: {last.name} · {ago === 0 ? 'hoy' : ago === 1 ? 'ayer' : `hace ${ago} días`} ({formatDayShort(last.day)}) · {formatVolume(workoutVolume(last))}
        </Link>
      )}
    </section>
  );
}

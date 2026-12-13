import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { formatDayLong, formatMonth, monthKey } from '../../../shared/dates';
import { Empty, Loading } from '../../../shared/ui';
import { TrainingHeader } from '../components/TrainingHeader';
import { history, recordsByWorkout, workoutVolume } from '../domain/metrics';
import type { Workout } from '../domain/types';
import { formatLength, formatVolume } from '../domain/units';
import { durationMinutes } from '../domain/workout';
import { useTrainingData } from '../hooks/useTrainingData';
import { joinParts } from '../../../shared/text';

/** Finished workouts by month, newest first, with their records count. */
export function HistoryPage() {
  const data = useTrainingData();
  const records = useMemo(() => (data ? recordsByWorkout(data.workouts, (id) => data.exercise(id).logType) : new Map()), [data]);
  if (!data) return <Loading />;

  const months = new Map<string, Workout[]>();
  for (const w of history(data.workouts)) {
    const key = monthKey(w.day);
    months.set(key, [...(months.get(key) ?? []), w]);
  }

  return (
    <div className="screen">
      <TrainingHeader />
      {months.size === 0 ? (
        <Empty text="Aquí verás tus entrenos terminados, con su duración, volumen y récords." to="/entreno" cta="Ir a Entrenar" />
      ) : (
        [...months].map(([key, workouts]) => (
          <section key={key} className="day-group" aria-label={formatMonth(key)}>
            <h2 className="day-title">{formatMonth(key)} · {workouts.length} {workouts.length === 1 ? 'entreno' : 'entrenos'}</h2>
            <ul className="tx-list">
              {workouts.map((w) => {
                const n = records.get(w.id)?.length ?? 0;
                return (
                  <li key={w.id}>
                    <Link to={`/entreno/historial/${w.id}`} className="tx-row">
                      <span className="tx-text">
                        <span className="tx-title">{w.name}</span>
                        <span className="tx-sub">{joinParts(formatDayLong(w.day), formatLength(durationMinutes(w) * 60), formatVolume(workoutVolume(w)))}</span>
                      </span>
                      {n > 0 && <span className="badge" aria-label={`${n} récords`}>🏆 {n}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

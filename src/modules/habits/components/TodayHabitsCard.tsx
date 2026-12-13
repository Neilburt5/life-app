import { Link } from 'react-router-dom';
import type { IsoDay } from '../../../shared/dates';
import { isDone, isDueOn, sortByTime } from '../domain/schedule';
import { useHabitsData } from '../hooks/useHabitsData';
import { HabitRow } from './HabitRow';

/** Hoy: every habit due today, done and pending, by time; markable here. */
export function TodayHabitsCard({ today }: { today: IsoDay }) {
  const data = useHabitsData();
  if (!data) return null;
  const active = data.habits.filter((h) => !h.archived);
  if (active.length === 0) {
    return (
      <div className="empty">
        <p>Crea tus hábitos y márcalos aquí cada día.</p>
        <Link className="btn btn-secondary" to="/habitos/nuevo">Crear hábito</Link>
      </div>
    );
  }
  const due = sortByTime(active.filter((h) => isDueOn(h, data.valuesOf(h.id), today)));
  const done = due.filter((h) => isDone(h, data.valuesOf(h.id).get(today))).length;

  return (
    <section className="panel" aria-label="Hábitos de hoy">
      <div className="panel-head">
        <h2>Hábitos</h2>
        <Link to="/habitos" className="link-quiet">{due.length > 0 ? `${done} de ${due.length} hechos` : 'Ver todos'}</Link>
      </div>
      {due.length === 0 ? (
        <p className="muted">Hoy no te toca ningún hábito.</p>
      ) : (
        <>
          {done === due.length && <p className="notice">¡Todo hecho hoy!</p>}
          <ul className="habit-list">
            {due.map((h) => <HabitRow key={h.id} habit={h} values={data.valuesOf(h.id)} day={today} today={today} auto={data.isAuto(h, today)} sourceDone={data.sourceSaysDone(h, today)} />)}
          </ul>
        </>
      )}
    </section>
  );
}

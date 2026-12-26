import { Link } from 'react-router-dom';
import { todayIso } from '../../../shared/dates';
import { Empty, Loading, PageHeader } from '../../../shared/ui';
import { HabitRow } from '../components/HabitRow';
import { isDueOn, sortByTime } from '../domain/schedule';
import { useHabitsData } from '../hooks/useHabitsData';

export function HabitsPage() {
  const data = useHabitsData();
  if (!data) return <Loading />;
  const today = todayIso();
  const active = sortByTime(data.habits.filter((h) => !h.archived));
  const due = active.filter((h) => isDueOn(h, data.valuesOf(h.id), today));
  const others = active.filter((h) => !due.includes(h));
  const archived = data.habits.filter((h) => h.archived).length;

  return (
    <div className="screen screen-wide">
      <PageHeader title="Hábitos" action={<Link to="/habitos/nuevo" className="btn-small">Nuevo</Link>} />

      {active.length === 0 ? (
        <Empty text="Crea tu primer hábito: beber agua, leer 10 minutos, estirar, estudiar chino…" to="/habitos/nuevo" cta="Crear hábito" />
      ) : (
        <div className={others.length > 0 ? 'hub-cols' : 'stack'}>
          <section className="panel" aria-label="Hoy">
            <div className="panel-head"><h2>Hoy</h2></div>
            {due.length === 0 ? (
              <p className="muted">Hoy no te toca ningún hábito.</p>
            ) : (
              <ul className="habit-list">
                {due.map((h) => <HabitRow key={h.id} habit={h} values={data.valuesOf(h.id)} day={today} today={today} auto={data.isAuto(h, today)} sourceDone={data.sourceSaysDone(h, today)} />)}
              </ul>
            )}
          </section>

          {others.length > 0 && (
            <section className="panel" aria-label="Otros días">
              <div className="panel-head"><h2>Otros días</h2></div>
              <ul className="habit-list">
                {others.map((h) => <HabitRow key={h.id} habit={h} values={data.valuesOf(h.id)} day={today} today={today} showControl={false} />)}
              </ul>
            </section>
          )}
        </div>
      )}

      {archived > 0 && (
        <Link to="/habitos/archivados" className="link-quiet">Archivados ({archived})</Link>
      )}
    </div>
  );
}

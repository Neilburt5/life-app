import { todayIso } from '../../../shared/dates';
import { Empty, Loading, PageHeader } from '../../../shared/ui';
import { HabitRow } from '../components/HabitRow';
import { sortByTime } from '../domain/schedule';
import { useHabitsData } from '../hooks/useHabitsData';

export function ArchivedHabits() {
  const data = useHabitsData();
  if (!data) return <Loading />;
  const today = todayIso();
  const archived = sortByTime(data.habits.filter((h) => h.archived));
  return (
    <div className="screen">
      <PageHeader title="Archivados" back />
      {archived.length === 0 ? (
        <Empty text="No tienes hábitos archivados." />
      ) : (
        <section className="panel">
          <p className="muted small">Conservan su historial. Entra en uno para recuperarlo o borrarlo.</p>
          <ul className="habit-list">
            {archived.map((h) => <HabitRow key={h.id} habit={h} values={data.valuesOf(h.id)} day={today} today={today} showControl={false} />)}
          </ul>
        </section>
      )}
    </div>
  );
}

import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { formatDayLong, todayIso } from '../../../shared/dates';
import { Loading, PageHeader } from '../../../shared/ui';
import { HabitCalendar } from '../components/HabitCalendar';
import { HabitControl } from '../components/HabitControl';
import { HabitIcon } from '../components/HabitIcon';
import { daysLabel, describeFrequency, describeLimit, describeProgress, describeReminder, describeSource } from '../domain/describe';
import { expectedTime } from '../domain/schedule';
import { completionRate, streaks } from '../domain/stats';
import { useHabitsData } from '../hooks/useHabitsData';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../../data/db';

export function HabitDetail() {
  const { id } = useParams();
  const data = useHabitsData();
  const today = todayIso();
  const [selected, setSelected] = useState(today);
  const routineName = useLiveQuery(async () => {
    const src = data?.habits.find((h) => h.id === id)?.source;
    return src?.type === 'training' && src.routineId ? ((await db.routines.get(src.routineId))?.name ?? null) : null;
  }, [data, id]);
  if (!data) return <Loading />;
  const habit = data.habits.find((h) => h.id === id);
  if (!habit) return <div className="screen"><PageHeader title="Hábito" back /><p className="muted">Este hábito ya no existe.</p></div>;

  const values = data.valuesOf(habit.id);
  const s = streaks(habit, values, today);
  const rate = completionRate(habit, values, today);
  const time = expectedTime(habit);
  const selectedValue = values.get(selected);
  const selectedAuto = data.isAuto(habit, selected);

  return (
    <div className="screen">
      <PageHeader title={habit.name} back action={<Link to={`/habitos/${habit.id}/editar`} className="btn-small">Editar</Link>} />

      <div className="habit-summary">
        <HabitIcon icon={habit.icon} color={habit.color} />
        <p className="muted">
          {describeFrequency(habit.frequency)} · {time ?? 'Cuando quieras'}
          {habit.kind === 'count' && ` · ${habit.target} ${habit.unit}`.trimEnd()}
          {habit.kind === 'limit' && ` · ${describeLimit(habit)}`}
          {habit.archived && ' · Archivado'}
        </p>
      </div>

      {habit.source && (
        <p className="muted small">
          Se marca solo: <strong>{describeSource(habit.source, routineName ?? undefined)}</strong>. Si lo desmarcas a mano, ese día ya no se marca solo.
        </p>
      )}

      <dl className="strip">
        <div><dt>Racha actual</dt><dd className="money">{daysLabel(s.current)}</dd></div>
        <div><dt>Mejor racha</dt><dd className="money">{daysLabel(s.best)}</dd></div>
        <div><dt>Últimos 30 días</dt><dd className="money">{rate === null ? '—' : `${Math.round(rate * 100)} %`}</dd></div>
      </dl>

      <section className="panel day-editor" aria-label="Día elegido">
        <div>
          <span className="day-title">{selected === today ? 'Hoy' : formatDayLong(selected)}</span>
          <span className="tx-sub">{describeProgress(habit, selectedValue)}{selectedAuto && ' · Automático'}</span>
        </div>
        <HabitControl key={selected} habit={habit} day={selected} value={selectedValue} sourceDone={data.sourceSaysDone(habit, selected)} />
      </section>
      <p className="muted small">
        {habit.kind === 'limit'
          ? 'Toca un día del calendario para apuntarlo o corregirlo. ✕: te pasaste del límite. Borde gris: sin apuntar.'
          : 'Toca un día del calendario para marcarlo o corregirlo.'}
      </p>

      <HabitCalendar habit={habit} values={values} today={today} selected={selected} onSelect={setSelected} />

      {habit.reminders.length > 0 && (
        <section className="panel">
          <div className="panel-head"><h2>Recordatorios</h2></div>
          <ul className="plain-list">
            {habit.reminders.map((r) => <li key={r.id} className="plain-row">{describeReminder(r)}</li>)}
          </ul>
        </section>
      )}
    </div>
  );
}

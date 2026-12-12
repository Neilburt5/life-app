import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useSearchParams } from 'react-router-dom';
import { db } from '../../../data/db';
import { BlobImage } from '../../../shared/BlobImage';
import { isIsoDay, todayIso } from '../../../shared/dates';
import { DaySwitcher, Loading } from '../../../shared/ui';
import { TrainingHeader } from '../components/TrainingHeader';
import { MEAL_LABELS, sortMeals } from '../domain/media';

/** Meals of one day (today by default; ?dia=YYYY-MM-DD). */
export function MealsPage() {
  const [params, setParams] = useSearchParams();
  const today = todayIso();
  const wanted = params.get('dia');
  const day = wanted && isIsoDay(wanted) && wanted <= today ? wanted : today;
  const meals = useLiveQuery(() => db.meals.where('day').equals(day).toArray(), [day]);
  const setDay = (d: string) => setParams(d === today ? {} : { dia: d }, { replace: true });
  const addTo = `/entreno/comida/nueva?dia=${day}`;

  return (
    <div className="screen">
      <TrainingHeader action={<Link to={addTo} className="btn-small">Añadir</Link>} />
      <DaySwitcher day={day} onChange={setDay} max={today} />
      {!meals ? (
        <Loading />
      ) : meals.length === 0 ? (
        <div className="empty">
          <p>{day === today ? 'Aún no has apuntado nada hoy.' : 'Ese día no apuntaste comidas.'} Apunta qué comes y a qué hora; si quieres, con una foto.</p>
          <Link className="btn btn-secondary" to={addTo}>Añadir comida</Link>
        </div>
      ) : (
        <ul className="nav-list meal-list">
          {sortMeals(meals).map((m) => (
            <li key={m.id}>
              <Link to={`/entreno/comida/${m.id}`} className="nav-row meal-row">
                {m.photo && <BlobImage blob={m.photo} alt="" className="meal-thumb" />}
                <span className="tx-text">
                  <span className="tx-sub">{MEAL_LABELS[m.type]}{m.time ? ` · ${m.time}` : ''}</span>
                  <span className="meal-text">{m.text || 'Foto'}</span>
                </span>
                <span className="nav-chevron" aria-hidden="true">›</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

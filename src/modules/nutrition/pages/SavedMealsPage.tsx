import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { db } from '../../../data/db';
import { formatDayLong, isIsoDay, todayIso } from '../../../shared/dates';
import { joinParts } from '../../../shared/text';
import { Loading, PageHeader } from '../../../shared/ui';
import { MEAL_LABELS } from '../../training/domain/media';
import { nutritionRepo, sortSavedMeals } from '../data/repository';
import { mealNumbers } from '../domain/format';

const clockNow = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** Mis comidas: one tap adds a usual meal to the day (?dia=, today by default); tap the name to edit it. */
export function SavedMealsPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const today = todayIso();
  const wanted = params.get('dia');
  const day = wanted && isIsoDay(wanted) && wanted <= today ? wanted : today;
  const saved = useLiveQuery(() => db.savedMeals.toArray());
  const [adding, setAdding] = useState<string | null>(null);

  const add = async (id: string) => {
    setAdding(id);
    try {
      await nutritionRepo.logSavedMeal(id, day, day === today ? clockNow() : null);
      navigate(-1);
    } finally {
      setAdding(null);
    }
  };

  return (
    <div className="screen">
      <PageHeader title="Mis comidas" back action={<Link to="/entreno/mis-comidas/nueva" className="btn-small">Nueva</Link>} />
      <p className="muted">{day === today ? 'Toca «Añadir» y se apunta hoy, a esta hora.' : `Toca «Añadir» y se apunta el ${formatDayLong(day)}.`}</p>
      {!saved ? (
        <Loading />
      ) : saved.length === 0 ? (
        <div className="empty">
          <p>Guarda aquí lo que comes a menudo, con sus kcal y su proteína, y apúntalo con un toque. También puedes abrir una comida ya apuntada y tocar «Guardar como habitual».</p>
          <Link className="btn btn-secondary" to="/entreno/mis-comidas/nueva">Crear comida habitual</Link>
        </div>
      ) : (
        <ul className="nav-list">
          {sortSavedMeals(saved).map((m) => (
            <li key={m.id} className="saved-row">
              <Link to={`/entreno/mis-comidas/${m.id}`} className="tx-text saved-main">
                <span className="tx-title">{m.name}</span>
                <span className="tx-sub">{joinParts(m.type && MEAL_LABELS[m.type], ...mealNumbers(m)) || 'Sin kcal'}</span>
              </Link>
              <button type="button" className="btn-small" disabled={adding !== null} onClick={() => void add(m.id)} aria-label={`Añadir ${m.name}`}>
                {adding === m.id ? 'Añadiendo…' : 'Añadir'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

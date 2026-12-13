import { Link } from 'react-router-dom';
import type { IsoDay } from '../../../shared/dates';
import { useNutritionDay } from '../hooks/useNutrition';
import { NutritionBars } from './NutritionBars';

/** Hoy: kcal and protein so far, shown once there is a goal or a meal with kcal today. */
export function TodayNutritionCard({ today }: { today: IsoDay }) {
  const data = useNutritionDay(today);
  if (!data || (!data.goal?.kcal && !data.goal?.proteinG && data.totals.mealsWithKcal === 0)) return null;
  return (
    <section className="panel today-card" aria-label="Kcal y proteína de hoy">
      <div className="panel-head">
        <h2>Comidas</h2>
        <Link to="/entreno/comidas" className="nav-chevron" aria-label="Ir a Comidas">›</Link>
      </div>
      <NutritionBars totals={data.totals} goal={data.goal} />
      {data.complete && <p className="muted small">✓ Día completo</p>}
    </section>
  );
}

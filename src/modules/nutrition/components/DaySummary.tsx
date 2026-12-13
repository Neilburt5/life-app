import { Link } from 'react-router-dom';
import type { IsoDay } from '../../../shared/dates';
import { nutritionRepo } from '../data/repository';
import { useNutritionDay } from '../hooks/useNutrition';
import { NutritionBars } from './NutritionBars';

/** Top of Comidas: the day's kcal and protein against the goals, and the "Día completo" mark. */
export function DaySummary({ day }: { day: IsoDay }) {
  const data = useNutritionDay(day);
  if (!data) return null;
  const { totals, goal, complete } = data;
  const missingKcal = totals.meals - totals.mealsWithKcal;
  return (
    <section className="panel stack" aria-label="Resumen del día">
      <div className="panel-head">
        <h2>Kcal y proteína</h2>
        <Link to="/entreno/nutricion" className="link-quiet">{goal?.kcal ? 'Gasto y objetivo' : 'Poner objetivo'}</Link>
      </div>
      <NutritionBars totals={totals} goal={goal} />
      {missingKcal > 0 && <p className="muted small">{missingKcal === 1 ? 'Una comida no tiene kcal' : `${missingKcal} comidas no tienen kcal`}: no suman.</p>}
      <button type="button" className="btn btn-secondary day-complete" aria-pressed={complete}
        onClick={() => void nutritionRepo.setDayComplete(day, !complete)}>
        {complete ? '✓ Día completo' : 'Marcar día completo'}
      </button>
      <p className="muted small">{complete
        ? 'Este día cuenta para calcular tu gasto. Tócalo otra vez si te falta algo por apuntar.'
        : 'Márcalo cuando hayas apuntado todo lo que comiste: solo los días completos cuentan para calcular tu gasto.'}</p>
    </section>
  );
}

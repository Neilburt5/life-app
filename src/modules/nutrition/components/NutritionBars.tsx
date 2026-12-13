import { formatKcal } from '../domain/format';
import { dayProgress, type DayTotals, type Progress } from '../domain/totals';
import type { NutritionGoal } from '../domain/types';

const n = (v: number) => v.toLocaleString('es-ES');

function Row({ label, done, unit, p }: { label: string; done: number; unit: string; p: Progress | null }) {
  return (
    <li>
      <div className="bar-head">
        <span className="bar-label">{label}</span>
        <span className="nutri-value">{n(done)}{p ? ` / ${n(p.goal)}` : ''} {unit}</span>
      </div>
      {p && (
        <>
          <div className="bar-track" aria-hidden="true"><div className="bar-fill" style={{ width: `${p.fraction * 100}%` }} /></div>
          {/* Over the goal is said in words, not red: red is only for money. */}
          <span className="bar-meta">{p.over > 0 ? `${n(p.over)} ${unit} por encima del objetivo` : p.left > 0 ? `Faltan ${n(p.left)} ${unit}` : 'Objetivo cumplido'}</span>
        </>
      )}
    </li>
  );
}

/** Kcal and protein of a day, with bars towards the goals when there are goals. */
export function NutritionBars({ totals, goal }: { totals: DayTotals; goal: NutritionGoal | null }) {
  const p = dayProgress(totals, goal);
  return (
    <ul className="bars nutri-bars" aria-label={`Hoy llevas ${formatKcal(totals.kcal)} y ${totals.proteinG} g de proteína`}>
      <Row label="Kcal" done={totals.kcal} unit="kcal" p={p.kcal} />
      <Row label="Proteína" done={totals.proteinG} unit="g" p={p.protein} />
    </ul>
  );
}

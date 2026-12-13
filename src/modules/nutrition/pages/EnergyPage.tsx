import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../../data/db';
import { CHART_SLOT_1 } from '../../../shared/charts/colors';
import { LineChart } from '../../../shared/charts/LineChart';
import { addDays, formatDayShort, parseIsoDay, todayIso, toIsoDay } from '../../../shared/dates';
import { Chips, Errors, Field, Loading, PageHeader, Segmented } from '../../../shared/ui';
import { nutritionRepo } from '../data/repository';
import { formatKcal, parseWhole } from '../domain/format';
import { formatPace, PACES, WEIGHT_GOAL_LABELS } from '../domain/labels';
import {
  completeDayKcal, estimateHistory, estimateOn, MIN_COMPLETE_DAYS, MIN_SUGGESTED_KCAL, MIN_WEIGHINS_PER_WEEK, suggestedKcal, type EstimateResult,
} from '../domain/maintenance';
import { kcalByDay } from '../domain/totals';
import { GOAL_ID, type NutritionGoal, type WeightGoal } from '../domain/types';
import { validateGoal } from '../domain/validation';

const n = (v: number) => v.toLocaleString('es-ES');
/** '−0,4 kg/semana' */
const signedKgWeek = (g: number) => `${g > 0 ? '+' : g < 0 ? '−' : ''}${(Math.abs(g) / 1000).toLocaleString('es-ES', { maximumFractionDigits: 2 })} kg/semana`;

/** Entreno → Comidas → Gasto y objetivo: maintenance estimate, its history, weight goal and daily goals. */
export function EnergyPage() {
  const today = todayIso();
  const data = useLiveQuery(async () => {
    const [meals, days, weights, goal] = await Promise.all([
      db.meals.toArray(), db.nutritionDays.toArray(), db.bodyWeights.toArray(), db.nutritionSettings.get(GOAL_ID),
    ]);
    const complete = completeDayKcal(days.filter((d) => d.complete).map((d) => d.day), kcalByDay(meals));
    const weighIns = weights.map((w) => ({ day: w.day, grams: w.grams }));
    return {
      estimate: estimateOn(today, complete, weighIns),
      history: estimateHistory(addDays(today, -89), today, complete, weighIns),
      goal: goal ?? null,
    };
  }, [today]);
  if (!data) return <Loading />;
  return (
    <div className="screen">
      <PageHeader title="Gasto y objetivo" back />
      <EstimatePanel e={data.estimate} />
      {data.history.length >= 2 && (
        <section className="panel" aria-label="Evolución del gasto estimado">
          <div className="panel-head"><h2>Cómo ha ido cambiando</h2></div>
          <LineChart
            ariaLabel="Gasto estimado de cada día, últimos 90 días"
            tableTitle="Ver datos"
            formatY={(v) => n(Math.round(v))}
            formatX={(x) => formatDayShort(toIsoDay(new Date(x)))}
            series={[{
              id: 'tdee', label: 'Gasto estimado', color: CHART_SLOT_1, mark: 'line', format: (v) => formatKcal(Math.round(v)),
              points: data.history.map((h) => ({ x: parseIsoDay(h.day).getTime(), y: h.maintenance })),
            }]}
          />
        </section>
      )}
      <GoalPanel key={data.goal?.updatedAt ?? 'none'} goal={data.goal} maintenance={data.estimate.ok ? data.estimate.maintenance : null} />
    </div>
  );
}

function EstimatePanel({ e }: { e: EstimateResult }) {
  if (!e.ok) {
    const shortWeeks = e.weighInsPerWeek.filter((w) => w < MIN_WEIGHINS_PER_WEEK).length;
    return (
      <section className="panel stack" aria-label="Gasto estimado">
        <h2>Gasto estimado</h2>
        <p>Aún no hay datos suficientes para un número fiable.</p>
        <ul className="checklist">
          <li className={e.daysMissing === 0 ? 'is-done' : ''}>
            {e.daysMissing === 0
              ? `${e.completeDays} días completos en las últimas 3 semanas.`
              : `Faltan ${e.daysMissing} ${e.daysMissing === 1 ? 'día completo' : 'días completos'} (llevas ${e.completeDays} de ${MIN_COMPLETE_DAYS} en las últimas 3 semanas).`}
          </li>
          <li className={e.needsWeighIns ? '' : 'is-done'}>
            {e.needsWeighIns
              ? `Pésate al menos ${MIN_WEIGHINS_PER_WEEK} veces por semana: ${shortWeeks === 1 ? 'una semana se queda corta' : `${shortWeeks} semanas se quedan cortas`} (pesajes por semana: ${e.weighInsPerWeek.join(', ')}).`
              : 'Pesajes suficientes.'}
          </li>
        </ul>
        <p className="muted small">Un día cuenta cuando lo marcas como «Día completo» en Comidas. El peso se apunta en Entreno → Progreso.</p>
      </section>
    );
  }
  return (
    <section className="hero compact" aria-label="Gasto estimado">
      <span className="hero-label">Gasto estimado (mantenimiento)</span>
      <span className="hero-amount">{n(e.maintenance)} <small>kcal/día</small></span>
      <dl className="hero-split">
        <div><dt>Tendencia</dt><dd>{signedKgWeek(e.trendPerWeekG)}</dd></div>
        <div><dt>Comes de media</dt><dd>{formatKcal(e.avgKcal)}</dd></div>
        <div><dt>Días completos</dt><dd>{e.completeDays} de 21</dd></div>
      </dl>
    </section>
  );
}

function GoalPanel({ goal, maintenance }: { goal: NutritionGoal | null; maintenance: number | null }) {
  const [weightGoal, setWeightGoal] = useState<WeightGoal>(goal?.weightGoal ?? 'keep');
  const [paceG, setPaceG] = useState<number>(goal?.weightGoal && goal.weightGoal !== 'keep' ? goal.paceG : 500);
  const [kcal, setKcal] = useState(goal?.kcal != null ? String(goal.kcal) : '');
  const [protein, setProtein] = useState(goal?.proteinG != null ? String(goal.proteinG) : '');
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);

  const pace = weightGoal === 'keep' ? 0 : PACES[weightGoal].includes(paceG) ? paceG : PACES[weightGoal][0];
  const suggestion = maintenance === null ? null : suggestedKcal(maintenance, weightGoal, pace);

  const save = async (kcalText = kcal) => {
    const draft = { kcal: parseWhole(kcalText), proteinG: parseWhole(protein), weightGoal, paceG: pace };
    const found = validateGoal(draft);
    setErrors(found);
    if (found.length > 0) return;
    await nutritionRepo.saveGoal(draft);
    setSaved(true);
  };

  return (
    <section className="panel stack" aria-label="Objetivo">
      <h2>Objetivo</h2>
      <Segmented<WeightGoal> label="Meta de peso" value={weightGoal} onChange={(v) => { setWeightGoal(v); setSaved(false); }}
        choices={(['lose', 'keep', 'gain'] as const).map((g) => ({ value: g, label: WEIGHT_GOAL_LABELS[g] }))} />
      {weightGoal !== 'keep' && (
        <Chips<string> label="Ritmo" value={String(pace)} onChange={(v) => { setPaceG(Number(v)); setSaved(false); }}
          choices={PACES[weightGoal].map((p) => ({ value: String(p), label: formatPace(p) }))} />
      )}
      {suggestion === null ? (
        <p className="muted">Cuando haya gasto estimado, aquí verás las kcal diarias para tu meta.</p>
      ) : (
        <div className="suggestion">
          <p><strong>{formatKcal(suggestion)}</strong> al día para {weightGoal === 'keep' ? 'mantener tu peso' : `${WEIGHT_GOAL_LABELS[weightGoal].toLowerCase()} ${formatPace(pace)}`}.</p>
          {suggestion === MIN_SUGGESTED_KCAL && <p className="muted small">No se sugiere menos de {formatKcal(MIN_SUGGESTED_KCAL)}. Si quieres bajar de ahí, consúltalo con un profesional.</p>}
          <button type="button" className="btn btn-secondary" onClick={() => { setKcal(String(suggestion)); void save(String(suggestion)); }}>
            Usar {formatKcal(suggestion)} como objetivo
          </button>
        </div>
      )}
      <div className="field-row two">
        <Field label="Kcal al día">
          <input type="text" inputMode="numeric" pattern="[0-9]*" value={kcal} placeholder="2200" onChange={(e) => { setKcal(e.target.value); setSaved(false); }} />
        </Field>
        <Field label="Proteína al día, g">
          <input type="text" inputMode="numeric" pattern="[0-9]*" value={protein} placeholder="140" onChange={(e) => { setProtein(e.target.value); setSaved(false); }} />
        </Field>
      </div>
      <Errors errors={errors} />
      <button type="button" className="btn btn-primary" onClick={() => void save()}>Guardar objetivo</button>
      {saved && <p className="notice" role="status">Objetivo guardado.</p>}
      <p className="muted small">Deja una casilla vacía si no quieres objetivo para eso. La estimación es orientativa: se basa solo en lo que apuntas y en tu peso.</p>
    </section>
  );
}


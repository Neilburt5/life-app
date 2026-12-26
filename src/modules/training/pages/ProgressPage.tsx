import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CHART_SLOT_1, CHART_SLOT_2 } from '../../../shared/charts/colors';
import { LineChart } from '../../../shared/charts/LineChart';
import { addDays, formatDayLong, formatDayShort, parseIsoDay, todayIso, toIsoDay } from '../../../shared/dates';
import { Chips, DeleteButton, Errors, Field, Loading } from '../../../shared/ui';
import { UnitInput } from '../components/SetInputs';
import { PhotosPanel } from '../components/PhotosPanel';
import { TrainingHeader } from '../components/TrainingHeader';
import { trainingRepo } from '../data/repository';
import { describeExercise } from '../domain/catalog';
import { bodyWeightSeries, exercisesWithHistory, weightSummary } from '../domain/metrics';
import { formatKg } from '../domain/units';
import { validateBodyWeight } from '../domain/validation';
import { useTrainingData, type TrainingData } from '../hooks/useTrainingData';
import { joinParts } from '../../../shared/text';
import { EnergyLink } from '../../nutrition/components/EnergyLink';

type Range = '3m' | '1y' | 'all';
const RANGE_DAYS: Record<Range, number | null> = { '3m': 91, '1y': 365, all: null };

export function ProgressPage() {
  const data = useTrainingData();
  if (!data) return <Loading />;
  const exercises = exercisesWithHistory(data.workouts);
  return (
    <div className="screen">
      <TrainingHeader />
      <BodyWeightPanel data={data} />
      <EnergyLink />
      <PhotosPanel />
      <section className="panel" aria-label="Ejercicios">
        <div className="panel-head"><h2>Ejercicios</h2></div>
        {exercises.length === 0 ? (
          <p className="muted">Cuando termines entrenos, aquí verás la evolución de cada ejercicio.</p>
        ) : (
          <ul className="plain-list">
            {exercises.map((e) => {
              const ex = data.exercise(e.exerciseId);
              return (
                <li key={e.exerciseId}>
                  <Link to={`/entreno/progreso/${e.exerciseId}`} className="plain-row">
                    <span className="tx-text">
                      <span className="tx-title">{ex.name}</span>
                      <span className="tx-sub">{joinParts(describeExercise(ex), `${e.sessions} ${e.sessions === 1 ? 'sesión' : 'sesiones'}`, `última ${formatDayShort(e.lastDay)}`)}</span>
                    </span>
                    <span className="nav-chevron" aria-hidden="true">›</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function BodyWeightPanel({ data }: { data: TrainingData }) {
  const today = todayIso();
  const [day, setDay] = useState(today);
  const existing = data.bodyWeights.find((b) => b.day === day);
  const [grams, setGrams] = useState<number | null>(existing?.grams ?? null);
  const [shownDay, setShownDay] = useState(day);
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [range, setRange] = useState<Range>('3m');

  // Choosing another day loads its entry, if any.
  if (shownDay !== day) {
    setShownDay(day);
    setGrams(existing?.grams ?? null);
    setSaved(false);
  }

  const series = bodyWeightSeries(data.bodyWeights);
  const summary = weightSummary(series);
  const days = RANGE_DAYS[range];
  const from = days === null || series.length === 0 ? '' : addDays(series[series.length - 1].day, -days);
  const visible = series.filter((p) => p.day >= from);

  const save = async () => {
    const found = validateBodyWeight(grams);
    setErrors(found);
    if (found.length > 0 || grams === null) return;
    await trainingRepo.setBodyWeight(day, grams);
    setSaved(true);
  };

  return (
    <section className="panel stack" aria-label="Peso corporal">
      <div className="panel-head"><h2>Peso corporal</h2></div>

      {summary && (
        <dl className="strip">
          <div><dt>Último</dt><dd>{formatKg(summary.last.grams)} kg</dd></div>
          <div><dt>Media 7 días</dt><dd>{formatKg(Math.round(summary.last.avg7G / 100) * 100)} kg</dd></div>
          <div><dt>En 30 días</dt><dd>{summary.change30G === null ? '–' : `${summary.change30G > 0 ? '+' : summary.change30G < 0 ? '−' : ''}${formatKg(Math.abs(Math.round(summary.change30G / 100) * 100))} kg`}</dd></div>
        </dl>
      )}

      {visible.length > 0 && (
        <>
          <Chips<Range> label="Periodo" value={range} onChange={setRange} choices={[{ value: '3m', label: '3 meses' }, { value: '1y', label: '1 año' }, { value: 'all', label: 'Todo' }]} />
          <LineChart
            ariaLabel="Peso corporal y media de 7 días"
            tableTitle="Ver todos los registros"
            formatY={(v) => formatKg(Math.round(v / 100) * 100)}
            formatX={(x) => formatDayShort(toIsoDay(new Date(x)))}
            series={[
              { id: 'w', label: 'Peso del día', color: CHART_SLOT_2, mark: 'dots', format: formatKg, points: visible.map((p) => ({ x: parseIsoDay(p.day).getTime(), y: p.grams })) },
              { id: 'avg', label: 'Media 7 días', color: CHART_SLOT_1, mark: 'line', points: visible.map((p) => ({ x: parseIsoDay(p.day).getTime(), y: p.avg7G })) },
            ]}
          />
        </>
      )}

      <div className="weight-form">
        <Field label="Día"><input type="date" value={day} max={today} onChange={(e) => setDay(e.target.value || today)} /></Field>
        <Field label="Peso (kg)"><UnitInput unit="kg" label="Peso en kg" placeholder="72,5" value={grams} onChange={(v) => { setGrams(v); setSaved(false); }} /></Field>
      </div>
      <Errors errors={errors} />
      {saved && <p className="notice">Guardado: {formatKg(grams ?? 0)} kg el {formatDayLong(day)}.</p>}
      <button type="button" className="btn btn-primary" onClick={save}>{existing ? 'Corregir peso de ese día' : 'Guardar peso'}</button>
      {existing && <DeleteButton undo="Peso borrado" label="Borrar el peso de ese día" onConfirm={async () => { await trainingRepo.deleteBodyWeight(day); setGrams(null); }} />}
    </section>
  );
}

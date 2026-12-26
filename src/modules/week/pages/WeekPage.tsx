import { useMemo, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CountUp } from '../../../shared/CountUp';
import { slideNavigate } from '../../../shared/motion';
import { addDays, formatDayShort, isIsoDay, todayIso, weekStart, type IsoDay } from '../../../shared/dates';
import { Loading, PageHeader } from '../../../shared/ui';
import { formatMoney } from '../../finance/domain/money';
import { formatSleep, formatSteps } from '../../health/domain/format';
import { MUSCLE_LABELS } from '../../training/domain/catalog';
import { formatKg } from '../../training/domain/units';
import { trendOf, weekSummary, type WeekBlocks } from '../domain/week';
import { useWeekInput } from '../hooks/useWeekInput';

const pct = (r: number) => `${Math.round(r * 100)} %`;
const kcal = (v: number) => `${v.toLocaleString('es-ES')} kcal`;
const signedKg = (g: number) => `${g > 0 ? '+' : g < 0 ? '−' : ''}${formatKg(Math.abs(g))} kg`;
const ARROW = { up: '↑', down: '↓', same: '=' } as const;

/** /semana?w=YYYY-MM-DD (any day of the week; default this week). */
function useWeekParam(): [IsoDay, (day: IsoDay) => void] {
  const [params, setParams] = useSearchParams();
  const thisWeek = weekStart(todayIso());
  const raw = params.get('w');
  const monday = raw && isIsoDay(raw) && weekStart(raw) <= thisWeek ? weekStart(raw) : thisWeek;
  return [monday, (day) => setParams(weekStart(day) === thisWeek ? {} : { w: weekStart(day) }, { replace: true })];
}

/** Tu semana (phase 12): each module's week against the week before. Neutral arrows: green/red are for money only. */
export function WeekPage() {
  const data = useWeekInput();
  const [monday, setMonday] = useWeekParam();
  const week = useMemo(() => (data ? weekSummary(data.input, monday) : undefined), [data, monday]);
  if (!data || !week) return <Loading />;
  const { now, before } = week;
  const empty = !now.habits && !now.training && !now.nutrition && !now.health && !now.finance && !now.chinese && !now.guitar;

  return (
    <div className="screen">
      <PageHeader title="Tu semana" back />
      <div className="month-switcher">
        <button type="button" onClick={() => slideNavigate('back', () => setMonday(addDays(monday, -7)))} aria-label="Semana anterior">‹</button>
        <span>{week.isCurrent ? 'Esta semana' : `${formatDayShort(week.monday)} – ${formatDayShort(week.sunday)}`}</span>
        <button type="button" disabled={week.isCurrent} onClick={() => slideNavigate('forward', () => setMonday(addDays(monday, 7)))} aria-label="Semana siguiente">›</button>
      </div>
      <p className="muted small">
        {week.isCurrent && week.now.to !== week.sunday
          ? `Del lunes a hoy, frente a los mismos días de la semana pasada (${formatDayShort(before.from)} – ${formatDayShort(before.to)}).`
          : `Frente a la semana anterior (${formatDayShort(before.from)} – ${formatDayShort(before.to)}).`}
      </p>

      {empty ? (
        <div className="empty"><p>Esta semana aún no hay nada apuntado. Marca hábitos, entrena o apunta tus gastos y aquí verás el resumen.</p></div>
      ) : (
        <>
          <Habits now={now} before={before} />
          <Training now={now} before={before} name={data.exerciseName} />
          <Nutrition now={now} before={before} />
          <Health now={now} before={before} />
          <Finance now={now} before={before} />
          <Chinese now={now} before={before} />
          <Guitar now={now} before={before} />
        </>
      )}
    </div>
  );
}

interface BlockProps { now: WeekBlocks; before: WeekBlocks }

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel" aria-label={title}>
      <div className="panel-head"><h2>{title}</h2></div>
      <dl className="week-stats">{children}</dl>
    </section>
  );
}

/** A number with its arrow against the week before and the old value ("antes …"). */
function Stat({ label, now, before, format }: { label: string; now: number | null | undefined; before: number | null | undefined; format: (v: number) => string }) {
  if (now === null || now === undefined) return null;
  const trend = trendOf(now, before);
  return (
    <div className="week-stat">
      <dt>{label}</dt>
      <dd>
        <CountUp value={now} format={format} />
        {trend && <span className="week-trend" aria-label={trend === 'up' ? 'sube' : trend === 'down' ? 'baja' : 'igual'}> {ARROW[trend]}</span>}
      </dd>
      {before !== null && before !== undefined && <dd className="muted small">antes {format(before)}</dd>}
    </div>
  );
}

function Habits({ now, before }: BlockProps) {
  if (!now.habits) return null;
  return (
    <Block title="Hábitos">
      <Stat label="Cumplidos" now={now.habits.rate} before={before.habits?.rate} format={pct} />
    </Block>
  );
}

function Training({ now, before, name }: BlockProps & { name: (id: string) => string }) {
  const t = now.training;
  if (!t) return null;
  const b = before.training;
  return (
    <section className="panel" aria-label="Entreno">
      <div className="panel-head"><h2>Entreno</h2></div>
      <dl className="week-stats">
        <Stat label={t.planned ? `Entrenos (de ${t.planned})` : 'Entrenos'} now={t.done} before={b?.done} format={String} />
        <Stat label="Récords" now={t.records} before={b?.records} format={String} />
      </dl>
      {t.recordExercises.length > 0 && <p className="small muted week-note">Récords en {t.recordExercises.map(name).join(', ')}.</p>}
      {t.setsByMuscle.length > 0 && (
        <>
          <h3 className="week-subhead">Series por grupo muscular</h3>
          <dl className="week-stats">
            {t.setsByMuscle.map((m) => (
              <Stat key={m.muscle} label={MUSCLE_LABELS[m.muscle]} now={m.sets} format={String}
                before={b ? (b.setsByMuscle.find((x) => x.muscle === m.muscle)?.sets ?? 0) : null} />
            ))}
          </dl>
        </>
      )}
    </section>
  );
}

function Nutrition({ now, before }: BlockProps) {
  const n = now.nutrition;
  if (!n) return null;
  const b = before.nutrition;
  return (
    <Block title="Nutrición">
      <Stat label={`Kcal media (${n.kcalDays} ${n.kcalDays === 1 ? 'día' : 'días'})`} now={n.avgKcal} before={b?.avgKcal} format={kcal} />
      <Stat label="Proteína media" now={n.avgProteinG} before={b?.avgProteinG} format={(v) => `${v} g`} />
      <Stat label="Peso (tendencia)" now={n.trendG} before={b?.trendG} format={(g) => `${formatKg(g)} kg`} />
      <Stat label="Cambio de peso" now={n.trendChangeG} before={b?.trendChangeG} format={signedKg} />
      <Stat label="Gasto estimado" now={n.maintenance} before={b?.maintenance} format={kcal} />
    </Block>
  );
}

function Health({ now, before }: BlockProps) {
  const h = now.health;
  if (!h) return null;
  return (
    <Block title="Salud">
      <Stat label="Pasos al día" now={h.steps?.value} before={before.health?.steps?.value} format={formatSteps} />
      <Stat label="Sueño medio" now={h.sleepMin?.value} before={before.health?.sleepMin?.value} format={formatSleep} />
    </Block>
  );
}

function Finance({ now, before }: BlockProps) {
  const f = now.finance;
  if (!f) return null;
  const b = before.finance;
  return (
    <Block title="Finanzas">
      <Stat label="Gasto" now={f.expense} before={b?.expense} format={formatMoney} />
      {(f.income > 0 || (b?.income ?? 0) > 0) && <Stat label="Ingresos" now={f.income} before={b?.income} format={formatMoney} />}
      {(f.income > 0 || (b?.income ?? 0) > 0) && <Stat label="Ahorro" now={f.net} before={b?.net} format={formatMoney} />}
    </Block>
  );
}

function Chinese({ now, before }: BlockProps) {
  const c = now.chinese;
  if (!c) return null;
  const b = before.chinese;
  return (
    <Block title="Chino">
      <Stat label="Tarjetas repasadas" now={c.reviews} before={b?.reviews} format={(v) => v.toLocaleString('es-ES')} />
      <Stat label="Días de estudio" now={c.days} before={b?.days} format={String} />
      <Stat label="Racha" now={c.streak} before={b?.streak} format={(v) => `${v} ${v === 1 ? 'día' : 'días'}`} />
    </Block>
  );
}

function Guitar({ now, before }: BlockProps) {
  const g = now.guitar;
  if (!g) return null;
  const b = before.guitar;
  return (
    <Block title="Guitarra">
      <Stat label="Rondas de cambios" now={g.rounds} before={b?.rounds} format={String} />
      <Stat label="Minutos" now={g.minutes} before={b?.minutes} format={(v) => `${v} min`} />
      <Stat label="Días de práctica" now={g.days} before={b?.days} format={String} />
    </Block>
  );
}

import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useRef, useState } from 'react';
import { db } from '../../../data/db';
import { ColumnChart } from '../../../shared/charts/ColumnChart';
import { CHART_SLOT_1 } from '../../../shared/charts/colors';
import { LineChart } from '../../../shared/charts/LineChart';
import { addDays, formatDayShort, parseIsoDay, todayIso, toIsoDay, type IsoDay } from '../../../shared/dates';
import { Loading, Segmented } from '../../../shared/ui';
import { TrainingHeader } from '../../training/components/TrainingHeader';
import { history, recordsByWorkout, workoutVolume } from '../../training/domain/metrics';
import { formatVolume } from '../../training/domain/units';
import { durationMinutes } from '../../training/domain/workout';
import { useTrainingData } from '../../training/hooks/useTrainingData';
import { sleepVsTraining, type SleepGroup } from '../domain/sleepTraining';
import { healthRepo } from '../data/repository';
import { formatSleep, formatSleepShort, formatSteps } from '../domain/format';
import { parseHealthFile } from '../domain/healthFile';
import { lastDay, seriesOf, weekAverages } from '../domain/summary';
import type { HealthDay } from '../domain/types';

type Range = '30' | '90';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const bpm = (v: number) => `${v} lpm`;
const hours = (v: number) => `${v.toLocaleString('es-ES', { maximumFractionDigits: 1 })} h`;

/** Entreno → Salud: what the iPhone's Health app recorded, imported from salud.txt (phase 11). */
export function HealthPage() {
  const days = useLiveQuery(() => db.healthDays.toArray(), []);
  const [range, setRange] = useState<Range>('30');
  const today = todayIso();
  if (!days) return <Loading />;
  const from = addDays(today, -(Number(range) - 1));
  const last = lastDay(days);

  return (
    <div className="screen">
      <TrainingHeader />
      {days.length === 0 ? (
        <div className="empty">
          <p>Aquí verás tus pasos, tu sueño y tu pulso en reposo. Configura el atajo de abajo y abre el archivo que escribe.</p>
        </div>
      ) : (
        <>
          <WeekPanel days={days} today={today} last={last} />
          <Segmented<Range> label="Periodo" value={range} onChange={setRange}
            choices={[{ value: '30', label: '30 días' }, { value: '90', label: '90 días' }]} />
          <Charts days={days} from={from} to={today} />
          <SleepTrainingPanel days={days} />
        </>
      )}
      <ImportPanel hasData={days.length > 0} />
      <SetupPanel open={days.length === 0} />
    </div>
  );
}

function WeekPanel({ days, today, last }: { days: HealthDay[]; today: IsoDay; last: IsoDay | null }) {
  const w = weekAverages(days, today);
  const cell = (label: string, a: { now: { value: number } | null; before: { value: number } | null }, fmt: (v: number) => string, short = fmt) => (
    <div>
      <dt>{label}</dt>
      <dd>{a.now ? fmt(a.now.value) : '–'}</dd>
      {a.before && <dd className="hero-before">antes {short(a.before.value)}</dd>}
    </div>
  );
  return (
    <section className="hero compact" aria-label="Media de los últimos 7 días">
      <span className="hero-label">Media de los últimos 7 días</span>
      <dl className="hero-split">
        {cell('Pasos', w.steps, formatSteps)}
        {cell('Sueño', w.sleepMin, formatSleep, formatSleepShort)}
        {cell('Pulso en reposo', w.restingHr, bpm)}
      </dl>
      {last && <span className="hero-before">Datos hasta el {formatDayShort(last)}{last < addDays(today, -1) ? ' · importa el archivo para ponerte al día' : ''}</span>}
    </section>
  );
}

function Charts({ days, from, to }: { days: HealthDay[]; from: IsoDay; to: IsoDay }) {
  const steps = seriesOf(days, 'steps', from, to);
  const sleep = seriesOf(days, 'sleepMin', from, to);
  const hr = seriesOf(days, 'restingHr', from, to);
  const x = (day: IsoDay) => parseIsoDay(day).getTime();
  const formatX = (v: number) => formatDayShort(toIsoDay(new Date(v)));
  // One column per calendar day, so gaps show as missing columns.
  const columns = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const p = steps.find((s) => s.day === d);
    columns.push({ label: formatDayShort(d), short: d === from || d === to ? formatDayShort(d) : '', value: p?.value ?? 0 });
  }
  return (
    <>
      <section className="panel" aria-label="Pasos">
        <div className="panel-head"><h2>Pasos</h2></div>
        {steps.length === 0 ? <p className="muted">Sin pasos en este periodo.</p> : (
          <ColumnChart columns={columns} color={CHART_SLOT_1} ariaLabel="Pasos de cada día" tableTitle="Ver datos"
            valueLabel="Pasos" format={(v) => (v >= 1000 ? `${(v / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })} mil` : formatSteps(v))} />
        )}
      </section>
      <section className="panel" aria-label="Sueño">
        <div className="panel-head"><h2>Sueño</h2></div>
        {sleep.length === 0 ? <p className="muted">Sin datos de sueño en este periodo.</p> : (
          <LineChart ariaLabel="Horas dormidas cada noche" tableTitle="Ver datos" formatY={hours} formatX={formatX}
            series={[{ id: 'sleep', label: 'Sueño', color: CHART_SLOT_1, mark: sleep.length > 45 ? 'line' : 'dots',
              format: (v) => formatSleep(Math.round(v * 60)), points: sleep.map((p) => ({ x: x(p.day), y: p.value / 60 })) }]} />
        )}
        <p className="muted small">El sueño de un día es la noche que acaba esa mañana.</p>
      </section>
      <section className="panel" aria-label="Pulso en reposo">
        <div className="panel-head"><h2>Pulso en reposo</h2></div>
        {hr.length === 0 ? <p className="muted">Sin pulso en reposo en este periodo (lo mide el Apple Watch).</p> : (
          <LineChart ariaLabel="Pulso en reposo de cada día" tableTitle="Ver datos" formatY={(v) => String(v)} formatX={formatX}
            series={[{ id: 'hr', label: 'Pulso en reposo', color: CHART_SLOT_1, mark: 'line', format: bpm,
              points: hr.map((p) => ({ x: x(p.day), y: p.value })) }]} />
        )}
      </section>
    </>
  );
}

/** Workouts after nights of 7 h or more against the rest (all history with sleep data). */
function SleepTrainingPanel({ days }: { days: HealthDay[] }) {
  const data = useTrainingData();
  const result = useMemo(() => {
    if (!data) return null;
    const records = recordsByWorkout(data.workouts, (id) => data.exercise(id).logType);
    const facts = history(data.workouts).map((w) => ({
      day: w.day, volumeG: workoutVolume(w), minutes: durationMinutes(w), records: records.get(w.id)?.length ?? 0,
    }));
    const sleep = new Map(days.flatMap((d) => (d.sleepMin === null ? [] : [[d.day, d.sleepMin] as const])));
    return sleepVsTraining(facts, sleep);
  }, [data, days]);
  if (!result) return null;
  const { good, short } = result;
  const row = (label: string, f: (g: SleepGroup) => string) => (
    <tr><th scope="row">{label}</th><td>{f(good)}</td><td>{f(short)}</td></tr>
  );
  const or = (v: number | null, fmt: (v: number) => string) => (v === null ? '–' : fmt(v));
  return (
    <section className="panel" aria-label="Sueño y entreno">
      <div className="panel-head"><h2>Sueño y entreno</h2></div>
      {good.workouts + short.workouts === 0 ? (
        <p className="muted">Cuando haya entrenos en días con datos de sueño, aquí verás si rindes más tras dormir 7 horas o más.</p>
      ) : (
        <>
          <table className="compare-table">
            <thead><tr><th /><th scope="col">7 h o más</th><th scope="col">Menos de 7 h</th></tr></thead>
            <tbody>
              {row('Entrenos', (g) => String(g.workouts))}
              {row('Volumen medio', (g) => or(g.volumeG, formatVolume))}
              {row('Duración media', (g) => or(g.minutes, (m) => formatSleepShort(m)))}
              {row('Récords/entreno', (g) => or(g.records, (r) => r.toLocaleString('es-ES')))}
            </tbody>
          </table>
          <p className="muted small">
            Cuenta la noche anterior a cada entreno.
            {Math.min(good.workouts, short.workouts) < 5 && ' Con pocos entrenos en un lado, la diferencia aún puede ser casualidad.'}
          </p>
        </>
      )}
    </section>
  );
}

function ImportPanel({ hasData }: { hasData: boolean }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [invalid, setInvalid] = useState<string[]>([]);

  const readFile = async (file: File) => {
    setMessage(null);
    const parsed = parseHealthFile(await file.text());
    setInvalid(parsed.invalid);
    if (parsed.days.length === 0) {
      setMessage(parsed.invalid.length > 0 ? 'No se ha podido leer ningún día.' : 'El archivo está vacío.');
      return;
    }
    try {
      const r = await healthRepo.importDays(parsed.days);
      const parts = [
        r.added > 0 && plural(r.added, 'día nuevo', 'días nuevos'),
        r.updated > 0 && plural(r.updated, 'día actualizado', 'días actualizados'),
        r.same > 0 && plural(r.same, 'día ya estaba', 'días ya estaban'),
      ].filter(Boolean);
      setMessage(r.added + r.updated === 0 ? 'Todo estaba ya importado.' : `${parts.join(' · ')}.`);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'No se pudo importar.');
    }
  };

  return (
    <section className="panel stack">
      {!hasData && <p className="muted">Un atajo del iPhone apunta cada noche tus datos de Salud en un archivo. Aquí lo abres y la app los guarda.</p>}
      <button type="button" className={`btn ${hasData ? 'btn-secondary' : 'btn-primary'}`} onClick={() => fileInput.current?.click()}>
        Importar datos de Salud
      </button>
      <input ref={fileInput} type="file" accept="text/plain,.txt" hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void readFile(file);
          e.target.value = '';
        }} />
      <p className="muted small">Está en Archivos → iCloud Drive → Atajos → salud.txt</p>
      {message && <p className="notice" role="status">{message}</p>}
      {invalid.length > 0 && (
        <details>
          <summary>{plural(invalid.length, 'línea que no se entiende', 'líneas que no se entienden')}</summary>
          <ul className="raw-lines">
            {invalid.slice(0, 20).map((l) => <li key={l}><code>{l}</code></li>)}
          </ul>
          <p className="muted small">Cada línea debe ser fecha|pasos|sueño|pulso|kcal, como en el paso 9.</p>
        </details>
      )}
    </section>
  );
}

function SetupPanel({ open }: { open: boolean }) {
  return (
    <>
      <details className="panel setup" open={open}>
        <summary>Configurar el atajo (una sola vez)</summary>
        <ol className="steps">
          <li>Abre <b>Atajos</b> → <b>Automatización</b> → <b>+</b> → <b>Hora del día</b>: 23:30, <b>Diariamente</b>, <b>Ejecutar inmediatamente</b> → <b>Nueva automatización en blanco</b>.</li>
          <li>Añade <b>Lista</b> con dos elementos: <code>1</code> y <code>0</code> (ayer y hoy).</li>
          <li>Añade <b>Repetir con cada elemento</b>. Todo lo que sigue va dentro de la repetición.</li>
          <li>
            Añade <b>Ajustar fecha</b>: <i>Restar</i> <i>Elemento de repetición</i> días a <i>Fecha actual</i>. Después otro <b>Ajustar fecha</b> con
            <i> Obtener inicio del día</i>: llámalo <b>Inicio</b>. Y otro que <i>Sume</i> 1 día a Inicio: llámalo <b>Fin</b>.
          </li>
          <li>
            <b>Buscar muestras de salud</b>: tipo <i>Pasos</i>, <i>Fecha de inicio</i> está entre Inicio y Fin. Después <b>Calcular estadísticas</b> → <i>Suma</i>.
            Repite lo mismo con <i>Energía activa</i>.
          </li>
          <li><b>Buscar muestras de salud</b>: tipo <i>Frecuencia cardiaca en reposo</i>, entre Inicio y Fin → <b>Calcular estadísticas</b> → <i>Media</i>.</li>
          <li>
            <b>Buscar muestras de salud</b>: tipo <i>Análisis del sueño</i>, <i>Fecha de fin</i> está entre Inicio y Fin, <i>Valor</i> no es <i>En cama</i> ni <i>Despierto</i>.
            Después <b>Obtener detalles de muestras de salud</b> → <i>Duración</i>, y <b>Calcular estadísticas</b> → <i>Suma</i>.
          </li>
          <li>Añade <b>Formatear fecha</b>: fecha <i>Inicio</i>, formato <b>ISO 8601</b>.</li>
          <li>
            Añade <b>Texto</b> con los resultados en este orden, separados por la barra <code>|</code>:
            <br /><code>Fecha formateada|<wbr />Pasos|<wbr />Sueño|<wbr />Pulso|<wbr />Kcal</code>
          </li>
          <li>Añade <b>Añadir a archivo de texto</b>: archivo <code>salud.txt</code>, carpeta <i>Atajos</i> de iCloud Drive, con <b>Crear nueva línea</b> activado.</li>
        </ol>
        <p className="muted small">
          Escribe ayer y hoy porque Salud no deja leer datos con el iPhone bloqueado: si una noche falla, la siguiente lo arregla.
          Si un día sale dos veces, vale la última línea. No hace falta vaciar el archivo.
        </p>
      </details>
      <details className="panel setup">
        <summary>¿No funciona?</summary>
        <ul className="steps">
          <li>Si el archivo tiene líneas con los números vacíos, el iPhone estaba bloqueado a las 23:30. Abre la automatización y tócala para ejecutarla a mano con el iPhone desbloqueado.</li>
          <li>La primera vez, iOS pide permiso para leer Salud y para escribir en el archivo: acéptalo con el iPhone en la mano.</li>
          <li>Si el sueño sale el doble de lo normal, el reloj y el iPhone lo apuntan los dos: en la búsqueda del sueño añade <i>Fuente</i> es tu Apple Watch.</li>
          <li>Si un nombre de acción no coincide en tu iPhone, busca la acción por su parecido; lo importante es el orden fecha|pasos|sueño|pulso|kcal. Un dato que no tengas puede quedar vacío.</li>
        </ul>
      </details>
    </>
  );
}

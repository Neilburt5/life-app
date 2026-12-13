import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useRef, useState, type ReactNode } from 'react';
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
import { lastDay, seriesOf, weekAverages, type HealthField } from '../domain/summary';
import type { HealthDay } from '../domain/types';

type Range = '30' | '90';
type Has = (field: HealthField) => boolean;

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
  // A measure the shortcut never writes (e.g. only steps) gets no cell, chart or comparison.
  const has: Has = (f) => days.some((d) => d[f] !== null);

  return (
    <div className="screen">
      <TrainingHeader />
      {days.length === 0 ? (
        <div className="empty">
          <p>Aquí verás tus pasos, tu sueño y tu pulso en reposo. Configura el atajo de abajo y abre el archivo que escribe.</p>
        </div>
      ) : (
        <>
          <WeekPanel days={days} today={today} last={last} has={has} />
          <Segmented<Range> label="Periodo" value={range} onChange={setRange}
            choices={[{ value: '30', label: '30 días' }, { value: '90', label: '90 días' }]} />
          <Charts days={days} from={from} to={today} has={has} />
          {has('sleepMin') && <SleepTrainingPanel days={days} />}
        </>
      )}
      <ImportPanel hasData={days.length > 0} />
      <SetupPanel open={days.length === 0} />
    </div>
  );
}

function WeekPanel({ days, today, last, has }: { days: HealthDay[]; today: IsoDay; last: IsoDay | null; has: Has }) {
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
        {has('steps') && cell('Pasos', w.steps, formatSteps)}
        {has('sleepMin') && cell('Sueño', w.sleepMin, formatSleep, formatSleepShort)}
        {has('restingHr') && cell('Pulso en reposo', w.restingHr, bpm)}
      </dl>
      {last && <span className="hero-before">Datos hasta el {formatDayShort(last)}{last < addDays(today, -1) ? ' · importa el archivo para ponerte al día' : ''}</span>}
    </section>
  );
}

function Charts({ days, from, to, has }: { days: HealthDay[]; from: IsoDay; to: IsoDay; has: Has }) {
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
      {has('steps') && <section className="panel" aria-label="Pasos">
        <div className="panel-head"><h2>Pasos</h2></div>
        {steps.length === 0 ? <p className="muted">Sin pasos en este periodo.</p> : (
          <ColumnChart columns={columns} color={CHART_SLOT_1} ariaLabel="Pasos de cada día" tableTitle="Ver datos"
            valueLabel="Pasos" format={(v) => (v >= 1000 ? `${(v / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })} mil` : formatSteps(v))} />
        )}
      </section>}
      {has('sleepMin') && <section className="panel" aria-label="Sueño">
        <div className="panel-head"><h2>Sueño</h2></div>
        {sleep.length === 0 ? <p className="muted">Sin datos de sueño en este periodo.</p> : (
          <LineChart ariaLabel="Horas dormidas cada noche" tableTitle="Ver datos" formatY={hours} formatX={formatX}
            series={[{ id: 'sleep', label: 'Sueño', color: CHART_SLOT_1, mark: sleep.length > 45 ? 'line' : 'dots',
              format: (v) => formatSleep(Math.round(v * 60)), points: sleep.map((p) => ({ x: x(p.day), y: p.value / 60 })) }]} />
        )}
        <p className="muted small">El sueño de un día es la noche que acaba esa mañana.</p>
      </section>}
      {has('restingHr') && <section className="panel" aria-label="Pulso en reposo">
        <div className="panel-head"><h2>Pulso en reposo</h2></div>
        {hr.length === 0 ? <p className="muted">Sin pulso en reposo en este periodo (lo mide el Apple Watch).</p> : (
          <LineChart ariaLabel="Pulso en reposo de cada día" tableTitle="Ver datos" formatY={(v) => String(v)} formatX={formatX}
            series={[{ id: 'hr', label: 'Pulso en reposo', color: CHART_SLOT_1, mark: 'line', format: bpm,
              points: hr.map((p) => ({ x: x(p.day), y: p.value })) }]} />
        )}
      </section>}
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
          <p className="muted small">Cada línea debe ser fecha|pasos|sueño|pulso|kcal, como en la parte C del atajo.</p>
        </details>
      )}
    </section>
  );
}

/** One "Buscar muestras de salud → Calcular estadísticas → Definir variable" block of the shortcut. */
function MetricSteps({ type, filters, stat, name, extra }: { type: string; filters: string; stat: string; name: string; extra?: ReactNode }) {
  return (
    <ol className="steps">
      <li>Busca la acción <b>Buscar muestras de salud</b>. Toca el tipo y elige <b>{type}</b>. Deja estos filtros (toca el texto azul para cambiarlo; quita los que sobren): {filters}.</li>
      {extra && <li>{extra}</li>}
      <li>Busca <b>Calcular estadísticas</b>. Toca la operación (pone Promedio) y elige <b>{stat}</b>.</li>
      <li>Busca <b>Definir variable</b>. Toca «Nombre de variable» y escribe <b>{name}</b>.</li>
    </ol>
  );
}

function SetupPanel({ open }: { open: boolean }) {
  return (
    <>
      <details className="panel setup" open={open}>
        <summary>Configurar el atajo (una sola vez)</summary>
        <p className="muted small">
          Primero creas un atajo normal que escribe la línea de hoy, y después una automatización que lo ejecuta cada noche.
          Cada acción se añade escribiendo su nombre en «Buscar acciones», abajo, y tocándola: se pone al final de la lista.
        </p>

        <h3>A. Crear el atajo</h3>
        <ol className="steps">
          <li>Abre <b>Atajos</b> → pestaña <b>Atajos</b> → <b>+</b> arriba a la derecha. Toca el nombre de arriba y llámalo <b>Salud a archivo</b>.</li>
        </ol>

        <h3>B. Las medidas</h3>
        <p className="muted small">Los pasos bastan: sueño, pulso y kcal son opcionales. Si te saltas alguna, quítala también del Texto de la parte C (por ejemplo, solo <code>Fecha formateada|Pasos</code>).</p>
        <p className="muted small">Pasos</p>
        <MetricSteps type="Pasos" filters="«Fecha de inicio es hoy»" stat="Suma" name="Pasos" />
        <p className="muted small">Sueño (la noche que acaba hoy por la mañana)</p>
        <MetricSteps type="Análisis del sueño" filters="«Fecha de fin es hoy», y con «Añadir filtro»: «Valor no es En cama» y «Valor no es Despierto»" stat="Suma" name="Sueño"
          extra={<>Busca <b>Obtener detalles de muestras de salud</b> y elige <b>Duración</b>.</>} />
        <p className="muted small">Pulso en reposo</p>
        <MetricSteps type="Frecuencia cardiaca en reposo" filters="«Fecha de inicio es hoy»" stat="Promedio" name="Pulso" />
        <p className="muted small">Kcal activas</p>
        <MetricSteps type="Energía activa" filters="«Fecha de inicio es hoy»" stat="Suma" name="Kcal" />

        <h3>C. Escribir la línea</h3>
        <ol className="steps">
          <li>Busca <b>Fecha actual</b>.</li>
          <li>Busca <b>Formatear fecha</b>. Toca <i>Formato de fecha</i> y elige <b>ISO 8601</b>.</li>
          <li>
            Busca <b>Texto</b>. Toca dentro del recuadro; encima del teclado salen las variables. Escribe exactamente esto,
            poniendo cada variable con un toque y la barra <code>|</code> a mano, sin espacios:
            <br /><code>Fecha formateada|<wbr />Pasos|<wbr />Sueño|<wbr />Pulso|<wbr />Kcal</code>
          </li>
          <li>Busca <b>Añadir a archivo de texto</b>. Carpeta: <b>Atajos</b>; archivo: <code>salud.txt</code>; activa <b>Crear nueva línea</b>.</li>
          <li>Toca <b>▶︎</b> abajo para probarlo. Acepta los permisos de Salud y del archivo.</li>
        </ol>

        <h3>D. Que se ejecute solo cada noche</h3>
        <ol className="steps">
          <li>Pestaña <b>Automatización</b> → <b>+</b> → <b>Hora del día</b>: <b>23:30</b>, <b>Diariamente</b>, y marca <b>Ejecutar inmediatamente</b>. Toca <b>Siguiente</b>.</li>
          <li>Elige el atajo <b>Salud a archivo</b>. Listo.</li>
        </ol>
      </details>
      <details className="panel setup">
        <summary>¿No funciona?</summary>
        <ul className="steps">
          <li>Si a una línea le faltan los números, el iPhone estaba bloqueado a las 23:30: Salud no deja leer con el iPhone bloqueado. Si lo ves antes de medianoche, abre Atajos y toca «Salud a archivo»; la última línea del día es la que vale.</li>
          <li>Si el sueño sale el doble de lo normal, el reloj y el iPhone lo apuntan los dos: en la búsqueda del sueño añade el filtro «Fuente es» tu Apple Watch.</li>
          <li>Si no llevas reloj, el pulso en reposo quedará vacío. No pasa nada.</li>
          <li>Si una acción no aparece con ese nombre, dímelo: puede variar con la versión de iOS.</li>
        </ul>
      </details>
    </>
  );
}

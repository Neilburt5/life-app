import { useState } from 'react';
import { slideTransition } from '../../../shared/motion';
import { CHART_TRADING } from '../../../shared/charts/colors';
import { LineChart } from '../../../shared/charts/LineChart';
import { formatDayShort, formatMonth, parseIsoDay, todayIso, toIsoDay } from '../../../shared/dates';
import { Empty, Errors, Field, Loading, Segmented } from '../../../shared/ui';
import { FinanceLink } from '../components/FinanceLink';
import { TradingHeader } from '../components/TradingHeader';
import { useShownAccount } from '../data/settings';
import { ACCOUNT_LABELS, setupLabel } from '../domain/labels';
import { tradingRepo } from '../data/repository';
import { discipline, maxDrawdown, periodRange, tradesIn, type Period, type PeriodRange } from '../domain/discipline';
import { formatEurSigned, formatPct, formatR, formatUsd, formatUsdSigned, parseUsd, pnlTone, toEurCents } from '../domain/money';
import { closedTrades, type Trade } from '../domain/trades';
import type { TradeLimits } from '../domain/types';
import { isTradeLimits } from '../domain/validation';
import { bySetup, equityCurve, summarize, type TradeSummary } from '../domain/stats';
import { useTradeBook, useTradeLimits } from '../hooks/useTrading';
import { joinParts } from '../../../shared/text';

const dash = '–';
const usdOrDash = (c: number | null) => (c === null ? dash : formatUsdSigned(c));
const fmtNum = (n: number) => new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 }).format(n);

const PERIODS: { value: Period; label: string }[] = [{ value: 'week', label: 'Semana' }, { value: 'month', label: 'Mes' }, { value: 'all', label: 'Todo' }];

function periodTitle(r: PeriodRange, today: string): string {
  if (r.period === 'all') return 'Desde el principio';
  if (r.period === 'month') return formatMonth(r.from!.slice(0, 7));
  if (r.from! <= today && today <= r.to!) return 'Esta semana';
  return `Semana del ${formatDayShort(r.from!)} al ${formatDayShort(r.to!)}`;
}

/** EUR total when every closed trade has a rate; null otherwise. */
function eurTotal(trades: Trade[]): number | null {
  const closed = closedTrades(trades);
  if (closed.length === 0 || closed.some((t) => t.eurPerUsd === null)) return null;
  return closed.reduce((s, t) => s + toEurCents(t.pnlCents ?? 0, t.eurPerUsd!), 0);
}

/** Estadísticas of one account for a week, a month or everything: result, averages, R, drawdown, discipline, setups. */
export function StatsPage() {
  const account = useShownAccount();
  const book = useTradeBook(account);
  const limits = useTradeLimits();
  const [period, setPeriod] = useState<Period>('month');
  const [offset, setOffset] = useState(0);
  if (!account || !book || !limits) return <><TradingHeader account={account} /><Loading /></>;

  const all = summarize(book.trades);
  if (all.count === 0 && book.trades.length === 0) {
    return (
      <div className="screen">
        <TradingHeader account={account} />
        <Empty text={`Las estadísticas aparecen con la primera operación en ${ACCOUNT_LABELS[account].toLowerCase()}.`} to="/inversiones/importar" cta="Importar" />
      </div>
    );
  }
  const today = todayIso();
  const range = periodRange(period, today, period === 'all' ? 0 : offset);
  const trades = tradesIn(book.trades, range);
  const s = summarize(trades);
  const curve = equityCurve(trades);
  const setups = bySetup(trades);
  const dd = maxDrawdown(trades);
  const eur = eurTotal(trades);
  const choose = (p: Period) => { setPeriod(p); setOffset(0); };

  return (
    <div className="screen">
      <TradingHeader account={account} />

      <Segmented label="Periodo" value={period} onChange={choose} choices={PERIODS} />
      {period !== 'all' && (
        <div className="period-nav">
          <button type="button" className="btn-small" aria-label="Periodo anterior" onClick={() => slideTransition('back', () => setOffset(offset - 1))}>‹</button>
          <span className="period-title">{periodTitle(range, today)}</span>
          <button type="button" className="btn-small" aria-label="Periodo siguiente" disabled={offset >= 0} onClick={() => slideTransition('forward', () => setOffset(offset + 1))}>›</button>
        </div>
      )}

      <DisciplinePanel trades={trades} limits={limits} />

      {s.count === 0 ? (
        <p className="muted">No hay operaciones cerradas en este periodo.</p>
      ) : (
      <>
      <section className="hero compact" aria-label="Resultado">
        <span className="hero-label">Resultado {ACCOUNT_LABELS[account].toLowerCase()}</span>
        <span className="hero-amount money total">{formatUsdSigned(s.pnlCents)}</span>
        {eur !== null && <span className="hero-sub">{formatEurSigned(eur)}</span>}
        <dl className="hero-split">
          <div><dt>Cerradas</dt><dd>{s.count}</dd></div>
          <div><dt>Aciertos</dt><dd>{s.winRate === null ? dash : formatPct(s.winRate)}</dd></div>
          <div><dt>Ganadas</dt><dd>{s.wins}</dd></div>
        </dl>
      </section>

      <section className="panel" aria-label="Medias">
        <div className="panel-head"><h2>Por operación</h2></div>
        <dl className="trade-tiles">
          <Tile label="Ganancia media" cents={s.avgWinCents} />
          <Tile label="Pérdida media" cents={s.avgLossCents} />
          <Tile label="Esperanza" cents={s.expectancyCents} />
          <Tile label="Mejor" cents={s.bestCents} />
          <Tile label="Peor" cents={s.worstCents} />
          <div><dt>Profit factor</dt><dd>{s.profitFactor === null ? dash : fmtNum(s.profitFactor)}</dd></div>
        </dl>
        <p className="muted small-note">Esperanza: resultado medio por operación. Profit factor: lo ganado entre lo perdido.</p>
      </section>

      <section className="panel" aria-label="Riesgo">
        <div className="panel-head"><h2>En R</h2><span className="muted">{s.withR} de {s.count} con pérdida máxima</span></div>
        {s.withR > 0 ? (
          <p className="trade-r"><span className="money">{formatR(s.avgR ?? 0)}</span> <span className="muted">de media</span></p>
        ) : (
          <p className="muted">La R sale de la pérdida máxima de tu «sí» en broker.json, del plan o de la que escribas en la operación.</p>
        )}
      </section>

      {curve.length >= 2 && (
        <section className="panel" aria-label="Resultado acumulado">
          <div className="panel-head"><h2>Resultado acumulado</h2></div>
          <p className="muted">
            Máxima caída: <b className={dd.cents > 0 ? 'tone-expense' : ''}>{dd.cents > 0 ? formatUsdSigned(-dd.cents) : formatUsd(0)}</b>
            {dd.cents > 0 && dd.toDay && ` (${dd.fromDay ? `del ${formatDayShort(dd.fromDay)} ` : 'desde el principio '}al ${formatDayShort(dd.toDay)})`}
          </p>
          <LineChart
            ariaLabel="Resultado acumulado por día"
            tableTitle="Ver datos"
            formatY={(v) => formatUsd(Math.round(v * 100)).replace(/,00/, '')}
            formatX={(x) => formatDayShort(toIsoDay(new Date(x)))}
            series={[{
              id: 'equity',
              label: 'Acumulado',
              color: CHART_TRADING,
              mark: 'line',
              format: (v) => formatUsdSigned(Math.round(v * 100)),
              points: curve.map((p) => ({ x: parseIsoDay(p.day).getTime(), y: p.totalCents / 100 })),
            }]}
          />
        </section>
      )}

      <section className="panel" aria-label="Por setup">
        <div className="panel-head"><h2>Por setup</h2></div>
        <ul className="plain-list">
          {setups.map((row) => <SetupRow key={row.setup} setup={row.setup} s={row.summary} />)}
        </ul>
      </section>
      </>
      )}

      {account === 'real' && <FinanceLink pnlUsdCents={all.pnlCents} />}
    </div>
  );
}

const dollars = (cents: number) => formatUsd(cents).replace(/,00/, '');

/** How the period's trades kept to the limits, and the limits themselves (editable). */
function DisciplinePanel({ trades, limits }: { trades: Trade[]; limits: TradeLimits }) {
  const [editing, setEditing] = useState(false);
  const d = discipline(trades, limits);
  const rows: [string, string, boolean][] = [
    ['Con stop', d.trades ? `${d.withStop} de ${d.trades} (${formatPct(d.withStop / d.trades)})` : dash, d.withStop < d.trades],
    [`Pérdida > ${dollars(limits.maxLossPerTradeCents)} en una operación`, String(d.overTradeLoss.length), d.overTradeLoss.length > 0],
    [`Días con pérdida > ${dollars(limits.maxDailyLossCents)}`, String(d.daysOverLoss.length), d.daysOverLoss.length > 0],
    [`Días con más de ${limits.maxTradesPerDay} operaciones`, String(d.daysOverTrades.length), d.daysOverTrades.length > 0],
    [`Entradas fuera de ${limits.noEntriesBefore}–${limits.noEntriesAfter} (Nueva York)`, String(d.outsideWindow.length), d.outsideWindow.length > 0],
  ];
  return (
    <section className="panel" aria-label="Disciplina">
      <div className="panel-head">
        <h2>Disciplina</h2>
        <button type="button" className="btn-small" onClick={() => setEditing(!editing)}>{editing ? 'Cerrar' : 'Límites'}</button>
      </div>
      {editing ? (
        <LimitsForm limits={limits} onDone={() => setEditing(false)} />
      ) : d.trades === 0 ? (
        <p className="muted">Sin operaciones en este periodo.</p>
      ) : (
        <ul className="plain-list">
          {rows.map(([label, value, bad]) => (
            <li key={label} className="plain-row discipline-row">
              <span>{label}</span>
              <span className={`right ${bad ? 'discipline-bad' : ''}`}>{bad && value !== dash ? '✕ ' : ''}{value}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const toText = (cents: number) => (cents / 100).toFixed(2).replace('.', ',').replace(/,00$/, '');

function LimitsForm({ limits, onDone }: { limits: TradeLimits; onDone: () => void }) {
  const [perTrade, setPerTrade] = useState(toText(limits.maxLossPerTradeCents));
  const [perDay, setPerDay] = useState(toText(limits.maxDailyLossCents));
  const [trades, setTrades] = useState(String(limits.maxTradesPerDay));
  const [from, setFrom] = useState(limits.noEntriesBefore);
  const [to, setTo] = useState(limits.noEntriesAfter);
  const [errors, setErrors] = useState<string[]>([]);
  const save = async () => {
    const next = {
      maxLossPerTradeCents: parseUsd(perTrade) ?? -1,
      maxDailyLossCents: parseUsd(perDay) ?? -1,
      maxTradesPerDay: /^\d+$/.test(trades.trim()) ? Number(trades.trim()) : -1,
      noEntriesBefore: from,
      noEntriesAfter: to,
    };
    if (!isTradeLimits({ ...next, id: 'limits', updatedAt: 'x' })) {
      setErrors(['Revisa los límites: importes mayores que 0, de 1 a 50 operaciones, y la hora de inicio antes que la de fin.']);
      return;
    }
    await tradingRepo.saveLimits(next);
    onDone();
  };
  return (
    <div className="stack">
      <p className="muted small">Empiezan con los de tu skill; cambiarlos aquí no cambia la skill. Importes en US$ y horas de Nueva York.</p>
      <div className="field-row">
        <Field label="Por operación"><input type="text" inputMode="decimal" value={perTrade} onChange={(e) => setPerTrade(e.target.value)} /></Field>
        <Field label="Al día"><input type="text" inputMode="decimal" value={perDay} onChange={(e) => setPerDay(e.target.value)} /></Field>
      </div>
      <Field label="Operaciones al día"><input type="text" inputMode="numeric" value={trades} onChange={(e) => setTrades(e.target.value)} /></Field>
      <div className="field-row">
        <Field label="Entradas desde"><input type="time" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="Hasta"><input type="time" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
      </div>
      <Errors errors={errors} />
      <button type="button" className="btn btn-primary" onClick={() => void save()}>Guardar límites</button>
    </div>
  );
}

function Tile({ label, cents }: { label: string; cents: number | null }) {
  return <div><dt>{label}</dt><dd className={`money ${pnlTone(cents)}`}>{usdOrDash(cents)}</dd></div>;
}

function SetupRow({ setup, s }: { setup: string; s: TradeSummary }) {
  return (
    <li>
      <div className="plain-row">
        <span className="tx-text">
          <span className="tx-title">{setup ? setupLabel(setup) : 'Sin setup'}</span>
          <span className="tx-sub">{joinParts(`${s.count} ${s.count === 1 ? 'operación' : 'operaciones'}`, `aciertos ${s.winRate === null ? dash : formatPct(s.winRate)}`, s.avgR !== null && formatR(s.avgR))}</span>
        </span>
        <span className={`money right ${pnlTone(s.pnlCents)}`}>{formatUsdSigned(s.pnlCents)}</span>
      </div>
    </li>
  );
}

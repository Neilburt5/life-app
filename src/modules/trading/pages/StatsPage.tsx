import { CHART_TRADING } from '../../../shared/charts/colors';
import { LineChart } from '../../../shared/charts/LineChart';
import { formatDayShort, parseIsoDay, toIsoDay } from '../../../shared/dates';
import { Empty, Loading } from '../../../shared/ui';
import { FinanceLink } from '../components/FinanceLink';
import { TradingHeader } from '../components/TradingHeader';
import { useShownAccount } from '../data/settings';
import { ACCOUNT_LABELS, setupLabel } from '../domain/labels';
import { formatPct, formatR, formatUsd, formatUsdSigned, pnlTone } from '../domain/money';
import { bySetup, equityCurve, summarize, type TradeSummary } from '../domain/stats';
import { useTradeBook } from '../hooks/useTrading';
import { joinParts } from '../../../shared/text';

const dash = '–';
const usdOrDash = (c: number | null) => (c === null ? dash : formatUsdSigned(c));
const fmtNum = (n: number) => new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 }).format(n);

/** Estadísticas of the closed trades of one account: result, hit rate, averages, R, by setup, and the curve. */
export function StatsPage() {
  const account = useShownAccount();
  const book = useTradeBook(account);
  if (!account || !book) return <><TradingHeader account={account} /><Loading /></>;

  const s = summarize(book.trades);
  if (s.count === 0) {
    return (
      <div className="screen">
        <TradingHeader account={account} />
        <Empty text={`Las estadísticas aparecen con la primera operación cerrada en ${ACCOUNT_LABELS[account].toLowerCase()}.`} to="/inversiones/importar" cta="Importar" />
      </div>
    );
  }
  const curve = equityCurve(book.trades);
  const setups = bySetup(book.trades);

  return (
    <div className="screen">
      <TradingHeader account={account} />

      <section className="hero compact" aria-label="Resultado">
        <span className="hero-label">Resultado {ACCOUNT_LABELS[account].toLowerCase()}</span>
        <span className="hero-amount money total">{formatUsdSigned(s.pnlCents)}</span>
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
        <div className="panel-head"><h2>En R</h2><span className="muted">{s.withR} con plan</span></div>
        {s.withR > 0 ? (
          <p className="trade-r"><span className="money">{formatR(s.avgR ?? 0)}</span> <span className="muted">de media</span></p>
        ) : (
          <p className="muted">Importa el plan.json de cada operación para ver cuánto ganas o pierdes por cada unidad de riesgo.</p>
        )}
      </section>

      {curve.length >= 2 && (
        <section className="panel" aria-label="Resultado acumulado">
          <div className="panel-head"><h2>Resultado acumulado</h2></div>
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

      {account === 'real' && <FinanceLink pnlUsdCents={s.pnlCents} />}

      <section className="panel" aria-label="Por setup">
        <div className="panel-head"><h2>Por setup</h2></div>
        <ul className="plain-list">
          {setups.map((row) => <SetupRow key={row.setup} setup={row.setup} s={row.summary} />)}
        </ul>
      </section>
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
          <span className="tx-title">{setup ? setupLabel(setup) : 'Sin plan'}</span>
          <span className="tx-sub">{joinParts(`${s.count} ${s.count === 1 ? 'operación' : 'operaciones'}`, `aciertos ${s.winRate === null ? dash : formatPct(s.winRate)}`, s.avgR !== null && formatR(s.avgR))}</span>
        </span>
        <span className={`money right ${pnlTone(s.pnlCents)}`}>{formatUsdSigned(s.pnlCents)}</span>
      </div>
    </li>
  );
}

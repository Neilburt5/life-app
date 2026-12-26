import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDayLong, formatDayShort } from '../../../shared/dates';
import { joinParts } from '../../../shared/text';
import { Empty, Loading } from '../../../shared/ui';
import { TradingHeader } from '../components/TradingHeader';
import { useShownAccount } from '../data/settings';
import { ACCOUNT_LABELS, DECISION_LABELS, setupLabel } from '../domain/labels';
import { formatEurSigned, formatQty, formatR, formatUsd, formatUsdSigned, pnlTone, toEurCents } from '../domain/money';
import { toMadrid } from '../domain/time';
import { openTrades, type Trade, tradesByDay } from '../domain/trades';
import { EVENT_STATUSES, type TradeDecision } from '../domain/types';
import { useDecisions, useTradeBook } from '../hooks/useTrading';
import { MoreList } from '../../../shared/SectionHeader';
import { tradingSections } from '../components/tradingSections';

const PAGE = 20;

const shares = (qty: number) => `${formatQty(qty)} ${qty === 1 ? 'acción' : 'acciones'}`;
/** "16:15" in Madrid from the skill's New York time. */
const clock = (at: string | null) => (at ? toMadrid(at).time : '');
const tradeLink = (t: Trade) => `/inversiones/operacion/${encodeURIComponent(t.id)}`;

/** Diario: open positions, closed trades by day with the day's result, then events. One account at a time. */
export function JournalPage() {
  const account = useShownAccount();
  const book = useTradeBook(account);
  const decisions = useDecisions(account);
  const [shown, setShown] = useState(PAGE);
  const newTrade = <Link to="/inversiones/nueva" className="btn-small">A mano</Link>;
  if (!account || !book || !decisions) return <><TradingHeader account={account} /><Loading /></>;
  const events = decisions.filter((d) => EVENT_STATUSES.includes(d.status)).sort((a, b) => b.at.localeCompare(a.at));

  if (book.trades.length === 0) {
    return (
      <div className="screen">
        <TradingHeader account={account} action={newTrade} />
        <MoreList sections={tradingSections} />
        <Empty text={`Aún no hay operaciones en ${ACCOUNT_LABELS[account].toLowerCase()}. Importa el broker.json del day-trader-skill o apunta una a mano.`} to="/inversiones/importar" cta="Importar" />
        <Events events={events} />
      </div>
    );
  }

  const open = openTrades(book.trades);
  const days = tradesByDay(book.trades);
  return (
    <div className="screen">
      <TradingHeader account={account} action={newTrade} />
      <MoreList sections={tradingSections} />

      {open.length > 0 && (
        <section className="panel" aria-label="Posiciones abiertas">
          <div className="panel-head"><h2>Abiertas</h2><span className="muted">{open.length}</span></div>
          <ul className="plain-list">
            {open.map((t) => (
              <li key={t.id}>
                <Link to={tradeLink(t)} className="plain-row row-link">
                  <span className="tx-text">
                    <span className="tx-title">{t.symbol}</span>
                    <span className="tx-sub">{joinParts(`${shares(t.openQty)} desde el ${formatDayShort(toMadrid(t.openedAt).day)}`, `media ${formatUsd(t.avgEntryCents)}`, t.source === 'manual' ? 'A mano' : '')}</span>
                  </span>
                  <span className="money right">{formatUsd(Math.round(t.openQty * t.avgEntryCents))}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="muted small-note">Sin resultado hasta que se cierren: la app no consulta cotizaciones.</p>
        </section>
      )}

      {days.length === 0 && <p className="muted">Todavía no hay operaciones cerradas.</p>}
      {days.slice(0, shown).map((d) => (
        <section key={d.day} className="panel" aria-label={formatDayLong(d.day)}>
          <div className="panel-head">
            <h2 className="trade-day">{formatDayLong(d.day)}</h2>
            <span className={`money ${pnlTone(d.pnlCents)}`}>{formatUsdSigned(d.pnlCents)}</span>
          </div>
          <ul className="plain-list">
            {d.trades.map((t) => <TradeRow key={t.id} trade={t} />)}
          </ul>
        </section>
      ))}
      {days.length > shown && <button type="button" className="btn btn-secondary" onClick={() => setShown(shown + PAGE)}>Ver días anteriores</button>}
      {book.orphanSells > 0 && (
        <p className="muted small">{book.orphanSells === 1 ? 'Una venta no tiene' : `${book.orphanSells} ventas no tienen`} compra importada antes y no cuentan.</p>
      )}
      <Events events={events} />
    </div>
  );
}

/** Orders you declined, the broker card denied, or that failed: kept as events, never as trades. */
function Events({ events }: { events: TradeDecision[] }) {
  const [all, setAll] = useState(false);
  if (events.length === 0) return null;
  const list = all ? events : events.slice(0, 5);
  return (
    <section className="panel" aria-label="Eventos">
      <div className="panel-head"><h2>Órdenes no ejecutadas</h2><span className="muted">{events.length}</span></div>
      <ul className="plain-list">
        {list.map((e) => {
          const m = toMadrid(e.at);
          return (
            <li key={e.id} className="plain-row">
              <span className="tx-text">
                <span className="tx-title">{e.symbol || 'Orden'} <span className="muted trade-time">{formatDayShort(m.day)}, {m.time}</span></span>
                <span className="tx-sub">{joinParts(DECISION_LABELS[e.status], e.text)}</span>
              </span>
            </li>
          );
        })}
      </ul>
      {events.length > list.length && <button type="button" className="link-quiet" onClick={() => setAll(true)}>Ver todas</button>}
    </section>
  );
}

function TradeRow({ trade: t }: { trade: Trade }) {
  const tags = joinParts(t.setup ? setupLabel(t.setup) : '', t.source === 'manual' ? 'A mano' : '', t.note?.note ? 'Con nota' : '');
  return (
    <li>
      <Link to={tradeLink(t)} className="plain-row row-link">
        <span className="tx-text">
          <span className="tx-title">{t.symbol} <span className="muted trade-time">{clock(t.openedAt)}–{clock(t.closedAt)}</span></span>
          <span className="tx-sub">
            {shares(t.qty)} · {formatUsd(t.avgEntryCents)} → {formatUsd(t.avgExitCents ?? 0)}
            {t.entryDay !== t.exitDay ? ` · desde el ${formatDayShort(toMadrid(t.openedAt).day)}` : ''}
          </span>
          {tags && <span className="tx-sub">{tags}</span>}
        </span>
        <span className="right">
          <span className={`money ${pnlTone(t.pnlCents)}`}>{formatUsdSigned(t.pnlCents ?? 0)}</span>
          {t.eurPerUsd !== null && <span className="rate">{formatEurSigned(toEurCents(t.pnlCents ?? 0, t.eurPerUsd))}</span>}
          {t.r !== null && <span className="rate">{formatR(t.r)}</span>}
        </span>
      </Link>
    </li>
  );
}

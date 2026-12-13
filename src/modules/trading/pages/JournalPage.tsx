import { useState } from 'react';
import { formatDayLong, formatDayShort } from '../../../shared/dates';
import { Empty, Loading } from '../../../shared/ui';
import { TradingHeader } from '../components/TradingHeader';
import { useShownAccount } from '../data/settings';
import { ACCOUNT_LABELS, setupLabel } from '../domain/labels';
import { formatQty, formatR, formatUsd, formatUsdSigned, pnlTone } from '../domain/money';
import { openTrades, type Trade, tradesByDay } from '../domain/trades';
import { useTradeBook } from '../hooks/useTrading';

const PAGE = 20;

const shares = (qty: number) => `${formatQty(qty)} ${qty === 1 ? 'acción' : 'acciones'}`;
/** "10:15" from the skill's New York time. */
const nyClock = (at: string | null) => (at ? at.slice(11, 16) : '');

/** Diario: open positions, then closed trades by day with the day's result. One account at a time. */
export function JournalPage() {
  const account = useShownAccount();
  const book = useTradeBook(account);
  const [shown, setShown] = useState(PAGE);
  if (!account || !book) return <><TradingHeader account={account} /><Loading /></>;

  if (book.trades.length === 0) {
    return (
      <div className="screen">
        <TradingHeader account={account} />
        <Empty text={`Aún no hay operaciones en ${ACCOUNT_LABELS[account].toLowerCase()}. Importa el broker.json del day-trader-skill.`} to="/inversiones/importar" cta="Importar" />
      </div>
    );
  }

  const open = openTrades(book.trades);
  const days = tradesByDay(book.trades);
  return (
    <div className="screen">
      <TradingHeader account={account} />

      {open.length > 0 && (
        <section className="panel" aria-label="Posiciones abiertas">
          <div className="panel-head"><h2>Abiertas</h2><span className="muted">{open.length}</span></div>
          <ul className="plain-list">
            {open.map((t) => (
              <li key={t.id}>
                <div className="plain-row">
                  <span className="tx-text">
                    <span className="tx-title">{t.symbol}</span>
                    <span className="tx-sub">{shares(t.openQty)} desde el {formatDayShort(t.entryDay)} · media {formatUsd(t.avgEntryCents)}</span>
                  </span>
                  <span className="money right">{formatUsd(Math.round(t.openQty * t.avgEntryCents))}</span>
                </div>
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
    </div>
  );
}

function TradeRow({ trade: t }: { trade: Trade }) {
  const plan = t.plan ? setupLabel(t.plan.setup) : null;
  return (
    <li>
      <div className="plain-row">
        <span className="tx-text">
          <span className="tx-title">{t.symbol} <span className="muted trade-time">{nyClock(t.openedAt)}–{nyClock(t.closedAt)}</span></span>
          <span className="tx-sub">
            {shares(t.qty)} · {formatUsd(t.avgEntryCents)} → {formatUsd(t.avgExitCents ?? 0)}
            {t.entryDay !== t.exitDay ? ` · desde el ${formatDayShort(t.entryDay)}` : ''}
          </span>
          {plan && <span className="tx-sub">{plan}</span>}
        </span>
        <span className="right">
          <span className={`money ${pnlTone(t.pnlCents)}`}>{formatUsdSigned(t.pnlCents ?? 0)}</span>
          {t.r !== null && <span className="rate">{formatR(t.r)}</span>}
        </span>
      </div>
    </li>
  );
}

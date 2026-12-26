import { Link } from 'react-router-dom';
import { CategoryBars } from '../components/CategoryBars';
import { TransactionRow } from '../components/TransactionRow';
import { FinanceHeader } from '../components/FinanceHeader';
import { Loading } from '../../../shared/ui';
import { Money } from '../components/Money';
import { UpcomingList } from '../components/UpcomingList';
import { netWorth } from '../domain/balances';
import { formatDayShort, formatMonth, monthKey, todayIso } from '../../../shared/dates';
import { repo } from '../data/repository';
import { sortTransactions, summarizeMonth } from '../domain/monthly';
import { chargeStatus, describeDue, upcomingCharges } from '../domain/subscriptions';
import { useFinanceData } from '../hooks/useFinanceData';
import { useAccountNames } from '../hooks/useAccountNames';

export function FinanceHome() {
  const data = useFinanceData();
  const accountName = useAccountNames(data?.accounts);
  if (!data) return <Loading />;

  const today = todayIso();
  const month = monthKey(today);
  const nw = netWorth(data.accounts, data.transactions, data.investments);
  const summary = summarizeMonth(data.transactions, month);
  const upcoming = upcomingCharges(data.subscriptions, today, 14);
  const recent = sortTransactions(data.transactions).slice(0, 5);

  if (data.accounts.length === 0) {
    return (
      <div className="screen">
        <FinanceHeader canAdd={false} />
        <div className="empty">
          <p>Apunta tus gastos, ingresos, suscripciones e inversiones, y mira cuánto ahorras cada mes.</p>
          <p>¿Vienes de Mis Finanzas? Trae tus datos desde Ajustes.</p>
          <Link className="btn btn-primary" to="/ajustes">Importar copia de Mis Finanzas</Link>
          <button type="button" className="btn btn-secondary" onClick={() => void repo.ensureDefaultAccount()}>
            Empezar desde cero
          </button>
        </div>
      </div>
    );
  }

  const dueNow = upcoming.some((sub) => ['today', 'overdue'].includes(chargeStatus(sub, today)));
  const next = upcoming[0];

  /*
   * Bento (T85): glass tiles of different sizes over the ledger backdrop. Tiles that open a screen
   * are links marked data-expand, so they grow into it.
   */
  return (
    <div className="screen screen-wide">
      <FinanceHeader />

      <div className="bento">
        <Link to="/finanzas/patrimonio" data-expand className="tile tile-wide tile-hero">
          <span className="hero-label">Patrimonio</span>
          <Money count cents={nw.total} className="hero-amount total" />
          <dl className="hero-split">
            <div><dt>Disponible</dt><dd><Money count cents={nw.liquid} /></dd></div>
            <div><dt>Ahorro</dt><dd><Money count cents={nw.savings} /></dd></div>
            <div><dt>Invertido</dt><dd><Money count cents={nw.investments} /></dd></div>
          </dl>
        </Link>

        <h2 className="bento-title">{formatMonth(month)}</h2>
        <Link to="/finanzas/movimientos" data-expand className="tile glass">
          <span className="tile-label">Ingresos</span>
          <Money count cents={summary.income} tone="income" className="tile-amount" />
        </Link>
        <Link to="/finanzas/movimientos" data-expand className="tile glass">
          <span className="tile-label">Gastos</span>
          <Money count cents={summary.expense} tone="expense" className="tile-amount" />
        </Link>
        <Link to="/finanzas/movimientos" data-expand className={`tile glass${next && !dueNow ? '' : ' tile-wide'}`}>
          <span className="tile-label">Ahorrado este mes</span>
          <Money count cents={summary.net} tone="auto" signed className="tile-amount total" />
          {summary.savingsRate !== null && <span className="tile-note">{Math.round(summary.savingsRate * 100)} % de lo ingresado</span>}
        </Link>
        {next && !dueNow && (
          <Link to="/finanzas/suscripciones" data-expand className="tile glass">
            <span className="tile-label">Próximo cobro</span>
            <span className="tile-name">{next.name}</span>
            <span className="tile-note">{describeDue(next.nextCharge, today)} · {formatDayShort(next.nextCharge)}</span>
            <Money cents={next.amount} className="tile-small-amount" />
          </Link>
        )}
        {dueNow && (
          <section className="tile tile-wide glass" aria-label="Próximos cobros">
            <div className="panel-head">
              <h2>Próximos cobros</h2>
              <Link to="/finanzas/suscripciones" className="link-quiet">Todas</Link>
            </div>
            <UpcomingList subs={upcoming} today={today} />
          </section>
        )}

        {summary.expenseByCategory.length > 0 && (
          <Link to="/finanzas/movimientos" data-expand className="tile tile-wide glass">
            <span className="tile-label">En qué se va el dinero</span>
            <CategoryBars items={summary.expenseByCategory.slice(0, 5)} total={summary.expense} tone="expense" />
          </Link>
        )}

        <section className="tile tile-wide glass" aria-label="Últimos movimientos">
          <div className="panel-head">
            <h2>Últimos movimientos</h2>
            {recent.length > 0 && <Link to="/finanzas/movimientos" className="link-quiet">Todos</Link>}
          </div>
          {recent.length === 0 ? (
            <p className="muted">Aún no hay movimientos. Toca + para apuntar el primero.</p>
          ) : (
            <ul className="tx-list">
              {recent.map((t) => <TransactionRow key={t.id} tx={t} accountName={accountName} />)}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

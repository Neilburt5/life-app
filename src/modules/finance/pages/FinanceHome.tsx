import { Link } from 'react-router-dom';
import { CategoryBars } from '../components/CategoryBars';
import { TransactionRow } from '../components/TransactionRow';
import { FinanceHeader } from '../components/FinanceHeader';
import { Loading } from '../../../shared/ui';
import { Money } from '../components/Money';
import { UpcomingList } from '../components/UpcomingList';
import { netWorth } from '../domain/balances';
import { formatMonth, monthKey, todayIso } from '../../../shared/dates';
import { repo } from '../data/repository';
import { sortTransactions, summarizeMonth } from '../domain/monthly';
import { upcomingCharges } from '../domain/subscriptions';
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

  return (
    <div className="screen">
      <FinanceHeader />

      <section className="hero" aria-label="Patrimonio">
        <span className="hero-label">Patrimonio</span>
        <Money count cents={nw.total} className="hero-amount total" />
        <dl className="hero-split">
          <div><dt>Disponible</dt><dd><Money count cents={nw.liquid} /></dd></div>
          <div><dt>Ahorro</dt><dd><Money count cents={nw.savings} /></dd></div>
          <div><dt>Invertido</dt><dd><Money count cents={nw.investments} /></dd></div>
        </dl>
      </section>

      <section className="panel" aria-label="Este mes">
        <div className="panel-head">
          <h2>{formatMonth(month)}</h2>
          <Link to="/finanzas/movimientos" className="link-quiet">Ver mes</Link>
        </div>
        <dl className="month-grid">
          <div><dt>Ingresos</dt><dd><Money count cents={summary.income} tone="income" /></dd></div>
          <div><dt>Gastos</dt><dd><Money count cents={summary.expense} tone="expense" /></dd></div>
          <div className="month-net">
            <dt>Ahorrado este mes</dt>
            <dd>
              <Money count cents={summary.net} tone="auto" signed className="total" />
              {summary.savingsRate !== null && (
                <span className="rate">{Math.round(summary.savingsRate * 100)} % de lo ingresado</span>
              )}
            </dd>
          </div>
        </dl>
      </section>

      {upcoming.length > 0 && (
        <section className="panel" aria-label="Próximos cobros">
          <div className="panel-head">
            <h2>Próximos cobros</h2>
            <Link to="/finanzas/suscripciones" className="link-quiet">Todas</Link>
          </div>
          <UpcomingList subs={upcoming} today={today} />
        </section>
      )}

      {summary.expenseByCategory.length > 0 && (
        <section className="panel" aria-label="En qué se va el dinero">
          <div className="panel-head">
            <h2>En qué se va el dinero</h2>
          </div>
          <CategoryBars items={summary.expenseByCategory.slice(0, 5)} total={summary.expense} tone="expense" />
        </section>
      )}

      <section className="panel" aria-label="Últimos movimientos">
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
  );
}

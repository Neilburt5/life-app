import { Link } from 'react-router-dom';
import { formatMonth, monthKey } from '../../../shared/dates';
import { summarizeMonth } from '../domain/monthly';
import { useFinanceData } from '../hooks/useFinanceData';
import { Money } from './Money';

/** Hoy: this month's spending and what is left over. */
export function TodayFinanceCard({ today }: { today: string }) {
  const data = useFinanceData();
  if (!data || data.accounts.length === 0) return null;
  const month = monthKey(today);
  const summary = summarizeMonth(data.transactions, month);
  return (
    <Link to="/finanzas" data-expand className="panel today-card" aria-label="Finanzas de este mes">
      <div className="panel-head">
        <h2>Finanzas · {formatMonth(month)}</h2>
        <span className="nav-chevron" aria-hidden="true">›</span>
      </div>
      <dl className="month-grid">
        <div><dt>Gastado</dt><dd><Money count cents={summary.expense} tone="expense" /></dd></div>
        <div><dt>Ahorrado</dt><dd><Money count cents={summary.net} tone="auto" signed className="total" /></dd></div>
      </dl>
    </Link>
  );
}

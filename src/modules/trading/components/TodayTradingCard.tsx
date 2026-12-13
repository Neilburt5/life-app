import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { db } from '../../../data/db';
import type { IsoDay } from '../../../shared/dates';
import { ACCOUNT_LABELS } from '../domain/labels';
import { formatUsdSigned, pnlTone } from '../domain/money';
import { buildTrades, dayPnl } from '../domain/trades';
import { ACCOUNTS } from '../domain/types';

/**
 * Hoy → Inversiones: the result of trades closed today, one line per account (never added together).
 * Only on days with closed trades. The skill's day is New York's, which is the same calendar day as
 * Madrid during the session.
 */
export function TodayTradingCard({ today }: { today: IsoDay }) {
  const fills = useLiveQuery(() => db.tradeFills.toArray(), []);
  const plans = useLiveQuery(() => db.tradePlans.toArray(), []);
  const rows = useMemo(() => {
    if (!fills || !plans || !fills.some((f) => f.day === today)) return [];
    return ACCOUNTS.map((a) => ({ account: a, ...dayPnl(buildTrades(fills.filter((f) => f.account === a), plans).trades, today) }))
      .filter((r) => r.count > 0);
  }, [fills, plans, today]);
  if (rows.length === 0) return null;

  return (
    <section className="panel today-card" aria-label="Inversiones">
      <div className="panel-head">
        <h2>Inversiones</h2>
        <Link to="/inversiones" className="nav-chevron" aria-label="Ir a Inversiones">›</Link>
      </div>
      <ul className="plain-list">
        {rows.map((r) => (
          <li key={r.account}>
            <div className="plain-row">
              <span className="tx-text">
                <span className="tx-title">{ACCOUNT_LABELS[r.account]}</span>
                <span className="tx-sub">{r.count} {r.count === 1 ? 'operación cerrada hoy' : 'operaciones cerradas hoy'}</span>
              </span>
              <span className={`money right ${pnlTone(r.pnlCents)}`}>{formatUsdSigned(r.pnlCents)}</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

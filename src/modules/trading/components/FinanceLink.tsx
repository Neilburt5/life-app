import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { db } from '../../../data/db';
import { formatDayShort, todayIso } from '../../../shared/dates';
import { Errors, Field } from '../../../shared/ui';
import { formatMoney, parseMoney } from '../../finance/domain/money';
import { tradingRepo } from '../data/repository';
import { FINANCE_INVESTMENT_ID, FINANCE_INVESTMENT_NAME, formatRate, parseRate } from '../domain/finance';
import { formatUsdSigned } from '../domain/money';

/** Real account only: put its closed result into Finanzas → Patrimonio, at a rate the owner types (the app is offline). */
export function FinanceLink({ pnlUsdCents }: { pnlUsdCents: number }) {
  const linked = useLiveQuery(async () => (await db.financeInvestments.get(FINANCE_INVESTMENT_ID)) ?? null, []);
  const lastRate = useLiveQuery(() => tradingRepo.lastRate(), []);
  const [open, setOpen] = useState(false);
  const [rate, setRate] = useState('');
  const [invested, setInvested] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState<number | null>(null);
  if (linked === undefined || lastRate === undefined) return null;

  const start = () => {
    setRate(lastRate ? formatRate(lastRate) : '');
    setInvested('');
    setErrors([]);
    setSaved(null);
    setOpen(true);
  };

  const save = async () => {
    const r = parseRate(rate);
    const inv = linked ? null : parseMoney(invested);
    const errs: string[] = [];
    if (r === null) errs.push('Escribe cuántos euros vale un dólar, por ejemplo 0,92.');
    if (!linked && inv === null) errs.push('Escribe cuánto dinero metiste en la cuenta real, en euros.');
    setErrors(errs);
    if (errs.length > 0 || r === null) return;
    const result = await tradingRepo.syncFinance({ investedCents: inv, pnlUsdCents, eurPerUsd: r, today: todayIso() });
    setSaved(result.value);
    setOpen(false);
  };

  return (
    <section className="panel stack" aria-label="Patrimonio">
      <div className="panel-head"><h2>Patrimonio</h2></div>
      {linked ? (
        <p className="muted">
          En Finanzas como «{linked.name}»: <span className="money">{formatMoney(linked.value)}</span>, actualizado el {formatDayShort(linked.valuedOn)}.
        </p>
      ) : (
        <p className="muted">Añade la cuenta real a tu patrimonio en Finanzas. Paper nunca se suma.</p>
      )}
      {saved !== null && <p className="notice">Patrimonio actualizado: {formatMoney(saved)}.</p>}
      {open ? (
        <>
          <p className="muted small">Resultado cerrado: <span className="money">{formatUsdSigned(pnlUsdCents)}</span>. Las posiciones abiertas cuentan a precio de compra.</p>
          <Field label="1 US$ son (€)" hint="La app no consulta el cambio: escríbelo tú.">
            <input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="0,92" />
          </Field>
          {!linked && (
            <Field label="Dinero que metiste en la cuenta (€)" hint={`Se crea «${FINANCE_INVESTMENT_NAME}» en Patrimonio; luego puedes cambiarlo allí.`}>
              <input inputMode="decimal" value={invested} onChange={(e) => setInvested(e.target.value)} placeholder="0,00" />
            </Field>
          )}
          <Errors errors={errors} />
          <div className="form-actions">
            <button type="button" className="btn btn-primary" onClick={() => void save()}>{linked ? 'Actualizar en Finanzas' : 'Añadir a Finanzas'}</button>
            <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>Cancelar</button>
          </div>
        </>
      ) : (
        <div className="form-actions">
          <button type="button" className="btn btn-secondary" onClick={start}>{linked ? 'Actualizar en Finanzas' : 'Añadir a Finanzas'}</button>
          {linked && <Link to="/finanzas/patrimonio" className="link-quiet">Ver patrimonio</Link>}
        </div>
      )}
    </section>
  );
}

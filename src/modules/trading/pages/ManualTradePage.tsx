import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../../../data/db';
import { todayIso } from '../../../shared/dates';
import { Errors, Field, Loading, PageHeader, Segmented } from '../../../shared/ui';
import { tradingRepo } from '../data/repository';
import { setShownAccount, useShownAccount } from '../data/settings';
import { formatRate, parseRate } from '../domain/finance';
import { ACCOUNT_LABELS, setupLabel } from '../domain/labels';
import { knownSetups, validateManualTrade, type ManualTradeDraft } from '../domain/manual';
import { parseUsd } from '../domain/money';
import { ACCOUNTS, type TradeAccount } from '../domain/types';

/** A trade done outside the skill, typed by hand in Madrid time. */
export function ManualTradePage() {
  const account = useShownAccount();
  const lastRate = useLiveQuery(() => tradingRepo.lastRate(), []);
  const setups = useLiveQuery(async () => {
    const [notes, plans] = await Promise.all([db.tradeNotes.toArray(), db.tradePlans.toArray()]);
    return knownSetups([...notes.map((n) => n.setup), ...plans.map((p) => p.setup)]);
  }, []);
  if (!account || lastRate === undefined || !setups) return <div className="screen"><PageHeader title="Operación a mano" back /><Loading /></div>;
  return <ManualForm account={account} lastRate={lastRate} setups={setups} />;
}

const num = (text: string) => Number(text.trim().replace(',', '.'));

function ManualForm({ account: shown, lastRate, setups }: { account: TradeAccount; lastRate: number | null; setups: string[] }) {
  const navigate = useNavigate();
  const [account, setAccount] = useState<TradeAccount>(shown);
  const [symbol, setSymbol] = useState('');
  const [qty, setQty] = useState('');
  const [day, setDay] = useState(todayIso());
  const [entryTime, setEntryTime] = useState('');
  const [entry, setEntry] = useState('');
  const [closed, setClosed] = useState(true);
  const [exitDay, setExitDay] = useState(todayIso());
  const [exitTime, setExitTime] = useState('');
  const [exit, setExit] = useState('');
  const [maxLoss, setMaxLoss] = useState('');
  const [setup, setSetup] = useState('');
  const [note, setNote] = useState('');
  const [rate, setRate] = useState(lastRate ? formatRate(lastRate) : '');
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const draft: ManualTradeDraft = {
      account,
      symbol: symbol.trim().toUpperCase(),
      qty: qty.trim() === '' ? NaN : num(qty),
      entryDay: day,
      entryTime,
      entryCents: parseUsd(entry) ?? 0,
      exit: closed ? { day: exitDay, time: exitTime, priceCents: parseUsd(exit) ?? 0 } : null,
      eurPerUsd: rate.trim() === '' ? null : parseRate(rate) ?? -1,
    };
    const loss = maxLoss.trim() === '' ? null : parseUsd(maxLoss);
    const found = [...validateManualTrade(draft), ...(maxLoss.trim() !== '' && loss === null ? ['Escribe la pérdida máxima en dólares, por ejemplo 5.'] : [])];
    setErrors(found);
    if (found.length > 0) return;
    setSaving(true);
    try {
      const id = await tradingRepo.addManualTrade(draft, { note, setup, maxLossCents: loss });
      await setShownAccount(account);
      navigate(`/inversiones/operacion/${encodeURIComponent(id)}`, { replace: true });
    } catch (e) {
      setErrors([e instanceof Error ? e.message : 'No se pudo guardar.']);
      setSaving(false);
    }
  };

  return (
    <div className="screen form-screen">
      <PageHeader title="Operación a mano" back />
      <p className="muted small">Para lo que hagas fuera de la skill. Horas de Madrid; la app las pasa a Nueva York.</p>

      <Field label="Cuenta" hint="Paper y real nunca se suman.">
        <Segmented label="Cuenta" value={account} onChange={setAccount} choices={ACCOUNTS.map((a) => ({ value: a, label: ACCOUNT_LABELS[a] }))} />
      </Field>
      <div className="field-row">
        <Field label="Símbolo">
          <input type="text" value={symbol} onChange={(e) => setSymbol(e.target.value.toUpperCase())} placeholder="TSLA" maxLength={12} autoCapitalize="characters" autoCorrect="off" />
        </Field>
        <Field label="Acciones">
          <input type="text" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="8" />
        </Field>
      </div>

      <h2 className="form-section">Entrada</h2>
      <div className="field-row">
        <Field label="Día"><input type="date" value={day} onChange={(e) => { setDay(e.target.value); setExitDay(e.target.value); }} /></Field>
        <Field label="Hora"><input type="time" value={entryTime} onChange={(e) => setEntryTime(e.target.value)} /></Field>
      </div>
      <Field label="Precio (US$)"><input type="text" inputMode="decimal" value={entry} onChange={(e) => setEntry(e.target.value)} placeholder="364,20" /></Field>

      <h2 className="form-section">Salida</h2>
      <Segmented label="Estado" value={closed ? 'closed' : 'open'} onChange={(v) => setClosed(v === 'closed')} choices={[{ value: 'closed', label: 'Cerrada' }, { value: 'open', label: 'Sigue abierta' }]} />
      {closed && (
        <>
          <div className="field-row">
            <Field label="Día"><input type="date" value={exitDay} onChange={(e) => setExitDay(e.target.value)} /></Field>
            <Field label="Hora"><input type="time" value={exitTime} onChange={(e) => setExitTime(e.target.value)} /></Field>
          </div>
          <Field label="Precio (US$)"><input type="text" inputMode="decimal" value={exit} onChange={(e) => setExit(e.target.value)} placeholder="370,04" /></Field>
        </>
      )}

      <h2 className="form-section">Opcional</h2>
      <div className="field-row">
        <Field label="Pérdida máx. US$" hint="Para la R y la disciplina.">
          <input type="text" inputMode="decimal" value={maxLoss} onChange={(e) => setMaxLoss(e.target.value)} placeholder="5" />
        </Field>
        <Field label="Cambio €/US$">
          <input type="text" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="0,92" />
        </Field>
      </div>
      <Field label="Setup">
        <input type="text" value={setup} onChange={(e) => setSetup(e.target.value)} placeholder="ORB, bandera…" maxLength={40} />
      </Field>
      {setups.length > 0 && (
        <div className="chips" role="group" aria-label="Setups usados">
          {setups.slice(0, 8).map((s) => <button key={s} type="button" className="chip" aria-pressed={s.toLowerCase() === setup.trim().toLowerCase()} onClick={() => setSetup(s)}>{setupLabel(s)}</button>)}
        </div>
      )}
      <Field label="Nota">
        <textarea className="textarea" value={note} maxLength={2000} rows={2} onChange={(e) => setNote(e.target.value)} />
      </Field>

      <Errors errors={errors} />
      <div className="form-actions">
        <button type="button" className="btn btn-primary" onClick={() => void save()} disabled={saving}>Guardar operación</button>
      </div>
    </div>
  );
}

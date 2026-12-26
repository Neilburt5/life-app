import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { db } from '../../../data/db';
import { formatDayLong, todayIso } from '../../../shared/dates';
import { joinParts } from '../../../shared/text';
import { DeleteButton, Errors, Field, Loading, PageHeader } from '../../../shared/ui';
import { tradingRepo } from '../data/repository';
import { formatRate, parseRate } from '../domain/finance';
import { ACCOUNT_LABELS, setupLabel } from '../domain/labels';
import { knownSetups } from '../domain/manual';
import { formatEurSigned, formatQty, formatR, formatUsd, formatUsdSigned, parseUsd, pnlTone, toEurCents } from '../domain/money';
import { instantOf, madridToNy, nyDay, toMadrid } from '../domain/time';
import type { Trade } from '../domain/trades';
import { useShownAccount } from '../data/settings';
import { useTradeBook } from '../hooks/useTrading';

const RISK_FROM: Record<NonNullable<Trade['riskFrom']>, string> = {
  note: 'la que escribiste',
  approval: 'la de tu «sí» en la skill',
  plan: 'la del plan',
};

const madrid = (at: string) => {
  const m = toMadrid(at);
  return `${formatDayLong(m.day)}, ${m.time}`;
};

/** One trade: what happened (Madrid times, USD and EUR, R) and the owner's note, setup, rate and max loss. */
export function TradePage() {
  const { id = '' } = useParams();
  const account = useShownAccount();
  const book = useTradeBook(account);
  const setups = useLiveQuery(async () => {
    const [notes, plans] = await Promise.all([db.tradeNotes.toArray(), db.tradePlans.toArray()]);
    return knownSetups([...notes.map((n) => n.setup), ...plans.map((p) => p.setup)]);
  }, []);
  if (!book || !setups) return <div className="screen"><PageHeader title="Operación" back /><Loading /></div>;
  const trade = book.trades.find((t) => t.id === id);
  if (!trade) return <div className="screen"><PageHeader title="Operación" back /><p className="muted">Esta operación ya no está (o es de la otra cuenta).</p></div>;
  return <TradeEditor key={trade.id} trade={trade} setups={setups} />;
}

function TradeEditor({ trade: t, setups }: { trade: Trade; setups: string[] }) {
  const navigate = useNavigate();
  const [note, setNote] = useState(t.note?.note ?? '');
  const [setup, setSetup] = useState(t.note?.setup ?? '');
  const [rate, setRate] = useState(t.note?.eurPerUsd ? formatRate(t.note.eurPerUsd) : '');
  const [maxLoss, setMaxLoss] = useState(t.note?.maxLossCents ? (t.note.maxLossCents / 100).toFixed(2).replace('.', ',') : '');
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const closed = t.pnlCents !== null;
  const fillRate = t.note?.eurPerUsd ? null : t.eurPerUsd;

  const save = async () => {
    const r = rate.trim() === '' ? null : parseRate(rate);
    const loss = maxLoss.trim() === '' ? null : parseUsd(maxLoss);
    const found = [
      ...(rate.trim() !== '' && r === null ? ['Escribe el cambio como 0,92.'] : []),
      ...(maxLoss.trim() !== '' && loss === null ? ['Escribe la pérdida máxima en dólares, por ejemplo 5.'] : []),
    ];
    setErrors(found);
    if (found.length > 0) return;
    await tradingRepo.saveNote(t.id, { note, setup, eurPerUsd: r, maxLossCents: loss });
    setSaved(true);
  };

  return (
    <div className="screen form-screen">
      <PageHeader title={t.symbol} back />
      <section className="panel stack" aria-label="Resumen">
        <p className="muted">
          {joinParts(ACCOUNT_LABELS[t.account], t.source === 'manual' ? 'A mano' : 'Skill', `${formatQty(t.qty)} ${t.qty === 1 ? 'acción' : 'acciones'}`)}
        </p>
        <dl className="trade-facts">
          <div><dt>Entrada</dt><dd>{madrid(t.openedAt)} · {formatUsd(t.avgEntryCents)}</dd></div>
          {t.closedAt && <div><dt>Salida</dt><dd>{madrid(t.closedAt)} · {formatUsd(t.avgExitCents ?? 0)}</dd></div>}
        </dl>
        <p className="muted small">Horas de Madrid (en Nueva York: entrada {t.openedAt.slice(11, 16)}{t.closedAt ? `, salida ${t.closedAt.slice(11, 16)}` : ''}).</p>
        {closed ? (
          <p className="trade-r">
            <span className={pnlTone(t.pnlCents)}>{formatUsdSigned(t.pnlCents!)}</span>
            {t.eurPerUsd !== null && <span className="muted"> · {formatEurSigned(toEurCents(t.pnlCents!, t.eurPerUsd))}</span>}
            {t.r !== null && <span className="muted"> · {formatR(t.r)}</span>}
          </p>
        ) : (
          <p className="muted">Abierta: sin resultado hasta que se cierre.</p>
        )}
        <p className="muted small">
          {t.maxLossCents
            ? `Pérdida máxima planificada ${formatUsd(t.maxLossCents)}: ${RISK_FROM[t.riskFrom!]}.`
            : 'Sin pérdida máxima: no hay R. Escríbela abajo si la sabes.'}
          {t.hasStop ? ' Con stop.' : ' Sin stop registrado.'}
          {t.setup && ` Setup: ${setupLabel(t.setup)}.`}
        </p>
      </section>

      <Field label="Setup">
        <input type="text" value={setup} onChange={(e) => { setSetup(e.target.value); setSaved(false); }} placeholder={t.plan?.setup ? setupLabel(t.plan.setup) : 'ORB, bandera…'} maxLength={40} />
      </Field>
      {setups.length > 0 && (
        <div className="chips" role="group" aria-label="Setups usados">
          {setups.slice(0, 8).map((s) => (
            <button key={s} type="button" className="chip" aria-pressed={s.toLowerCase() === setup.trim().toLowerCase()} onClick={() => { setSetup(s); setSaved(false); }}>{setupLabel(s)}</button>
          ))}
        </div>
      )}
      <Field label="Nota">
        <textarea className="textarea" value={note} maxLength={2000} rows={3} placeholder="Qué viste, qué harías distinto…" onChange={(e) => { setNote(e.target.value); setSaved(false); }} />
      </Field>
      <div className="field-row">
        <Field label="Cambio €/US$" hint={fillRate ? `Vacío: ${formatRate(fillRate)}, el de la importación.` : undefined}>
          <input type="text" inputMode="decimal" value={rate} onChange={(e) => { setRate(e.target.value); setSaved(false); }} placeholder={fillRate ? formatRate(fillRate) : '0,92'} />
        </Field>
        <Field label="Pérdida máx. US$" hint={t.riskFrom && t.riskFrom !== 'note' ? 'Vacío: la de la skill.' : undefined}>
          <input type="text" inputMode="decimal" value={maxLoss} onChange={(e) => { setMaxLoss(e.target.value); setSaved(false); }} placeholder={t.maxLossCents && t.riskFrom !== 'note' ? (t.maxLossCents / 100).toFixed(2).replace('.', ',') : '5'} />
        </Field>
      </div>
      <Errors errors={errors} />
      {saved && <p className="notice">Guardado.</p>}

      <div className="form-actions">
        <button type="button" className="btn btn-primary" onClick={() => void save()}>Guardar</button>
        {t.source === 'manual' && !closed && <CloseManual trade={t} />}
        {t.source === 'manual' && (
          <DeleteButton undo="Operación borrada" label="Borrar operación" onConfirm={async () => { await tradingRepo.deleteManualTrade(t.fillIds, t.id); navigate('/inversiones', { replace: true }); }} />
        )}
      </div>
    </div>
  );
}

/** Adds the sell of an open manual trade. */
function CloseManual({ trade }: { trade: Trade }) {
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState(todayIso());
  const [time, setTime] = useState('');
  const [price, setPrice] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  if (!open) return <button type="button" className="btn btn-secondary" onClick={() => setOpen(true)}>Cerrar operación</button>;
  const close = async () => {
    const cents = parseUsd(price);
    const found: string[] = [];
    if (!day || !time) found.push('Pon el día y la hora de salida.');
    if (cents === null) found.push('Pon el precio de salida.');
    const at = day && time ? madridToNy(day, time) : '';
    if (at && instantOf(at) <= instantOf(trade.openedAt)) found.push('La salida tiene que ser después de la entrada.');
    setErrors(found);
    if (found.length > 0) return;
    await tradingRepo.closeManualTrade(trade.id, { at, day: nyDay(at), priceCents: cents! });
  };
  return (
    <section className="panel stack" aria-label="Cerrar operación">
      <div className="field-row">
        <Field label="Día"><input type="date" value={day} onChange={(e) => setDay(e.target.value)} /></Field>
        <Field label="Hora (Madrid)"><input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
      </div>
      <Field label="Precio de salida (US$)"><input type="text" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
      <Errors errors={errors} />
      <button type="button" className="btn btn-primary" onClick={() => void close()}>Guardar salida</button>
    </section>
  );
}

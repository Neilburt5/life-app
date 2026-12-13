import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDayShort, todayIso } from '../../../shared/dates';
import { Errors, Field, Segmented } from '../../../shared/ui';
import { TradingHeader } from '../components/TradingHeader';
import { setShownAccount } from '../data/settings';
import { tradingRepo } from '../data/repository';
import { ACCOUNT_LABELS, setupLabel } from '../domain/labels';
import { formatRate, parseRate } from '../domain/finance';
import { formatUsd } from '../domain/money';
import { parseSkillFile, type SkillFile } from '../domain/skillFiles';
import { ACCOUNTS, type TradeAccount } from '../domain/types';

interface Picked {
  name: string;
  file?: SkillFile;
  error?: string;
}

type Step =
  | { kind: 'pick'; error?: string }
  | { kind: 'review'; picked: Picked[] }
  | { kind: 'busy' }
  | { kind: 'done'; account: TradeAccount | null; added: number; existing: number; events: number; plans: number; portfolio: boolean };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Importar: broker.json (executions, approvals and events), portfolio.json, plan.json and timemachine.json
 * from day-trader-skill. Only adds (the portfolio replaces the account's previous one).
 */
export function ImportPage() {
  const [step, setStep] = useState<Step>({ kind: 'pick' });

  const read = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const picked = await Promise.all([...list].map(async (f): Promise<Picked> => {
      const r = parseSkillFile(await f.text());
      return r.ok ? { name: f.name, file: r.file } : { name: f.name, error: r.error };
    }));
    setStep({ kind: 'review', picked });
  };

  const run = async (picked: Picked[], account: TradeAccount, eurPerUsd: number | null) => {
    setStep({ kind: 'busy' });
    try {
      let added = 0;
      let existing = 0;
      let events = 0;
      let plans = 0;
      let portfolio = false;
      let anyAccount = false;
      for (const p of picked) {
        if (p.file?.kind === 'broker') {
          anyAccount = true;
          const r = await tradingRepo.importFills(p.file.fills, account, eurPerUsd);
          added += r.added;
          existing += r.existing;
          events += (await tradingRepo.importDecisions(p.file.decisions, account)).events;
        } else if (p.file?.kind === 'portfolio' && eurPerUsd !== null) {
          anyAccount = true;
          await tradingRepo.importPortfolio(p.file.portfolio, account, eurPerUsd, todayIso());
          portfolio = true;
        } else if (p.file?.kind === 'plan') {
          await tradingRepo.importPlan(p.file.plan);
          plans++;
        }
      }
      if (anyAccount) await setShownAccount(account);
      setStep({ kind: 'done', account: anyAccount ? account : null, added, existing, events, plans, portfolio });
    } catch (e) {
      setStep({ kind: 'pick', error: e instanceof Error ? `No se importó nada: ${e.message}` : 'No se importó nada.' });
    }
  };

  return (
    <div className="screen form-screen">
      <TradingHeader />
      {step.kind === 'pick' && (
        <section className="panel stack" aria-label="Elegir archivos">
          <p className="muted">Elige archivos de la carpeta <b>trader</b> del day-trader-skill:</p>
          <ul className="muted trade-help">
            <li><b>state/broker.json</b>: las operaciones ejecutadas, tus síes con su pérdida máxima (para la R) y las órdenes rechazadas o fallidas.</li>
            <li><b>portfolio.json</b> (opcional): efectivo y acciones; el de la cuenta real pasa a Finanzas.</li>
            <li><b>plan.json</b> o <b>timemachine.json</b> (opcional): el plan con su setup.</li>
          </ul>
          <p className="muted small">Se añade solo lo nuevo; importar el mismo archivo otra vez no duplica nada. La app nunca habla con el bróker.</p>
          {step.error && <Errors errors={[step.error]} />}
          <label className="btn btn-primary file-btn">
            Elegir archivos
            <input type="file" multiple accept=".json,application/json" onChange={(e) => void read(e.target.files)} />
          </label>
        </section>
      )}
      {step.kind === 'review' && <Review picked={step.picked} onImport={run} onCancel={() => setStep({ kind: 'pick' })} />}
      {step.kind === 'busy' && <p className="muted loading">Importando…</p>}
      {step.kind === 'done' && (
        <section className="panel stack" aria-label="Importado">
          <p className="notice">
            {step.account
              ? `${plural(step.added, 'ejecución nueva', 'ejecuciones nuevas')} en ${ACCOUNT_LABELS[step.account]}.`
              : 'Importado.'}
          </p>
          {step.existing > 0 && <p className="muted">{plural(step.existing, 'ya estaba', 'ya estaban')} y no se han vuelto a añadir.</p>}
          {step.events > 0 && <p className="muted">{plural(step.events, 'orden rechazada o fallida guardada como evento', 'órdenes rechazadas o fallidas guardadas como eventos')}.</p>}
          {step.portfolio && step.account && <p className="muted">Cartera de {ACCOUNT_LABELS[step.account].toLowerCase()} actualizada.</p>}
          {step.plans > 0 && <p className="muted">{plural(step.plans, 'plan guardado', 'planes guardados')}.</p>}
          <Link to="/inversiones" className="btn btn-primary" replace>Ver diario</Link>
          <button type="button" className="btn btn-secondary" onClick={() => setStep({ kind: 'pick' })}>Importar más</button>
        </section>
      )}
    </div>
  );
}

function Review({ picked, onImport, onCancel }: { picked: Picked[]; onImport: (p: Picked[], a: TradeAccount, rate: number | null) => void; onCancel: () => void }) {
  const lastRate = useLiveQuery(() => tradingRepo.lastRate(), []);
  if (lastRate === undefined) return null;
  return <ReviewForm picked={picked} lastRate={lastRate} onImport={onImport} onCancel={onCancel} />;
}

function ReviewForm({ picked, lastRate, onImport, onCancel }: {
  picked: Picked[]; lastRate: number | null; onImport: (p: Picked[], a: TradeAccount, rate: number | null) => void; onCancel: () => void;
}) {
  const brokers = picked.flatMap((p) => (p.file?.kind === 'broker' ? [p.file] : []));
  const hasPortfolio = picked.some((p) => p.file?.kind === 'portfolio');
  const suggestions = new Set(brokers.map((b) => b.suggested).filter((s): s is TradeAccount => s !== null));
  const [account, setAccount] = useState<TradeAccount | null>(suggestions.size === 1 ? [...suggestions][0] : null);
  const [rateText, setRateText] = useState(lastRate ? formatRate(lastRate) : '');
  const mixed = brokers.some((b) => b.mixed) || suggestions.size > 1;
  const usable = picked.filter((p) => p.file && (p.file.kind !== 'broker' || p.file.fills.length > 0 || p.file.decisions.length > 0));
  const needsAccount = hasPortfolio || brokers.some((b) => b.fills.length > 0 || b.decisions.length > 0);
  const needsRate = hasPortfolio || brokers.some((b) => b.fills.length > 0);
  const rate = parseRate(rateText);
  const ready = usable.length > 0 && (!needsAccount || account !== null) && (!needsRate || rate !== null);

  return (
    <>
      {picked.map((p) => (
        <section key={p.name} className="panel stack" aria-label={p.name}>
          <div className="panel-head"><h2 className="trade-file">{p.name}</h2></div>
          {p.error && <Errors errors={[p.error]} />}
          {p.file?.kind === 'broker' && <BrokerSummary file={p.file} />}
          {p.file?.kind === 'portfolio' && (
            <p className="muted">
              Cartera: {formatUsd(p.file.portfolio.cashCents)} en efectivo
              {p.file.portfolio.positions.length > 0
                ? ` y ${p.file.portfolio.positions.map((x) => x.symbol).join(', ')} (${formatUsd(p.file.portfolio.positions.reduce((s, x) => s + x.costCents, 0))} a precio de compra).`
                : ', sin acciones.'}
            </p>
          )}
          {p.file?.kind === 'plan' && (
            <p className="muted">
              Plan de {p.file.plan.symbol} del {formatDayShort(p.file.plan.day)} · {setupLabel(p.file.plan.setup)} · entrada {formatUsd(p.file.plan.entryCents)},
              stop {formatUsd(p.file.plan.stopCents)}, objetivo {formatUsd(p.file.plan.targetCents)}
              {p.file.plan.odds ? ' · con las probabilidades de la Time Machine' : ''}.
            </p>
          )}
        </section>
      ))}

      {needsAccount && (
        <section className="panel stack" aria-label="Cuenta">
          <Field label="¿De qué cuenta son estas operaciones?" hint="Paper y real se guardan por separado y nunca se suman.">
            <Segmented label="Cuenta" value={account ?? ('' as TradeAccount)} onChange={setAccount} choices={ACCOUNTS.map((a) => ({ value: a, label: ACCOUNT_LABELS[a] }))} />
          </Field>
          {mixed && <p className="error">El archivo tiene órdenes aprobadas en paper y en real. Todas se guardarán en la cuenta que elijas.</p>}
          {!mixed && suggestions.size === 1 && <p className="muted small">Según el archivo, son de {ACCOUNT_LABELS[[...suggestions][0]].toLowerCase()}.</p>}
          {hasPortfolio && brokers.length === 0 && <p className="muted small">La cartera no dice de qué cuenta es: elígela tú.</p>}
        </section>
      )}

      {needsRate && (
        <section className="panel stack" aria-label="Cambio">
          <Field label="Cambio de hoy: euros por 1 US$" hint="La app no usa internet: escríbelo tú. Se guarda con cada operación y puedes cambiarlo en cada una.">
            <input type="text" inputMode="decimal" value={rateText} onChange={(e) => setRateText(e.target.value)} placeholder="0,92" />
          </Field>
          {rateText.trim() !== '' && rate === null && <p className="error">Escribe el cambio como 0,92.</p>}
        </section>
      )}

      <div className="form-actions">
        <button type="button" className="btn btn-primary" disabled={!ready} onClick={() => onImport(picked, account ?? 'paper', needsRate ? rate : null)}>
          Importar
        </button>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Elegir otros archivos</button>
      </div>
    </>
  );
}

function BrokerSummary({ file }: { file: Extract<SkillFile, { kind: 'broker' }> }) {
  const events = file.decisions.filter((d) => d.status === 'declined' || d.status === 'denied' || d.status === 'failed').length;
  const approvals = file.decisions.filter((d) => d.status === 'approved').length;
  const extra = [
    approvals > 0 ? plural(approvals, 'orden aprobada', 'órdenes aprobadas') : '',
    events > 0 ? plural(events, 'rechazada o fallida', 'rechazadas o fallidas') : '',
  ].filter(Boolean).join(' · ');
  if (file.fills.length === 0) {
    return <p className="muted">No hay operaciones ejecutadas todavía.{extra ? ` ${extra}.` : ''}</p>;
  }
  const days = file.fills.map((f) => f.day).sort();
  const symbols = [...new Set(file.fills.map((f) => f.symbol))];
  return (
    <>
      <p className="muted">
        {plural(file.fills.length, 'ejecución', 'ejecuciones')} de {symbols.slice(0, 6).join(', ')}{symbols.length > 6 ? '…' : ''},{' '}
        {days[0] === days[days.length - 1] ? `el ${formatDayShort(days[0])}` : `del ${formatDayShort(days[0])} al ${formatDayShort(days[days.length - 1])}`}.
      </p>
      {extra && <p className="muted small">{extra}.</p>}
      {file.skipped > 0 && <p className="muted small">{plural(file.skipped, 'registro no se pudo leer y se omite', 'registros no se pudieron leer y se omiten')}.</p>}
    </>
  );
}

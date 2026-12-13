import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Errors, Field, Loading, PageHeader } from '../../../shared/ui';
import { readAnkiPackage } from '../data/ankiReader';
import { fillPinyin } from '../data/pinyin';
import { chineseRepo } from '../data/repository';
import { loadSqlJs } from '../data/sqlLoader';
import { type AnkiCollection, deckLabel, type FieldMapping, guessMapping, type ImportPlan, type ImportSummary, type MappingKey, planImport, stripHtml } from '../domain/anki';
import type { Card, Deck, Note } from '../domain/types';
import { useCards, useDecks, useNotes } from '../hooks/useChinese';

type Step =
  | { kind: 'pick'; error?: string }
  | { kind: 'reading' }
  | { kind: 'map'; collection: AnkiCollection; fileName: string }
  | { kind: 'importing' }
  | { kind: 'done'; summary: ImportSummary };

/** Más → Chino → Mazos → Importar de Anki. */
export function ImportPage() {
  const decks = useDecks();
  const notes = useNotes();
  const cards = useCards();
  const [step, setStep] = useState<Step>({ kind: 'pick' });

  const read = async (file: File | undefined) => {
    if (!file) return;
    setStep({ kind: 'reading' });
    try {
      const collection = await readAnkiPackage(new Uint8Array(await file.arrayBuffer()), loadSqlJs);
      if (collection.notes.length === 0) throw new Error('El mazo no tiene notas.');
      setStep({ kind: 'map', collection, fileName: file.name });
    } catch (e) {
      setStep({ kind: 'pick', error: e instanceof Error ? e.message : 'No se pudo leer el archivo.' });
    }
  };

  const run = async (plan: ImportPlan) => {
    setStep({ kind: 'importing' });
    try {
      await fillPinyin(plan.notes.filter((n) => plan.needPinyin.includes(n.id)));
      await chineseRepo.importPlan(plan);
      setStep({ kind: 'done', summary: plan.summary });
    } catch (e) {
      setStep({ kind: 'pick', error: e instanceof Error ? `No se importó nada: ${e.message}` : 'No se importó nada.' });
    }
  };

  if (!decks || !notes || !cards) return <Loading />;
  return (
    <div className="screen form-screen">
      <PageHeader title="Importar de Anki" back />
      {step.kind === 'pick' && (
        <>
          <p className="muted">Exporta el mazo en Anki como «Paquete de mazo (.apkg)» y elígelo aquí. Se conserva el progreso de las tarjetas en repaso; los audios e imágenes no se importan.</p>
          {step.error && <Errors errors={[step.error]} />}
          <label className="btn btn-primary file-btn">
            Elegir archivo .apkg
            <input type="file" accept=".apkg,.colpkg,application/zip,application/octet-stream" onChange={(e) => read(e.target.files?.[0])} />
          </label>
        </>
      )}
      {(step.kind === 'reading' || step.kind === 'importing') && (
        <p className="muted loading">{step.kind === 'reading' ? 'Leyendo el mazo…' : 'Importando… no cierres la app.'}</p>
      )}
      {step.kind === 'map' && (
        <Mapper key={step.fileName} collection={step.collection} fileName={step.fileName} decks={decks} notes={notes} cards={cards} onImport={run} onCancel={() => setStep({ kind: 'pick' })} />
      )}
      {step.kind === 'done' && <Done summary={step.summary} />}
    </div>
  );
}

const PARTS: { key: MappingKey; label: string }[] = [
  { key: 'hanzi', label: 'Caracteres' },
  { key: 'pinyin', label: 'Pinyin' },
  { key: 'meaning', label: 'Significado' },
  { key: 'example', label: 'Ejemplo' },
];

const NEW_DECKS = '__new__';

function Mapper({ collection, fileName, decks, notes, cards, onImport, onCancel }: {
  collection: AnkiCollection; fileName: string; decks: Deck[]; notes: Note[]; cards: Card[];
  onImport: (plan: ImportPlan) => void; onCancel: () => void;
}) {
  // Note types that have notes, most used first.
  const types = useMemo(() => {
    const count = new Map<string, number>();
    for (const n of collection.notes) count.set(n.mid, (count.get(n.mid) ?? 0) + 1);
    return collection.noteTypes.filter((t) => count.has(t.id)).map((t) => ({ ...t, count: count.get(t.id)! })).sort((a, b) => b.count - a.count);
  }, [collection]);
  const [mappings, setMappings] = useState<Record<string, FieldMapping>>(() => Object.fromEntries(types.map((t) => [t.id, guessMapping(t.fields)])));
  const [target, setTarget] = useState(NEW_DECKS);

  const plan = useMemo(() => {
    const usable = Object.fromEntries(Object.entries(mappings).filter(([, m]) => m.hanzi !== null));
    return planImport({
      collection, mappings: usable, target: target === NEW_DECKS ? { kind: 'perDeck' } : { kind: 'deck', deckId: target },
      decks, notes, cards, now: new Date(), newId: () => crypto.randomUUID(),
    });
  }, [collection, mappings, target, decks, notes, cards]);

  const setPart = (typeId: string, key: MappingKey, value: string) =>
    setMappings((cur) => ({ ...cur, [typeId]: { ...cur[typeId], [key]: value === '' ? null : Number(value) } }));

  const ankiDecks = new Set(collection.cards.map((c) => (c.odid !== '0' ? c.odid : c.did)));
  const s = plan.summary;
  return (
    <>
      <p className="muted">{fileName}: {collection.notes.length} notas en {ankiDecks.size} {ankiDecks.size === 1 ? 'mazo' : 'mazos'}.</p>

      {types.map((t) => {
        const sample = collection.notes.find((n) => n.mid === t.id);
        const m = mappings[t.id];
        return (
          <section key={t.id} className="panel stack" aria-label={`Campos de ${t.name}`}>
            <div className="panel-head"><h2>{t.name}</h2><span className="muted">{t.count} notas</span></div>
            {PARTS.map((part) => (
              <Field key={part.key} label={part.label} hint={part.key === 'pinyin' && m.pinyin === null ? 'Sin campo: se genera automáticamente.' : undefined}>
                <select value={m[part.key] ?? ''} onChange={(e) => setPart(t.id, part.key, e.target.value)}>
                  <option value="">{part.key === 'hanzi' ? '— Elige un campo —' : '— Ninguno —'}</option>
                  {t.fields.map((f, i) => (
                    <option key={i} value={i}>{f}{sample?.fields[i] ? `: ${stripHtml(sample.fields[i]).slice(0, 24)}` : ''}</option>
                  ))}
                </select>
              </Field>
            ))}
            {m.hanzi === null && <p className="muted small-note">Sin campo de caracteres, estas notas no se importan.</p>}
          </section>
        );
      })}

      <Field label="Destino">
        <select value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value={NEW_DECKS}>Mazos como en Anki ({[...ankiDecks].map((id) => deckLabel(collection.decks.find((d) => d.id === id)?.name ?? '')).filter(Boolean).join(', ')})</option>
          {decks.map((d) => <option key={d.id} value={d.id}>Añadir a «{d.name}»</option>)}
        </select>
      </Field>

      <section className="panel" aria-label="Resumen">
        <ul className="plain-list import-summary">
          <li>Se importarán <b>{s.notes}</b> notas{s.decksCreated > 0 ? ` en ${s.decksCreated} ${s.decksCreated === 1 ? 'mazo nuevo' : 'mazos nuevos'}` : ''}.</li>
          {s.withProgress > 0 && <li><b>{s.withProgress}</b> conservan su progreso de Anki.</li>}
          {s.learningAsNew > 0 && <li><b>{s.learningAsNew}</b> estaban en aprendizaje y empiezan de nuevo.</li>}
          {s.duplicates > 0 && <li><b>{s.duplicates}</b> ya estaban (mismos caracteres en el mazo) y se omiten.</li>}
          {s.empty > 0 && <li><b>{s.empty}</b> no tienen caracteres y se omiten.</li>}
          {s.suspended > 0 && <li><b>{s.suspended}</b> estaban suspendidas en Anki; aquí entran como normales.</li>}
          {plan.needPinyin.length > 0 && <li>Se generará el pinyin de <b>{plan.needPinyin.length}</b>.</li>}
          <li className="muted">Se estudia hanzi → significado; puedes activar la otra dirección en los ajustes del mazo.</li>
        </ul>
      </section>

      <div className="form-actions">
        <button type="button" className="btn btn-primary" disabled={s.notes === 0} onClick={() => onImport(plan)}>Importar {s.notes} notas</button>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Elegir otro archivo</button>
      </div>
    </>
  );
}

function Done({ summary }: { summary: ImportSummary }) {
  return (
    <section className="panel stack" aria-label="Importado">
      <h2>Importadas {summary.notes} notas</h2>
      {summary.withProgress > 0 && <p className="muted">{summary.withProgress} mantienen su progreso de Anki.</p>}
      {summary.learningAsNew > 0 && <p className="muted">{summary.learningAsNew} estaban en aprendizaje y empiezan como nuevas.</p>}
      <Link to="/chino/mazos" className="btn btn-primary" replace>Ver mazos</Link>
    </section>
  );
}

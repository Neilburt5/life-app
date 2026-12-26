import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { DeleteButton, Errors, Field, Loading, PageHeader } from '../../../shared/ui';
import { chineseRepo } from '../data/repository';
import { DIRECTION_LABELS } from '../domain/labels';
import { DEFAULT_NEW_PER_DAY, DEFAULT_REVIEWS_PER_DAY } from '../domain/constants';
import { DEFAULT_DIRECTIONS, DIRECTIONS, type Deck, type Direction } from '../domain/types';
import { validateDeck } from '../domain/validation';
import { useDecks, useNoteCounts } from '../hooks/useChinese';

export function DeckForm() {
  const { id } = useParams();
  const decks = useDecks();
  const counts = useNoteCounts();
  if (!decks || !counts) return <Loading />;
  const existing = id ? decks.find((d) => d.id === id) : undefined;
  if (id && !existing) return <div className="screen"><PageHeader title="Mazo" back /><p className="muted">Este mazo ya no existe.</p></div>;
  return <DeckEditor key={id ?? 'new'} existing={existing} noteCount={existing ? (counts.get(existing.id) ?? 0) : 0} />;
}

/** "20" -> 20; anything else -> NaN (the validator explains it). */
const toInt = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : NaN);

function DeckEditor({ existing, noteCount }: { existing?: Deck; noteCount: number }) {
  const navigate = useNavigate();
  const [name, setName] = useState(existing?.name ?? '');
  const [newPerDay, setNewPerDay] = useState(String(existing?.newPerDay ?? DEFAULT_NEW_PER_DAY));
  const [reviewsPerDay, setReviewsPerDay] = useState(String(existing?.reviewsPerDay ?? DEFAULT_REVIEWS_PER_DAY));
  const [directions, setDirections] = useState<Direction[]>(existing?.directions ?? [...DEFAULT_DIRECTIONS]);
  const [errors, setErrors] = useState<string[]>([]);

  const toggle = (d: Direction) => setDirections((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]));

  const save = async () => {
    const draft = { name, newPerDay: toInt(newPerDay), reviewsPerDay: toInt(reviewsPerDay), directions };
    const found = validateDeck(draft);
    setErrors(found);
    if (found.length > 0) return;
    const id = await chineseRepo.saveDeck({ ...draft, id: existing?.id });
    if (existing) navigate(-1);
    else navigate(`/chino/mazo/${id}`, { replace: true });
  };

  const remove = async () => {
    if (!existing) return;
    await chineseRepo.deleteDeck(existing.id);
    navigate('/chino/mazos', { replace: true });
  };

  return (
    <div className="screen form-screen">
      <PageHeader title={existing ? 'Ajustes del mazo' : 'Nuevo mazo'} back />
      <Field label="Nombre">
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="HSK 1, Vocabulario de viaje…" maxLength={80} />
      </Field>
      <div className="field-row two">
        <Field label="Nuevas al día">
          <input type="text" inputMode="numeric" value={newPerDay} onChange={(e) => setNewPerDay(e.target.value)} />
        </Field>
        <Field label="Repasos al día">
          <input type="text" inputMode="numeric" value={reviewsPerDay} onChange={(e) => setReviewsPerDay(e.target.value)} />
        </Field>
      </div>
      <fieldset className="field">
        <legend className="field-label">Qué estudiar</legend>
        <div className="chips" role="group" aria-label="Direcciones">
          {DIRECTIONS.map((d) => (
            <button key={d} type="button" className="chip" aria-pressed={directions.includes(d)} onClick={() => toggle(d)}>{DIRECTION_LABELS[d]}</button>
          ))}
        </div>
        <span className="field-hint">Cada nota tiene una tarjeta por dirección. Si quitas una, su progreso se guarda por si la vuelves a activar. «Escribir el hanzi»: ves el significado y escribes los caracteres con el dedo.</span>
      </fieldset>
      <Errors errors={errors} />
      <div className="form-actions">
        <button type="button" className="btn btn-primary" onClick={save}>{existing ? 'Guardar' : 'Crear mazo'}</button>
        {existing && (
          <>
            <DeleteButton undo="Mazo borrado" onConfirm={remove} label={`Borrar mazo y sus ${noteCount} notas`} />
            <p className="muted small-note">El historial de repasos se conserva para las estadísticas.</p>
          </>
        )}
      </div>
    </div>
  );
}

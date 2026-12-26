import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { db } from '../../../data/db';
import { DeleteButton, Errors, Field, Loading, PageHeader } from '../../../shared/ui';
import { ToneHanzi } from '../components/Tones';
import { suggestPinyin } from '../data/pinyin';
import { chineseRepo, getLastDeck, setLastDeck } from '../data/repository';
import type { Deck, Note } from '../domain/types';
import { MAX_ORIGIN, parseTags, validateNote } from '../domain/validation';
import { useDecks, useNote } from '../hooks/useChinese';

export function NoteForm() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const decks = useDecks();
  const note = useNote(id);
  const lastDeck = useLiveQuery(async () => (await getLastDeck()) ?? '', []);
  if (!decks || note === undefined || lastDeck === undefined) return <Loading />;
  if (id && !note) return <div className="screen"><PageHeader title="Nota" back /><p className="muted">Esta nota ya no existe.</p></div>;
  if (decks.length === 0) {
    return (
      <div className="screen">
        <PageHeader title="Nueva nota" back />
        <p className="muted">Primero crea un mazo.</p>
        <Link to="/chino/mazo/nuevo" className="btn btn-primary">Crear mazo</Link>
      </div>
    );
  }
  const wanted = params.get('mazo') ?? lastDeck;
  const deckId = decks.some((d) => d.id === wanted) ? wanted : decks[0].id;
  return <NoteEditor key={id ?? 'new'} existing={note ?? undefined} decks={decks} defaultDeck={deckId} />;
}

function NoteEditor({ existing, decks, defaultDeck }: { existing?: Note; decks: Deck[]; defaultDeck: string }) {
  const navigate = useNavigate();
  const [deckId, setDeckId] = useState(existing?.deckId ?? defaultDeck);
  const [hanzi, setHanzi] = useState(existing?.hanzi ?? '');
  const [pinyin, setPinyin] = useState(existing?.pinyin ?? '');
  /** The user typed the pinyin (or it was saved): stop suggesting. */
  const [pinyinOwn, setPinyinOwn] = useState(!!existing);
  const [meaning, setMeaning] = useState(existing?.meaning ?? '');
  const [example, setExample] = useState(existing?.example ?? '');
  const [tags, setTags] = useState(existing?.tags.join(' ') ?? '');
  const [origin, setOrigin] = useState(existing?.origin ?? '');
  const [errors, setErrors] = useState<string[]>([]);
  const [added, setAdded] = useState<string | null>(null);
  const hanziRef = useRef<HTMLInputElement>(null);

  // Suggest pinyin as the hanzi are typed; a later keystroke wins over an earlier lookup.
  useEffect(() => {
    if (pinyinOwn) return;
    let current = true;
    const timer = setTimeout(() => {
      suggestPinyin(hanzi).then((p) => current && setPinyin(p)).catch(() => undefined);
    }, 200);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [hanzi, pinyinOwn]);

  /** Origins already used, most used first, for the suggestions. */
  const origins = useLiveQuery(async () => {
    const counts = new Map<string, number>();
    await db.zhNotes.each((n) => { if (n.origin) counts.set(n.origin, (counts.get(n.origin) ?? 0) + 1); });
    return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([o]) => o);
  }, []);

  const duplicate = useLiveQuery(() => chineseRepo.findDuplicate(deckId, hanzi, existing?.id), [deckId, hanzi, existing?.id]);

  const save = async () => {
    const draft = { deckId, hanzi, pinyin, meaning, example, tags: parseTags(tags), origin };
    const found = validateNote(draft);
    setErrors(found);
    if (found.length > 0) return;
    await chineseRepo.saveNote({ ...draft, id: existing?.id });
    if (existing) {
      navigate(-1);
      return;
    }
    await setLastDeck(deckId);
    // Quick add: keep deck, tags and origin, clear the rest, ready for the next word.
    setAdded(hanzi.trim());
    setHanzi('');
    setPinyin('');
    setPinyinOwn(false);
    setMeaning('');
    setExample('');
    hanziRef.current?.focus();
  };

  const remove = async () => {
    if (!existing) return;
    await chineseRepo.deleteNote(existing.id);
    navigate(-1);
  };

  return (
    <div className="screen form-screen">
      <PageHeader title={existing ? 'Editar nota' : 'Nueva nota'} back />
      {added && <p className="zh-added" role="status">Añadida: <span lang="zh-CN">{added}</span></p>}

      <Field label="Caracteres">
        <input ref={hanziRef} type="text" lang="zh-CN" className="hanzi-input" value={hanzi} autoFocus={!existing}
          onChange={(e) => { setHanzi(e.target.value); setAdded(null); }} placeholder="你好" autoComplete="off" autoCorrect="off" spellCheck={false} />
      </Field>
      {duplicate && (
        <p className="zh-duplicate" role="alert">
          Ya está en este mazo: <Link to={`/chino/nota/${duplicate.id}`}><span lang="zh-CN">{duplicate.hanzi}</span> · {duplicate.meaning}</Link>
        </p>
      )}
      <Field label="Pinyin" hint={pinyinOwn ? undefined : 'Se rellena solo; corrígelo si hace falta.'}>
        <input type="text" value={pinyin} onChange={(e) => { setPinyin(e.target.value); setPinyinOwn(e.target.value !== ''); }}
          placeholder="nǐ hǎo" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} />
      </Field>
      {hanzi.trim() !== '' && pinyin.trim() !== '' && <p className="zh-preview"><ToneHanzi hanzi={hanzi} pinyin={pinyin} /></p>}
      <Field label="Significado">
        <input type="text" value={meaning} onChange={(e) => setMeaning(e.target.value)} placeholder="hola" autoComplete="off" />
      </Field>
      <Field label="Ejemplo (opcional)">
        <input type="text" value={example} onChange={(e) => setExample(e.target.value)} placeholder="你好，我叫…" autoComplete="off" />
      </Field>
      <div className="field-row two">
        <Field label="Mazo">
          <select value={deckId} onChange={(e) => setDeckId(e.target.value)}>
            {decks.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </Field>
        <Field label="Etiquetas">
          <input type="text" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="hsk1 comida" autoCapitalize="none" autoComplete="off" />
        </Field>
      </div>
      <Field label="Origen (opcional)" hint="De dónde sale: Duolingo, un libro, una serie…">
        <input type="text" list="zh-origins" value={origin} maxLength={MAX_ORIGIN} onChange={(e) => setOrigin(e.target.value)} placeholder="Libro HSK2 L5" autoComplete="off" />
        <datalist id="zh-origins">{origins?.map((o) => <option key={o} value={o} />)}</datalist>
      </Field>
      <Errors errors={errors} />
      <div className="form-actions">
        <button type="button" className="btn btn-primary" onClick={save}>{existing ? 'Guardar' : 'Añadir y seguir'}</button>
        {existing && <Link to={`/chino/escribir/${existing.id}`} className="btn btn-secondary">Practicar escritura</Link>}
        {existing && <DeleteButton undo="Nota borrada" onConfirm={remove} label="Borrar nota" />}
      </div>
    </div>
  );
}

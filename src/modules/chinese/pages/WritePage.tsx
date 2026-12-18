import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Loading, PageHeader, Segmented } from '../../../shared/ui';
import { CharWriter, type WriteResult } from '../components/CharWriter';
import { ChineseHeader } from '../components/ChineseHeader';
import { NoteList } from '../components/NoteList';
import { TonePinyin } from '../components/Tones';
import { searchNotes } from '../domain/search';
import { hanChars } from '../domain/strokes';
import { describeMistakes, type WriteMode } from '../domain/writing';
import { useNote, useNotes } from '../hooks/useChinese';

const MODES: { value: WriteMode; label: string }[] = [
  { value: 'watch', label: 'Ver' },
  { value: 'guided', label: 'Con guía' },
  { value: 'free', label: 'Sin guía' },
];
const HINT: Record<WriteMode, string> = {
  watch: 'Mira el orden de los trazos.',
  guided: 'Traza encima del carácter gris, trazo a trazo.',
  free: 'Escríbelo de memoria. Si fallas un trazo 3 veces, te lo enseña.',
};

/** Square that fits the screen: at most 320 px. */
function useWriterSize(): number {
  const calc = () => Math.min(320, Math.max(200, window.innerWidth - 48));
  const [size, setSize] = useState(calc);
  useEffect(() => {
    const on = () => setSize(calc());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return size;
}

/** /chino/escribir: pick a note or type characters. /chino/escribir/:id or ?c=…: practise them. */
export function WritePage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const typed = params.get('c');
  const note = useNote(id);
  if (id) {
    if (note === undefined) return <Loading />;
    if (!note) return <div className="screen"><PageHeader title="Escribir" back /><p className="muted">Esta nota ya no existe.</p></div>;
    return <Practice key={note.id} text={note.hanzi} pinyin={note.pinyin} meaning={note.meaning} />;
  }
  if (typed) return <Practice key={typed} text={typed} />;
  return <Picker />;
}

function Picker() {
  const notes = useNotes();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [chars, setChars] = useState('');
  if (!notes) return <><ChineseHeader /><Loading /></>;
  const results = searchNotes(notes, query);
  const own = hanChars(chars).join('');
  return (
    <div className="screen">
      <ChineseHeader />
      <section className="panel stack">
        <h2>Escribir cualquier carácter</h2>
        <div className="write-pick">
          <input type="text" lang="zh-CN" className="hanzi-input" value={chars} onChange={(e) => setChars(e.target.value)} placeholder="写字" autoComplete="off" autoCorrect="off" spellCheck={false} aria-label="Caracteres para practicar" />
          <button type="button" className="btn btn-primary" disabled={own === ''} onClick={() => navigate(`/chino/escribir?c=${encodeURIComponent(own)}`)}>Practicar</button>
        </div>
      </section>
      {notes.length === 0 ? (
        <p className="muted">Cuando añadas notas, podrás practicar aquí la escritura de sus caracteres.</p>
      ) : (
        <>
          <input type="search" className="search" placeholder={`Buscar en ${notes.length} notas`} value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar notas" />
          {results.length === 0 ? <p className="muted">Ninguna nota con «{query.trim()}».</p> : <NoteList notes={results} hrefOf={(n) => `/chino/escribir/${n.id}`} />}
        </>
      )}
      <Credits />
    </div>
  );
}

function Practice({ text, pinyin, meaning }: { text: string; pinyin?: string; meaning?: string }) {
  const chars = hanChars(text);
  const size = useWriterSize();
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<WriteMode>('watch');
  const [attempt, setAttempt] = useState(0);
  const [replay, setReplay] = useState(0);
  const [result, setResult] = useState<WriteResult | null>(null);
  const char = chars[index];

  const go = (next: Partial<{ index: number; mode: WriteMode }>) => {
    if (next.index !== undefined) setIndex(next.index);
    if (next.mode !== undefined) setMode(next.mode);
    setResult(null);
    setAttempt((n) => n + 1);
  };

  if (!char) return <div className="screen"><PageHeader title="Escribir" back /><p className="muted">«{text}» no tiene caracteres chinos.</p></div>;

  return (
    <div className="screen write-screen">
      <PageHeader title="Escribir" back />
      <div className="write-word">
        <span className="write-hanzi" lang="zh-CN">{chars.map((c, i) => <span key={c} className={i === index ? 'on' : ''}>{c}</span>)}</span>
        {pinyin && <TonePinyin pinyin={pinyin} className="tx-sub" />}
        {meaning && <span className="muted">{meaning}</span>}
      </div>
      {chars.length > 1 && (
        <div className="chips" role="group" aria-label="Carácter">
          {chars.map((c, i) => (
            <button key={c} type="button" className="chip" lang="zh-CN" aria-pressed={i === index} onClick={() => go({ index: i })}>{c}</button>
          ))}
        </div>
      )}
      <Segmented<WriteMode> label="Modo" value={mode} onChange={(m) => go({ mode: m })} choices={MODES} />
      <p className="muted small">{HINT[mode]}</p>
      <div className="write-area">
        <CharWriter key={`${char}-${mode}-${attempt}`} char={char} mode={mode} size={size} replay={replay} onDone={setResult} />
      </div>
      <div className="form-actions">
        {mode === 'watch' ? (
          <button type="button" className="btn btn-secondary" onClick={() => setReplay((n) => n + 1)}>Repetir animación</button>
        ) : (
          <>
            {result && <p className="notice" role="status">{describeMistakes(result.mistakes)}</p>}
            <button type="button" className="btn btn-secondary" onClick={() => go({})}>{result ? 'Otra vez' : 'Empezar de nuevo'}</button>
          </>
        )}
        {index < chars.length - 1 && <button type="button" className="btn btn-primary" onClick={() => go({ index: index + 1 })}>Siguiente carácter</button>}
      </div>
      <Credits />
    </div>
  );
}

/** The data's licence asks to keep ARPHICPL.TXT with it; this links to it and credits the sources (T77). */
export function Credits() {
  return (
    <p className="muted small credits">
      Trazos: <a href="https://github.com/skishore/makemeahanzi" target="_blank" rel="noreferrer">Make Me a Hanzi</a>, a partir de fuentes de Arphic Technology
      (<a href={`${import.meta.env.BASE_URL}strokes/ARPHICPL.TXT`} target="_blank" rel="noreferrer">Arphic Public License</a>).
      Dibujo: <a href="https://hanziwriter.org" target="_blank" rel="noreferrer">Hanzi Writer</a> (MIT).
    </p>
  );
}

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Empty, Loading } from '../../../shared/ui';
import { ChineseHeader } from '../components/ChineseHeader';
import { NoteList } from '../components/NoteList';
import { DIRECTION_LABELS } from '../domain/labels';
import { searchNotes } from '../domain/search';
import { useDecks, useNoteCounts, useNotes } from '../hooks/useChinese';

/** Mazos: every deck, and a search over all notes. */
export function DecksPage() {
  const decks = useDecks();
  const counts = useNoteCounts();
  const [query, setQuery] = useState('');
  const searching = query.trim() !== '';
  const notes = useNotes();
  if (!decks || !counts || !notes) return <><ChineseHeader /><Loading /></>;

  const deckName = (id: string) => decks.find((d) => d.id === id)?.name ?? '';
  return (
    <div className="screen">
      <ChineseHeader action={decks.length > 0 ? <Link to="/chino/nota/nueva" className="btn-small">+ Nota</Link> : undefined} />
      {decks.length > 0 && (
        <input type="search" className="search" placeholder="Buscar en todas las notas" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar en todas las notas" />
      )}
      {searching ? (
        <SearchResults query={query} notes={searchNotes(notes, query)} deckName={deckName} />
      ) : decks.length === 0 ? (
        <>
          <Empty text="Aún no tienes mazos. Crea uno para tus palabras o trae los tuyos de Anki." to="/chino/mazo/nuevo" cta="Crear mazo" />
          <Link to="/chino/importar" className="btn btn-secondary">Importar de Anki</Link>
        </>
      ) : (
        <>
          <ul className="nav-list">
            {decks.map((d) => (
              <li key={d.id}>
                <Link to={`/chino/mazo/${d.id}`} className="nav-row">
                  <span className="tx-text">
                    <span className="tx-title">{d.name}</span>
                    <span className="tx-sub">{counts.get(d.id) ?? 0} notas · {d.directions.map((x) => DIRECTION_LABELS[x]).join(' y ')}</span>
                  </span>
                  <span className="nav-chevron" aria-hidden="true">›</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="deck-actions">
            <Link to="/chino/mazo/nuevo" className="btn btn-secondary">Nuevo mazo</Link>
            <Link to="/chino/importar" className="btn btn-secondary">Importar de Anki</Link>
          </div>
        </>
      )}
    </div>
  );
}

function SearchResults({ query, notes, deckName }: { query: string; notes: Parameters<typeof searchNotes>[0]; deckName: (id: string) => string }) {
  if (notes.length === 0) return <p className="muted">Ninguna nota con «{query.trim()}».</p>;
  return <NoteList notes={notes} deckName={deckName} />;
}

import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Empty, Loading, PageHeader } from '../../../shared/ui';
import { NoteList } from '../components/NoteList';
import { searchNotes } from '../domain/search';
import { useDecks, useNotes } from '../hooks/useChinese';

/** One deck: its notes, with search. */
export function DeckPage() {
  const { id } = useParams();
  const decks = useDecks();
  const notes = useNotes(id);
  const [query, setQuery] = useState('');
  if (!decks || !notes) return <Loading />;
  const deck = decks.find((d) => d.id === id);
  if (!deck) return <div className="screen"><PageHeader title="Mazo" back /><p className="muted">Este mazo ya no existe.</p></div>;

  const results = searchNotes(notes, query);
  return (
    <div className="screen">
      <PageHeader title={deck.name} back action={<Link to={`/chino/mazo/${deck.id}/editar`} className="btn-small">Ajustes</Link>} />
      <div className="deck-actions">
        <Link to={`/chino/nota/nueva?mazo=${deck.id}`} className="btn btn-primary">Añadir nota</Link>
        {notes.length > 0 && <Link to={`/chino/estudiar?mazo=${deck.id}`} className="btn btn-secondary">Estudiar este mazo</Link>}
      </div>
      {notes.length === 0 ? (
        <Empty text="Este mazo está vacío. Añade tu primera palabra." />
      ) : (
        <>
          <input type="search" className="search" placeholder={`Buscar en ${notes.length} notas`} value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar notas" />
          {results.length === 0 ? <p className="muted">Ninguna nota con «{query.trim()}».</p> : <NoteList notes={results} />}
        </>
      )}
    </div>
  );
}

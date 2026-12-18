import { Link } from 'react-router-dom';
import type { Note } from '../domain/types';
import { joinParts } from '../../../shared/text';
import { ToneHanzi, TonePinyin } from './Tones';

const LIMIT = 200;

/** Notes as rows: coloured hanzi, pinyin and meaning. Shows the first 200; search narrows it. */
export function NoteList({ notes, deckName, hrefOf }: { notes: Note[]; deckName?: (id: string) => string; hrefOf?: (n: Note) => string }) {
  return (
    <>
      <ul className="nav-list note-list">
        {notes.slice(0, LIMIT).map((n) => (
          <li key={n.id}>
            <Link to={hrefOf ? hrefOf(n) : `/chino/nota/${n.id}`} className="nav-row note-row">
              <ToneHanzi hanzi={n.hanzi} pinyin={n.pinyin} className="note-hanzi" />
              <span className="tx-text">
                <TonePinyin pinyin={n.pinyin} className="tx-sub" />
                <span className="note-meaning">{n.meaning}</span>
                {(deckName || n.origin) && <span className="tx-sub">{joinParts(deckName?.(n.deckId), n.origin)}</span>}
              </span>
              <span className="nav-chevron" aria-hidden="true">›</span>
            </Link>
          </li>
        ))}
      </ul>
      {notes.length > LIMIT && <p className="muted small-note">Se muestran {LIMIT} de {notes.length}. Busca para encontrar el resto.</p>}
    </>
  );
}

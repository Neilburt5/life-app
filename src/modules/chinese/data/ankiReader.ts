import type { Database, SqlJsStatic } from 'sql.js';
import type { AnkiCard, AnkiCollection, AnkiDeck, AnkiNote, AnkiNoteType } from '../domain/anki';

/**
 * Reads an Anki package (.apkg / .colpkg): a zip with the collection as SQLite.
 * Newest first: collection.anki21b (zstd-compressed, schema 18: notetypes/fields/decks tables),
 * then collection.anki21 and collection.anki2 (schema 11: note types and decks as JSON in `col`).
 * Media files are never unpacked. Libraries are loaded on demand.
 */
export async function readAnkiPackage(bytes: Uint8Array, loadSql: () => Promise<SqlJsStatic>): Promise<AnkiCollection> {
  const { unzipSync } = await import('fflate');
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, { filter: (f) => /^collection\.anki(2|21|21b)$/.test(f.name) });
  } catch {
    throw new Error('El archivo no es un paquete de Anki (.apkg).');
  }
  let format: AnkiCollection['format'];
  let sqlite: Uint8Array;
  if (files['collection.anki21b']) {
    const { decompress } = await import('fzstd');
    format = 'anki21b';
    sqlite = decompress(files['collection.anki21b']);
  } else if (files['collection.anki21']) {
    format = 'anki21';
    sqlite = files['collection.anki21'];
  } else if (files['collection.anki2']) {
    format = 'anki2';
    sqlite = files['collection.anki2'];
  } else {
    throw new Error('El archivo no contiene una colección de Anki.');
  }

  const SQL = await loadSql();
  const db = new SQL.Database(sqlite);
  try {
    const crt = Number(rows(db, 'SELECT crt FROM col')[0]?.crt ?? 0);
    const modern = rows(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'notetypes'").length > 0;
    const { noteTypes, decks } = modern ? readModern(db) : readLegacy(db);
    const notes: AnkiNote[] = rows(db, 'SELECT id, mid, flds, tags FROM notes').map((r) => ({
      id: String(r.id), mid: String(r.mid), fields: String(r.flds ?? '').split('\x1f'), tags: String(r.tags ?? '').trim().split(/\s+/).filter((t) => t !== ''),
    }));
    const cards: AnkiCard[] = rows(db, 'SELECT id, nid, did, odid, ord, type, queue, due, ivl, factor, reps, lapses, data FROM cards').map((r) => ({
      id: String(r.id), nid: String(r.nid), did: String(r.did), odid: String(r.odid ?? 0), ord: Number(r.ord), type: Number(r.type), queue: Number(r.queue),
      due: Number(r.due), ivl: Number(r.ivl), factor: Number(r.factor), reps: Number(r.reps), lapses: Number(r.lapses), data: String(r.data ?? ''),
    }));
    return { format, crt, noteTypes, decks, notes, cards };
  } finally {
    db.close();
  }
}

type Row = Record<string, unknown>;

function rows(db: Database, sql: string): Row[] {
  const [result] = db.exec(sql);
  if (!result) return [];
  return result.values.map((values) => Object.fromEntries(result.columns.map((c, i) => [c, values[i]])));
}

/** Schema 11: `col.models` and `col.decks` are JSON objects keyed by id. */
function readLegacy(db: Database): { noteTypes: AnkiNoteType[]; decks: AnkiDeck[] } {
  const col = rows(db, 'SELECT models, decks FROM col')[0] ?? {};
  const models = JSON.parse(String(col.models ?? '{}')) as Record<string, { id: number | string; name: string; flds: { name: string; ord: number }[] }>;
  const decks = JSON.parse(String(col.decks ?? '{}')) as Record<string, { id: number | string; name: string }>;
  return {
    noteTypes: Object.values(models).map((m) => ({ id: String(m.id), name: m.name, fields: [...m.flds].sort((a, b) => a.ord - b.ord).map((f) => f.name) })),
    decks: Object.values(decks).map((d) => ({ id: String(d.id), name: d.name })),
  };
}

/** Schema 18: tables `notetypes`, `fields` and `decks`; deck levels separated by \x1f. */
function readModern(db: Database): { noteTypes: AnkiNoteType[]; decks: AnkiDeck[] } {
  const fields = rows(db, 'SELECT ntid, ord, name FROM fields ORDER BY ntid, ord');
  return {
    noteTypes: rows(db, 'SELECT id, name FROM notetypes').map((t) => ({
      id: String(t.id), name: String(t.name), fields: fields.filter((f) => String(f.ntid) === String(t.id)).map((f) => String(f.name)),
    })),
    decks: rows(db, 'SELECT id, name FROM decks').map((d) => ({ id: String(d.id), name: String(d.name).split('\x1f').join('::') })),
  };
}

import type { BackupTables } from '../../data/backupFormat';
import type { SheetRows } from '../../services/excelExport';
import { DIRECTION_LABELS, GRADE_LABELS, STATE_LABELS } from './domain/labels';
import { type Card, type Deck, DIRECTIONS, type Note, type ReviewLog } from './domain/types';


const round = (n: number, decimals: number) => Math.round(n * 10 ** decimals) / 10 ** decimals;
/** ISO time -> local 'YYYY-MM-DD HH:MM', readable in Excel. */
const localTime = (iso: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** MAZOS, NOTAS, TARJETAS (scheduling of each card), REPASOS (one row per answer). */
export function chineseSheets(tables: BackupTables): Record<string, SheetRows> {
  const decks = ((tables.zhDecks ?? []) as Deck[]).slice().sort((a, b) => a.position - b.position);
  const notes = (tables.zhNotes ?? []) as Note[];
  const cards = (tables.zhCards ?? []) as Card[];
  const reviews = ((tables.zhReviews ?? []) as ReviewLog[]).slice().sort((a, b) => a.reviewedAt.localeCompare(b.reviewedAt));
  const deckName = new Map(decks.map((d) => [d.id, d.name]));
  const noteById = new Map(notes.map((n) => [n.id, n]));
  const deckOrder = new Map(decks.map((d, i) => [d.id, i]));
  const byDeck = (a: { deckId: string }, b: { deckId: string }) => (deckOrder.get(a.deckId) ?? 0) - (deckOrder.get(b.deckId) ?? 0);

  return {
    MAZOS: decks.map((d) => ({
      Mazo: d.name,
      'Nuevas al día': d.newPerDay,
      'Repasos al día': d.reviewsPerDay,
      Direcciones: d.directions.map((x) => DIRECTION_LABELS[x]).join(' · '),
      Notas: notes.filter((n) => n.deckId === d.id).length,
      Creado: localTime(d.createdAt),
      ID: d.id,
    })),
    NOTAS: notes.slice().sort((a, b) => byDeck(a, b) || a.createdAt.localeCompare(b.createdAt)).map((n) => ({
      Mazo: deckName.get(n.deckId) ?? null,
      Hanzi: n.hanzi,
      Pinyin: n.pinyin,
      Significado: n.meaning,
      Ejemplo: n.example || null,
      Etiquetas: n.tags.join(' ') || null,
      Origen: n.origin || null,
      Creada: localTime(n.createdAt),
      Modificada: localTime(n.updatedAt),
      ID: n.id,
    })),
    TARJETAS: cards.slice().sort((a, b) => byDeck(a, b) || a.order - b.order || a.noteId.localeCompare(b.noteId) || DIRECTIONS.indexOf(a.direction) - DIRECTIONS.indexOf(b.direction)).map((c) => ({
      Mazo: deckName.get(c.deckId) ?? null,
      Hanzi: noteById.get(c.noteId)?.hanzi ?? null,
      Dirección: DIRECTION_LABELS[c.direction],
      Estado: STATE_LABELS[c.state],
      'Próximo repaso': c.state === 'new' ? null : localTime(c.due),
      'Intervalo (días)': c.scheduledDays,
      Estabilidad: round(c.stability, 2),
      Dificultad: round(c.difficulty, 2),
      'Paso de aprendizaje': c.learningSteps,
      Repasos: c.reps,
      Fallos: c.lapses,
      'Último repaso': localTime(c.lastReview),
      Orden: c.order,
      ID: c.id,
    })),
    REPASOS: reviews.map((r) => ({
      Fecha: r.day,
      Hora: localTime(r.reviewedAt)?.slice(11) ?? null,
      Mazo: deckName.get(r.deckId) ?? null,
      Hanzi: noteById.get(r.noteId)?.hanzi ?? null,
      Dirección: DIRECTION_LABELS[r.direction],
      Respuesta: GRADE_LABELS[r.grade],
      'Estado previo': STATE_LABELS[r.stateBefore],
      'Próximo repaso': localTime(r.due),
      'Intervalo (días)': r.scheduledDays,
      Estabilidad: round(r.stability, 2),
      Dificultad: round(r.difficulty, 2),
      'ID tarjeta': r.cardId,
      ID: r.id,
    })),
  };
}

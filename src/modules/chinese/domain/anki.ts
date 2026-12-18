import { newCard } from './scheduler';
import type { Card, Deck, Note } from './types';
import { hanziKey } from './validation';

/**
 * Anki import, pure part. The reader (data/ankiReader.ts) turns an .apkg into an AnkiCollection;
 * this file decides what becomes of it. Media are ignored.
 */

export interface AnkiNoteType {
  id: string;
  name: string;
  fields: string[];
}

export interface AnkiDeck {
  id: string;
  /** Full name; levels separated by '::'. */
  name: string;
}

export interface AnkiNote {
  id: string;
  /** Note type id. */
  mid: string;
  fields: string[];
  tags: string[];
}

/** Anki's `cards` row (the columns used). */
export interface AnkiCard {
  id: string;
  nid: string;
  did: string;
  /** Original deck when the card sits in a filtered deck, else '0'. */
  odid: string;
  ord: number;
  /** 0 new, 1 learning, 2 review, 3 relearning. */
  type: number;
  /** -1 suspended, -2/-3 buried, 0 new, 1/3 learning, 2 review. */
  queue: number;
  /** New: position. Review: days since the collection was created. Learning: epoch seconds. */
  due: number;
  /** Days (review); negative = seconds (learning). */
  ivl: number;
  /** Ease in permille (2500 = 250 %). */
  factor: number;
  reps: number;
  lapses: number;
  /** JSON; with FSRS on, `{"s": stability, "d": difficulty, "lrt": last review (s)}`. */
  data: string;
}

export interface AnkiCollection {
  format: 'anki2' | 'anki21' | 'anki21b';
  /** Collection creation (epoch seconds, at the day rollover). */
  crt: number;
  noteTypes: AnkiNoteType[];
  decks: AnkiDeck[];
  notes: AnkiNote[];
  cards: AnkiCard[];
}

/** Which field (index) of a note type fills each part of a note; null = none. */
export interface FieldMapping {
  hanzi: number | null;
  pinyin: number | null;
  meaning: number | null;
  example: number | null;
}

export type MappingKey = keyof FieldMapping;

/** Origin of the notes an Anki import adds. */
export const ANKI_ORIGIN = 'Anki';

const GUESSES: [MappingKey, RegExp][] = [
  ['pinyin', /pin\s*yin|pronunc|reading|lectura/i],
  ['example', /example|sentence|ejemplo|frase|例/i],
  ['hanzi', /hanzi|hànzì|simplif|chinese|chino|charact|caracter|word|palabra|vocab|front|anverso|汉字|漢字|字/i],
  ['meaning', /mean|signific|english|ingl|spanish|espa|defin|translat|tradu|gloss|back|reverso/i],
];

/** Guess the mapping from field names; without a match, field 1 is the hanzi and field 2 the meaning. */
export function guessMapping(fields: string[]): FieldMapping {
  const mapping: FieldMapping = { hanzi: null, pinyin: null, meaning: null, example: null };
  const taken = new Set<number>();
  for (const [key, re] of GUESSES) {
    const i = fields.findIndex((f, idx) => !taken.has(idx) && re.test(f));
    if (i >= 0) {
      mapping[key] = i;
      taken.add(i);
    }
  }
  const free = () => fields.findIndex((_, idx) => !taken.has(idx));
  if (mapping.hanzi === null && free() >= 0) taken.add((mapping.hanzi = free()));
  if (mapping.meaning === null && free() >= 0) taken.add((mapping.meaning = free()));
  return mapping;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', hellip: '…', ndash: '–', mdash: '—' };

/** Plain text from an Anki field: no tags, sounds or images; line breaks become "; ". */
export function stripHtml(html: string): string {
  return html
    .replace(/\[sound:[^\]]*\]/gi, '')
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>|<\/(div|p|li|tr)>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
      if (code[0] === '#') {
        const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        return Number.isFinite(n) ? String.fromCodePoint(n) : m;
      }
      return ENTITIES[code.toLowerCase()] ?? m;
    })
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line !== '')
    .join('; ');
}

const DAY_MS = 86_400_000;
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Anki ease (permille) -> FSRS difficulty 1–10: 130 % -> 10, 250 % -> 5, 350 %+ -> 1. */
export const difficultyFromEase = (factor: number) => clamp(10 - ((factor || 2500) / 1000 - 1.3) * (5 / 1.2), 1, 10);

function parseData(data: string): { s?: number; d?: number; lrt?: number } {
  try {
    const v = JSON.parse(data || '{}') as Record<string, unknown>;
    const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : undefined);
    return { s: num(v.s), d: num(v.d), lrt: num(v.lrt) };
  } catch {
    return {};
  }
}

export type Progress =
  | { kind: 'new' }
  | { kind: 'learning' }
  | { kind: 'review'; due: string; stability: number; difficulty: number; scheduledDays: number; reps: number; lapses: number; lastReview: string };

/**
 * What an Anki card brings. Review cards keep their due date and interval, with Anki's FSRS memory
 * state when it has one (else stability = interval, difficulty from the ease). Relearning cards are
 * due now. Learning cards start again as new.
 */
export function cardProgress(card: AnkiCard, crt: number, now: Date): Progress {
  if (card.type === 0) return { kind: 'new' };
  if (card.type === 1) return { kind: 'learning' };
  const data = parseData(card.data);
  const ivl = Math.max(1, Math.round(card.ivl));
  const due = card.type === 2 ? new Date(crt * 1000 + card.due * DAY_MS) : now;
  const lastReview = data.lrt ? new Date(data.lrt * 1000) : new Date(Math.min(now.getTime(), (card.type === 2 ? due.getTime() : now.getTime()) - ivl * DAY_MS));
  return {
    kind: 'review',
    due: due.toISOString(),
    stability: clamp(data.s ?? ivl, 0.1, 36500),
    difficulty: clamp(data.d ?? difficultyFromEase(card.factor), 1, 10),
    scheduledDays: ivl,
    reps: Math.max(1, card.reps),
    lapses: Math.max(0, card.lapses),
    lastReview: lastReview.toISOString(),
  };
}

/** Where notes go: one deck per Anki deck (reusing a deck with the same name), or all into one deck. */
export type ImportTarget = { kind: 'perDeck' } | { kind: 'deck'; deckId: string };

export interface ImportSummary {
  notes: number;
  /** Notes whose hanzi → significado card keeps Anki's progress. */
  withProgress: number;
  /** Notes whose card was in learning in Anki and starts again as new. */
  learningAsNew: number;
  newCards: number;
  duplicates: number;
  /** Notes left out because the hanzi field is empty. */
  empty: number;
  /** Suspended in Anki; imported as normal cards. */
  suspended: number;
  decksCreated: number;
}

export interface ImportPlan {
  decks: Deck[];
  notes: Note[];
  cards: Card[];
  summary: ImportSummary;
  /** Notes that need pinyin generated (no pinyin field mapped, or it is empty). */
  needPinyin: string[];
}

/** Anki deck name for display: "HSK::Nivel 1" -> "HSK › Nivel 1". */
export const deckLabel = (name: string) => name.split('::').map((s) => s.trim()).join(' › ');

export function planImport(args: {
  collection: AnkiCollection;
  mappings: Record<string, FieldMapping>;
  target: ImportTarget;
  decks: Deck[];
  notes: Note[];
  cards: Card[];
  now: Date;
  newId: () => string;
}): ImportPlan {
  const { collection, mappings, target, now, newId } = args;
  const nowIso = now.toISOString();
  const summary: ImportSummary = { notes: 0, withProgress: 0, learningAsNew: 0, newCards: 0, duplicates: 0, empty: 0, suspended: 0, decksCreated: 0 };
  const plan: ImportPlan = { decks: [], notes: [], cards: [], summary, needPinyin: [] };

  // The card that carries a note's progress and deck: its first template (lowest ord).
  const firstCard = new Map<string, AnkiCard>();
  for (const c of collection.cards) {
    const cur = firstCard.get(c.nid);
    if (!cur || c.ord < cur.ord) firstCard.set(c.nid, c);
  }
  const ankiDeckName = new Map(collection.decks.map((d) => [d.id, d.name]));

  // Destination decks, created on first use.
  const decksByName = new Map(args.decks.map((d) => [d.name, d]));
  let nextPosition = args.decks.reduce((max, d) => Math.max(max, d.position), -1) + 1;
  const deckFor = (ankiDeckId: string): Deck => {
    if (target.kind === 'deck') return args.decks.find((d) => d.id === target.deckId)!;
    const name = deckLabel(ankiDeckName.get(ankiDeckId) ?? 'Anki');
    let deck = decksByName.get(name);
    if (!deck) {
      deck = { id: newId(), name, newPerDay: 20, reviewsPerDay: 200, directions: ['recognition'], position: nextPosition++, createdAt: nowIso, updatedAt: nowIso };
      decksByName.set(name, deck);
      plan.decks.push(deck);
    }
    return deck;
  };
  if (target.kind === 'deck' && !args.decks.some((d) => d.id === target.deckId)) throw new Error('El mazo de destino ya no existe.');

  // Duplicates by hanzi within each destination deck, including notes added by this import.
  const seen = new Map<string, Set<string>>();
  for (const n of args.notes) {
    if (!seen.has(n.deckId)) seen.set(n.deckId, new Set());
    seen.get(n.deckId)!.add(hanziKey(n.hanzi));
  }
  const nextOrder = new Map<string, number>();
  for (const c of args.cards) nextOrder.set(c.deckId, Math.max(nextOrder.get(c.deckId) ?? 0, c.order + 1));

  // Anki's order: new cards by position, the others before them.
  const notes = [...collection.notes].sort((a, b) => {
    const ca = firstCard.get(a.id);
    const cb = firstCard.get(b.id);
    const ka = ca && ca.type === 0 ? ca.due : -1;
    const kb = cb && cb.type === 0 ? cb.due : -1;
    return ka - kb || a.id.localeCompare(b.id);
  });

  for (const an of notes) {
    const mapping = mappings[an.mid];
    if (!mapping) continue;
    const field = (i: number | null) => (i === null ? '' : stripHtml(an.fields[i] ?? ''));
    const hanzi = field(mapping.hanzi);
    if (hanzi === '') {
      summary.empty++;
      continue;
    }
    const card = firstCard.get(an.id);
    const deck = deckFor(card ? (card.odid !== '0' ? card.odid : card.did) : (collection.decks[0]?.id ?? '1'));
    const keys = seen.get(deck.id) ?? new Set<string>();
    seen.set(deck.id, keys);
    if (keys.has(hanziKey(hanzi))) {
      summary.duplicates++;
      continue;
    }
    keys.add(hanziKey(hanzi));

    const note: Note = {
      id: newId(), deckId: deck.id, hanzi, pinyin: field(mapping.pinyin), meaning: field(mapping.meaning), example: field(mapping.example),
      tags: an.tags.filter((t) => t !== ''), origin: ANKI_ORIGIN, createdAt: nowIso, updatedAt: nowIso,
    };
    const order = nextOrder.get(deck.id) ?? 0;
    nextOrder.set(deck.id, order + 1);
    const recognition = newCard(note.id, deck.id, 'recognition', order, now);
    const production = newCard(note.id, deck.id, 'production', order, now);
    const progress = card ? cardProgress(card, collection.crt, now) : ({ kind: 'new' } as const);
    if (progress.kind === 'review') {
      Object.assign(recognition, {
        state: 'review' as const, due: progress.due, stability: progress.stability, difficulty: progress.difficulty,
        scheduledDays: progress.scheduledDays, learningSteps: 0, reps: progress.reps, lapses: progress.lapses, lastReview: progress.lastReview,
      });
      summary.withProgress++;
    } else {
      if (progress.kind === 'learning') summary.learningAsNew++;
      summary.newCards++;
    }
    if (card?.queue === -1) summary.suspended++;

    plan.notes.push(note);
    plan.cards.push(recognition, production);
    if (note.pinyin === '') plan.needPinyin.push(note.id);
    summary.notes++;
  }
  // Decks created but left empty (all duplicates) are not created.
  plan.decks = plan.decks.filter((d) => plan.notes.some((n) => n.deckId === d.id));
  summary.decksCreated = plan.decks.length;
  return plan;
}

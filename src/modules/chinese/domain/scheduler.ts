import { type Card as FsrsCard, fsrs, State } from 'ts-fsrs';
import { toIsoDay } from '../../../shared/dates';
import { RETENTION } from './constants';
import { DIRECTIONS, type Card, type CardState, type Direction, type Grade, type Note, type ReviewLog } from './types';

const scheduler = fsrs({ request_retention: RETENTION, enable_fuzz: true, maximum_interval: 36500 });

const TO_FSRS: Record<CardState, State> = {
  new: State.New,
  learning: State.Learning,
  review: State.Review,
  relearning: State.Relearning,
};
const FROM_FSRS: Record<State, CardState> = {
  [State.New]: 'new',
  [State.Learning]: 'learning',
  [State.Review]: 'review',
  [State.Relearning]: 'relearning',
};

export const cardId = (noteId: string, direction: Direction) => `${noteId}|${direction}`;

export function newCard(noteId: string, deckId: string, direction: Direction, order: number, now: Date): Card {
  return {
    id: cardId(noteId, direction), noteId, deckId, direction, state: 'new', due: now.toISOString(),
    stability: 0, difficulty: 0, scheduledDays: 0, learningSteps: 0, reps: 0, lapses: 0, lastReview: null, order,
  };
}

function toFsrs(card: Card): FsrsCard {
  return {
    due: new Date(card.due), stability: card.stability, difficulty: card.difficulty, scheduled_days: card.scheduledDays,
    learning_steps: card.learningSteps, reps: card.reps, lapses: card.lapses, state: TO_FSRS[card.state],
    last_review: card.lastReview ? new Date(card.lastReview) : undefined,
  };
}

function fromFsrs(card: Card, f: FsrsCard): Card {
  return {
    ...card, state: FROM_FSRS[f.state], due: f.due.toISOString(), stability: f.stability, difficulty: f.difficulty,
    scheduledDays: f.scheduled_days, learningSteps: f.learning_steps, reps: f.reps, lapses: f.lapses,
    lastReview: f.last_review ? f.last_review.toISOString() : null,
  };
}

export const GRADES: readonly Grade[] = [1, 2, 3, 4];

/** The card after each possible answer, for the interval shown on each button. */
export function previewGrades(card: Card, now: Date): Record<Grade, Card> {
  const preview = scheduler.repeat(toFsrs(card), now);
  return { 1: fromFsrs(card, preview[1].card), 2: fromFsrs(card, preview[2].card), 3: fromFsrs(card, preview[3].card), 4: fromFsrs(card, preview[4].card) };
}

/** Applies an answer: the updated card and its log entry. */
export function answerCard(card: Card, grade: Grade, now: Date, logId: string): { card: Card; log: ReviewLog } {
  const next = fromFsrs(card, scheduler.next(toFsrs(card), now, grade).card);
  const log: ReviewLog = {
    id: logId, cardId: card.id, noteId: card.noteId, deckId: card.deckId, direction: card.direction,
    day: toIsoDay(now), reviewedAt: now.toISOString(), grade, stateBefore: card.state,
    due: next.due, scheduledDays: next.scheduledDays, stability: next.stability, difficulty: next.difficulty,
  };
  return { card: next, log };
}

const oneDecimal = (n: number) => (Math.round(n * 10) / 10).toLocaleString('es-ES');

/** Time until `due`, short: "1 min", "10 min", "3 h", "4 d", "2,5 meses", "1,2 años". */
export function formatInterval(now: Date, due: Date): string {
  const minutes = Math.max(1, Math.round((due.getTime() - now.getTime()) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = minutes / 60;
  if (hours < 24) return `${Math.round(hours)} h`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} d`;
  if (days < 365) {
    const months = days / 30;
    return `${oneDecimal(months)} ${months < 1.05 ? 'mes' : 'meses'}`;
  }
  const years = days / 365;
  return `${oneDecimal(years)} ${years < 1.05 ? 'año' : 'años'}`;
}

/**
 * New cards for the directions a note does not have yet (notes from before the writing card, or
 * restored from older backups). They take the order of the note's other cards, so the note's
 * cards stay together; a note with no card at all goes after the deck's last one.
 */
export function missingCards(notes: Pick<Note, 'id' | 'deckId'>[], cards: Pick<Card, 'id' | 'noteId' | 'deckId' | 'order'>[], now: Date): Card[] {
  const have = new Set(cards.map((c) => c.id));
  const orderOf = new Map<string, number>();
  const deckMax = new Map<string, number>();
  for (const c of cards) {
    if (!orderOf.has(c.noteId) || c.order < orderOf.get(c.noteId)!) orderOf.set(c.noteId, c.order);
    deckMax.set(c.deckId, Math.max(deckMax.get(c.deckId) ?? -1, c.order));
  }
  const out: Card[] = [];
  for (const n of notes) {
    let order = orderOf.get(n.id);
    for (const d of DIRECTIONS) {
      if (have.has(cardId(n.id, d))) continue;
      if (order === undefined) {
        order = (deckMax.get(n.deckId) ?? -1) + 1;
        deckMax.set(n.deckId, order);
      }
      out.push(newCard(n.id, n.deckId, d, order, now));
    }
  }
  return out;
}

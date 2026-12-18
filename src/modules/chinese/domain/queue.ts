import { type IsoDay, toIsoDay } from '../../../shared/dates';
import type { Card, Deck, Direction, ReviewLog } from './types';

/** When nothing else is left, a learning card due within this time is shown early (as in Anki). */
export const LEARN_AHEAD_MS = 20 * 60_000;

export interface StudyQueue {
  /** (Re)learning cards due now, earliest first. */
  learning: Card[];
  /** (Re)learning cards due later today, earliest first. */
  later: Card[];
  /** Review cards due today within each deck's daily limit, most overdue first. */
  review: Card[];
  /** New cards within each deck's daily limit, in deck order. */
  fresh: Card[];
}

export const dueDay = (card: Card): IsoDay => toIsoDay(new Date(card.due));

const DIRECTION_ORDER: Record<Direction, number> = { recognition: 0, production: 1, writing: 2 };
const byDue = (a: Card, b: Card) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id);
const byOrder = (a: Card, b: Card) => a.order - b.order || DIRECTION_ORDER[a.direction] - DIRECTION_ORDER[b.direction];

/**
 * Today's cards. `logs` may hold any reviews; only today's count against the limits.
 * New siblings wait: a new card is left for another day if its note was already studied
 * today or has its other card in today's queue (as Anki buries siblings).
 */
export function buildQueue(cards: Card[], decks: Deck[], logs: ReviewLog[], now: Date, onlyDeckId?: string): StudyQueue {
  const today = toIsoDay(now);
  const todayLogs = logs.filter((l) => l.day === today);
  const nowIso = now.toISOString();
  const queue: StudyQueue = { learning: [], later: [], review: [], fresh: [] };
  const studiedNotes = new Set(todayLogs.map((l) => l.noteId));

  const sortedDecks = [...decks].sort((a, b) => a.position - b.position);
  for (const deck of sortedDecks) {
    if (onlyDeckId && deck.id !== onlyDeckId) continue;
    const enabled = new Set(deck.directions);
    const deckCards = cards.filter((c) => c.deckId === deck.id && enabled.has(c.direction));
    const deckLogs = todayLogs.filter((l) => l.deckId === deck.id);
    const reviewsLeft = Math.max(0, deck.reviewsPerDay - deckLogs.filter((l) => l.stateBefore === 'review').length);
    const newLeft = Math.max(0, deck.newPerDay - deckLogs.filter((l) => l.stateBefore === 'new').length);

    const learning = deckCards.filter((c) => c.state === 'learning' || c.state === 'relearning');
    queue.learning.push(...learning.filter((c) => c.due <= nowIso));
    queue.later.push(...learning.filter((c) => c.due > nowIso && dueDay(c) <= today));
    const review = deckCards.filter((c) => c.state === 'review' && dueDay(c) <= today).sort(byDue).slice(0, reviewsLeft);
    queue.review.push(...review);

    const busyNotes = new Set([...studiedNotes, ...learning.filter((c) => dueDay(c) <= today).map((c) => c.noteId), ...review.map((c) => c.noteId)]);
    let added = 0;
    for (const card of deckCards.filter((c) => c.state === 'new').sort(byOrder)) {
      if (added >= newLeft) break;
      if (busyNotes.has(card.noteId)) continue;
      busyNotes.add(card.noteId);
      queue.fresh.push(card);
      added++;
    }
  }
  queue.learning.sort(byDue);
  queue.later.sort(byDue);
  queue.review.sort(byDue);
  return queue;
}

/** The card to show now: learning due, then reviews, then new, then learning a bit ahead. */
export function nextCard(queue: StudyQueue, now: Date): Card | null {
  if (queue.learning.length > 0) return queue.learning[0];
  if (queue.review.length > 0) return queue.review[0];
  if (queue.fresh.length > 0) return queue.fresh[0];
  const ahead = queue.later[0];
  if (ahead && new Date(ahead.due).getTime() - now.getTime() <= LEARN_AHEAD_MS) return ahead;
  return null;
}

export interface QueueCounts {
  fresh: number;
  learning: number;
  review: number;
  total: number;
}

export function queueCounts(queue: StudyQueue): QueueCounts {
  const learning = queue.learning.length + queue.later.length;
  return { fresh: queue.fresh.length, learning, review: queue.review.length, total: queue.fresh.length + learning + queue.review.length };
}

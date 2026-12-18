import { newCard } from '../../src/modules/chinese/domain/scheduler';
import type { Card, Deck, Note, ReviewLog } from '../../src/modules/chinese/domain/types';

let n = 0;

export function deck(over: Partial<Deck> = {}): Deck {
  return {
    id: `d${++n}`, name: 'HSK 1', newPerDay: 20, reviewsPerDay: 200, directions: ['recognition', 'production'], position: 0,
    createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', ...over,
  };
}

export function note(deckId: string, over: Partial<Note> = {}): Note {
  return {
    id: `n${++n}`, deckId, hanzi: '你好', pinyin: 'nǐ hǎo', meaning: 'hola', example: '', tags: [], origin: '',
    createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', ...over,
  };
}

/** Both cards of a note, new. */
export function cardsOf(nt: Note, order: number): Card[] {
  const created = new Date('2026-12-01T00:00:00.000Z');
  return [newCard(nt.id, nt.deckId, 'recognition', order, created), newCard(nt.id, nt.deckId, 'production', order, created)];
}

/** A review-state card due at `due`. */
export function reviewCard(deckId: string, due: string, over: Partial<Card> = {}): Card {
  const noteId = `n${++n}`;
  return {
    ...newCard(noteId, deckId, 'recognition', 0, new Date('2026-12-01T00:00:00.000Z')),
    state: 'review', due, stability: 10, difficulty: 5, scheduledDays: 10, reps: 3, lastReview: '2026-12-01T10:00:00.000Z', ...over,
  };
}

export function log(card: Card, day: string, over: Partial<ReviewLog> = {}): ReviewLog {
  return {
    id: `l${++n}`, cardId: card.id, noteId: card.noteId, deckId: card.deckId, direction: card.direction, day,
    reviewedAt: `${day}T10:00:00.000Z`, grade: 3, stateBefore: card.state, due: `${day}T10:10:00.000Z`,
    scheduledDays: 0, stability: 1, difficulty: 5, ...over,
  };
}

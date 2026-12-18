import type { IsoDay } from '../../../shared/dates';

/**
 * Chinese flashcards. A note is one word or phrase; each note has one card
 * per direction. The deck decides which directions are studied.
 * Times are ISO strings (UTC); days are local `YYYY-MM-DD`.
 */

/** recognition: hanzi -> meaning. production: meaning -> hanzi. writing: meaning -> write the hanzi (phase 13). */
export type Direction = 'recognition' | 'production' | 'writing';

export const DIRECTIONS: readonly Direction[] = ['recognition', 'production', 'writing'];
/** What a new deck studies: writing is opt-in. */
export const DEFAULT_DIRECTIONS: readonly Direction[] = ['recognition', 'production'];

export type CardState = 'new' | 'learning' | 'review' | 'relearning';

/** 1 Otra vez · 2 Difícil · 3 Bien · 4 Fácil. */
export type Grade = 1 | 2 | 3 | 4;

export interface Deck {
  id: string;
  name: string;
  /** New cards introduced per day in this deck. */
  newPerDay: number;
  /** Review cards shown per day in this deck. */
  reviewsPerDay: number;
  /** Directions studied; never empty. Cards of a disabled direction stay stored but are not shown. */
  directions: Direction[];
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface Note {
  id: string;
  deckId: string;
  hanzi: string;
  pinyin: string;
  meaning: string;
  example: string;
  tags: string[];
  /** Where the word comes from, free text ("Duolingo", "Libro HSK2 L5"); '' when not set. v12. */
  origin: string;
  createdAt: string;
  updatedAt: string;
}

/** FSRS scheduling state of one direction of a note. id = `${noteId}|${direction}`. */
export interface Card {
  id: string;
  noteId: string;
  deckId: string;
  direction: Direction;
  state: CardState;
  /** When the card is next due (ISO). New cards: their creation time. */
  due: string;
  stability: number;
  difficulty: number;
  /** Interval in days set by the last review (0 while learning). */
  scheduledDays: number;
  /** Index of the current (re)learning step. */
  learningSteps: number;
  reps: number;
  lapses: number;
  lastReview: string | null;
  /** Order in which new cards are introduced within the deck (both directions of a note share it). */
  order: number;
}

/** One answer. Kept when its note or deck is deleted, so the history stays complete. */
export interface ReviewLog {
  id: string;
  cardId: string;
  noteId: string;
  deckId: string;
  direction: Direction;
  /** Local day of the review. */
  day: IsoDay;
  reviewedAt: string;
  grade: Grade;
  /** Card state before the answer. */
  stateBefore: CardState;
  /** Scheduling after the answer. */
  due: string;
  scheduledDays: number;
  stability: number;
  difficulty: number;
}

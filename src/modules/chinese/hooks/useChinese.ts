import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../../data/db';
import type { IsoDay } from '../../../shared/dates';
import type { Card, Deck, Note, ReviewLog } from '../domain/types';

/** Decks by position. */
export function useDecks(): Deck[] | undefined {
  return useLiveQuery(async () => (await db.zhDecks.toArray()).sort((a, b) => a.position - b.position), []);
}

export function useCards(): Card[] | undefined {
  return useLiveQuery(() => db.zhCards.toArray(), []);
}

/** Notes of one deck, or of every deck without `deckId`; newest first. */
export function useNotes(deckId?: string): Note[] | undefined {
  return useLiveQuery(async () => {
    const notes = deckId ? await db.zhNotes.where('deckId').equals(deckId).toArray() : await db.zhNotes.toArray();
    return notes.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [deckId]);
}

export function useNote(id: string | undefined): Note | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.zhNotes.get(id)) ?? null) : null), [id]);
}

/** Answers given on `day` (enough for the daily limits). */
export function useDayLogs(day: IsoDay): ReviewLog[] | undefined {
  return useLiveQuery(() => db.zhReviews.where('day').equals(day).toArray(), [day]);
}

/** Note count per deck. */
export function useNoteCounts(): Map<string, number> | undefined {
  return useLiveQuery(async () => {
    const counts = new Map<string, number>();
    await db.zhNotes.each((n) => counts.set(n.deckId, (counts.get(n.deckId) ?? 0) + 1));
    return counts;
  }, []);
}

/** Every answer ever given (stats). */
export function useAllLogs(): ReviewLog[] | undefined {
  return useLiveQuery(() => db.zhReviews.toArray(), []);
}

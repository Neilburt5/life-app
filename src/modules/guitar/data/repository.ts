import { type LifeDatabase, db as defaultDb } from '../../../data/db';
import { todayIso } from '../../../shared/dates';
import type { ChordId } from '../domain/chords';
import { isGuitarSession, type GuitarSession } from '../domain/practice';

export interface RoundDraft {
  chords: ChordId[];
  seconds: number;
  changes: number;
  bpm: number | null;
}

export function createGuitarRepository(db: LifeDatabase, clock: () => Date = () => new Date()) {
  return {
    /** Saves a finished round; returns it, or null when the numbers are not valid. */
    async saveRound(d: RoundDraft): Promise<GuitarSession | null> {
      const now = clock();
      const session: GuitarSession = { id: crypto.randomUUID(), day: todayIso(now), chords: [...d.chords], seconds: d.seconds, changes: d.changes, bpm: d.bpm, createdAt: now.toISOString() };
      if (!isGuitarSession(session)) return null;
      await db.guitarSessions.add(session);
      return session;
    },
    async remove(id: string): Promise<void> {
      await db.guitarSessions.delete(id);
    },
  };
}

export const guitarRepo = createGuitarRepository(defaultDb);

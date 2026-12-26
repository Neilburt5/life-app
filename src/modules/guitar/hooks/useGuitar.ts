import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../../data/db';
import type { GuitarSession } from '../domain/practice';

/** Every round, oldest first (a few a day: small). */
export function useGuitarSessions(): GuitarSession[] | undefined {
  return useLiveQuery(() => db.guitarSessions.toArray().then((l) => l.sort((a, b) => a.createdAt.localeCompare(b.createdAt))), []);
}

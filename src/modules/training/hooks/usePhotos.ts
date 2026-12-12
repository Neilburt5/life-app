import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../../data/db';
import type { ProgressPhoto } from '../domain/types';

/** Progress photos, newest day first. */
export function usePhotos(): ProgressPhoto[] | undefined {
  return useLiveQuery(async () => {
    const all = await db.progressPhotos.toArray();
    return all.sort((a, b) => b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt));
  }, []);
}

import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../../data/db';
import { base64Size } from '../../../shared/blobCodec';

/** How many photos there are (progress + meals) and how many bytes they add to the backup. */
export function usePhotoStats(): { count: number; backupBytes: number } | undefined {
  return useLiveQuery(async () => {
    let count = 0;
    let bytes = 0;
    await db.progressPhotos.each((p) => { count += 1; bytes += base64Size(p.blob.size); });
    await db.meals.each((m) => { if (m.photo) { count += 1; bytes += base64Size(m.photo.size); } });
    return { count, backupBytes: bytes };
  }, []);
}

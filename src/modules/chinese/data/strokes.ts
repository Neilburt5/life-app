import { db as defaultDb, type LifeDatabase } from '../../../data/db';
import { hanChars, isCharData, strokeUrl, type CharData } from '../domain/strokes';

type Fetch = typeof fetch;

/** How many characters the background download asks for at once. */
const BATCH = 6;

export function createStrokeStore(db: LifeDatabase, base: string = import.meta.env.BASE_URL, fetchFn: Fetch = (...a) => fetch(...a), clock: () => Date = () => new Date()) {
  /** Fetches one character from the site and caches it; null when the site has no file. Throws when offline. */
  async function download(char: string): Promise<CharData | null> {
    const res = await fetchFn(strokeUrl(base, char));
    if (res.status === 404) {
      await db.zhStrokes.put({ char, data: null, fetchedAt: clock().toISOString() });
      return null;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body: unknown = await res.json();
    const data = isCharData(body) ? body : null;
    await db.zhStrokes.put({ char, data, fetchedAt: clock().toISOString() });
    return data;
  }

  return {
    /** The strokes of a character: from the phone, else from the site. null if it has none; throws when offline and not cached. */
    async load(char: string): Promise<CharData | null> {
      const cached = await db.zhStrokes.get(char);
      if (cached) return cached.data;
      return download(char);
    },

    /** Characters among `chars` not cached yet. */
    async missing(chars: string[]): Promise<string[]> {
      const got = await db.zhStrokes.bulkGet(chars);
      return chars.filter((_, i) => got[i] === undefined);
    },

    /**
     * Downloads the strokes of every character in the notes that is not on the phone yet, a few at a
     * time, so writing works offline later. Stops quietly at the first network error. Returns how many it got.
     */
    async prefetchNotes(): Promise<number> {
      const chars = new Set<string>();
      await db.zhNotes.each((n) => hanChars(n.hanzi).forEach((c) => chars.add(c)));
      const todo = await this.missing([...chars]);
      let done = 0;
      for (let i = 0; i < todo.length; i += BATCH) {
        try {
          await Promise.all(todo.slice(i, i + BATCH).map(download));
        } catch {
          return done;
        }
        done += Math.min(BATCH, todo.length - i);
      }
      return done;
    },
  };
}

export const strokeStore = createStrokeStore(defaultDb);

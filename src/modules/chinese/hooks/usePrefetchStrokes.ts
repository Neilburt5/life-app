import { useEffect } from 'react';
import { strokeStore } from '../data/strokes';

let started = false;

/**
 * Once per app session, when online: downloads the strokes of the characters in the notes that are
 * not on the phone yet, so writing practice works offline. Silent; failures wait for next time.
 */
export function usePrefetchStrokes(): void {
  useEffect(() => {
    if (started || !navigator.onLine) return;
    started = true;
    void strokeStore.prefetchNotes().catch(() => {
      started = false;
    });
  }, []);
}

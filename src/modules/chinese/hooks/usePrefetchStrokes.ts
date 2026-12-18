import { useEffect } from 'react';
import { chineseRepo } from '../data/repository';
import { strokeStore } from '../data/strokes';

let started = false;
let checked = false;

/**
 * Once per app session, when online: downloads the strokes of the characters in the notes that are
 * not on the phone yet, so writing practice works offline. Silent; failures wait for next time.
 */
export function usePrefetchStrokes(): void {
  useEffect(() => {
    // Also once per session: notes missing a card (e.g. restored from a backup before the writing card) get it.
    if (!checked) {
      checked = true;
      void chineseRepo.ensureCards().catch(() => {
        checked = false;
      });
    }
    if (started || !navigator.onLine) return;
    started = true;
    void strokeStore.prefetchNotes().catch(() => {
      started = false;
    });
  }, []);
}

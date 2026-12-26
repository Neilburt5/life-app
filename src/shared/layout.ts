import { useSyncExternalStore } from 'react';

/**
 * The two layouts (T89): "pocket" (iPhone, narrow iPad Split View) and "wide" (iPad), chosen by the
 * window, not the device. The height condition keeps an iPhone on its side in the pocket layout.
 * Keep in step with the media queries in index.css.
 */
export const WIDE_QUERY = '(min-width: 700px) and (min-height: 600px)';
/** Room for a list and its detail side by side (iPad on its side, T90). */
export const SPLIT_QUERY = '(min-width: 1000px) and (min-height: 600px)';

const matches = (query: string) => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches;

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (change) => {
      if (!window.matchMedia) return () => undefined;
      const list = window.matchMedia(query);
      list.addEventListener('change', change);
      return () => list.removeEventListener('change', change);
    },
    () => matches(query),
    () => false,
  );
}

export const isWide = () => matches(WIDE_QUERY);

/** True while the window is wide enough for the iPad layout; follows rotation and Split View. */
export const useWide = () => useMedia(WIDE_QUERY);

/** True while a list and its detail fit side by side. */
export const useSplit = () => useMedia(SPLIT_QUERY);

/** iPadOS Safari says "Macintosh" but has touch; the copy names the device the data is on. */
export const isIpad = () =>
  typeof navigator !== 'undefined' && (/iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));

/** "móvil" or "iPad", for sentences like "en este móvil". */
export const deviceWord = () => (isIpad() ? 'iPad' : 'móvil');

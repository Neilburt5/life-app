import { useSyncExternalStore } from 'react';

/**
 * The two layouts (T89): "pocket" (iPhone, narrow iPad Split View) and "wide" (iPad), chosen by the
 * window, not the device. The height condition keeps an iPhone on its side in the pocket layout.
 * Keep in step with `@media (min-width: 700px) and (min-height: 600px)` in index.css.
 */
export const WIDE_QUERY = '(min-width: 700px) and (min-height: 600px)';

function subscribe(change: () => void) {
  if (!window.matchMedia) return () => undefined;
  const query = window.matchMedia(WIDE_QUERY);
  query.addEventListener('change', change);
  return () => query.removeEventListener('change', change);
}

export const isWide = () => typeof window !== 'undefined' && !!window.matchMedia?.(WIDE_QUERY).matches;

/** True while the window is wide enough for the iPad layout; follows rotation and Split View. */
export function useWide(): boolean {
  return useSyncExternalStore(subscribe, isWide, () => false);
}

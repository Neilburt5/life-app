import { useEffect, useState, useSyncExternalStore } from 'react';

/**
 * Light / dark appearance (T60). A device preference in localStorage, not in the backup:
 * index.html applies it before the first paint (same key and values), this module keeps it in sync.
 */
export type ThemePref = 'auto' | 'light' | 'dark';
export type Theme = 'light' | 'dark';

export const THEME_KEY = 'home.theme';
/** Status bar / browser chrome colour per theme: the page background (--paper). */
export const THEME_COLORS: Record<Theme, string> = { light: '#f5f1e9', dark: '#0f0e0c' };

export function parseThemePref(raw: string | null): ThemePref {
  return raw === 'light' || raw === 'dark' ? raw : 'auto';
}

export function resolveTheme(pref: ThemePref, systemDark: boolean): Theme {
  return pref === 'auto' ? (systemDark ? 'dark' : 'light') : pref;
}

const media = () => window.matchMedia('(prefers-color-scheme: dark)');

function readPref(): ThemePref {
  try {
    return parseThemePref(localStorage.getItem(THEME_KEY));
  } catch {
    return 'auto';
  }
}

export function applyTheme(pref: ThemePref = readPref()): void {
  const theme = resolveTheme(pref, media().matches);
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
}

/** Follows the iPhone's setting while the preference is "auto". Call once at start-up. */
export function watchSystemTheme(): void {
  media().addEventListener('change', () => applyTheme());
  applyTheme();
}

function subscribeTheme(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

/** The theme on screen right now, for code that paints with JS (canvas, SVG libraries) instead of CSS. */
export function useActiveTheme(): Theme {
  return useSyncExternalStore(subscribeTheme, () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'));
}

export function useThemePref(): [ThemePref, (pref: ThemePref) => void] {
  const [pref, setPref] = useState<ThemePref>(readPref);
  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, pref);
    } catch {
      /* private mode: the choice lasts this session */
    }
    applyTheme(pref);
  }, [pref]);
  return [pref, setPref];
}

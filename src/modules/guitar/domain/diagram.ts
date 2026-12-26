import type { Voicing } from './chords';

/** Frets a chord box shows. */
export const FRETS = 5;
const STRING_NAMES = ['Mi grave', 'La', 'Re', 'Sol', 'Si', 'Mi agudo'];

/** First fret drawn: 1 (with the nut) when the chord fits in the first frets, else its lowest fret. */
export function windowStart(v: Voicing): number {
  const fretted = v.frets.filter((f): f is number => f !== null && f > 0);
  const max = fretted.length ? Math.max(...fretted) : 0;
  return max <= FRETS ? 1 : v.position;
}

/** "Mi grave al aire, La traste 3 con el dedo 3…" for VoiceOver. */
export function describeVoicing(v: Voicing): string {
  return v.frets
    .map((f, i) => (f === null ? `${STRING_NAMES[i]} sin tocar` : f === 0 ? `${STRING_NAMES[i]} al aire` : `${STRING_NAMES[i]} traste ${f}, dedo ${v.fingers[i]}`))
    .join('; ');
}

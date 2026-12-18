/**
 * Stroke data for writing practice (phase 13). One file per character from hanzi-writer-data
 * (Make Me a Hanzi, Arphic Public License), served by the app's own site and cached on the phone.
 */

/** What Hanzi Writer needs for one character: SVG paths and the median line of each stroke. */
export interface CharData {
  strokes: string[];
  medians: number[][][];
  radStrokes?: number[];
}

/** A cached character. data null: the site has no file for it (punctuation, rare characters), so it is not asked again. */
export interface StrokeEntry {
  char: string;
  data: CharData | null;
  fetchedAt: string;
}

const HAN = /\p{Script=Han}/u;

/** The Chinese characters of a text, once each, in order of appearance. */
export function hanChars(text: string): string[] {
  const out: string[] = [];
  for (const ch of text.normalize('NFC')) if (HAN.test(ch) && !out.includes(ch)) out.push(ch);
  return out;
}

/** Every Chinese character of a text in order, repeats included (谢谢 is written twice). */
export function hanSequence(text: string): string[] {
  return [...text.normalize('NFC')].filter((ch) => HAN.test(ch));
}

export function isCharData(v: unknown): v is CharData {
  if (typeof v !== 'object' || v === null) return false;
  const d = v as Record<string, unknown>;
  return Array.isArray(d.strokes) && d.strokes.length > 0 && d.strokes.every((s) => typeof s === 'string')
    && Array.isArray(d.medians) && d.medians.length === d.strokes.length
    && d.medians.every((m) => Array.isArray(m) && m.every((p) => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number')));
}

/** The file of a character on the app's site, e.g. /life-app/strokes/%E6%88%91.json. */
export const strokeUrl = (base: string, char: string): string => `${base}strokes/${encodeURIComponent(char)}.json`;

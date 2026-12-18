import type { Note } from './types';

/** Lower case without accents or tone marks: "Nǐ Hǎo" -> "ni hao", "canción" -> "cancion". ü stays u. */
export const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * Notes matching every word of the query, in hanzi, pinyin (with or without tones or spaces),
 * meaning, example, tags or origin. An empty query matches everything.
 */
export function searchNotes(notes: Note[], query: string): Note[] {
  const words = fold(query).split(/\s+/).filter((w) => w !== '');
  if (words.length === 0) return notes;
  return notes.filter((n) => {
    const pinyin = fold(n.pinyin);
    const haystack = [n.hanzi, pinyin, pinyin.replace(/[\s']/g, ''), fold(n.meaning), fold(n.example), ...n.tags.map(fold), fold(n.origin ?? '')].join('\n');
    return words.every((w) => haystack.includes(w));
  });
}

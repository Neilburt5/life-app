/**
 * Pinyin with tone marks for the Chinese characters in a text, e.g. "你好！" -> "nǐ hǎo".
 * pinyin-pro (with its dictionary) is loaded on first use, so it stays out of the main bundle.
 * The result is a suggestion: polyphonic characters can be wrong, so the field stays editable.
 */
export async function suggestPinyin(hanzi: string): Promise<string> {
  if (!/\p{Script=Han}/u.test(hanzi)) return '';
  const { pinyin } = await import('pinyin-pro');
  return pinyin(hanzi, { toneType: 'symbol', nonZh: 'removed' }).replace(/\s+/g, ' ').trim();
}

/** Fills in missing pinyin on the given notes (in place). */
export async function fillPinyin(notes: { pinyin: string; hanzi: string }[]): Promise<void> {
  for (const note of notes) if (note.pinyin === '') note.pinyin = await suggestPinyin(note.hanzi);
}

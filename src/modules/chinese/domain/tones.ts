/** Mandarin tones from pinyin. 5 = neutral tone (or unknown). */
export type Tone = 1 | 2 | 3 | 4 | 5;

const MARKS: Record<string, Tone> = {};
for (const [tone, chars] of [[1, 'āēīōūǖĀĒĪŌŪǕ'], [2, 'áéíóúǘÁÉÍÓÚǗ'], [3, 'ǎěǐǒǔǚǍĚǏǑǓǙ'], [4, 'àèìòùǜÀÈÌÒÙǛ']] as const) {
  for (const ch of chars) MARKS[ch] = tone;
}

/** Tone of one syllable: from a tone mark ("hǎo") or a trailing digit ("hao3"). */
export function syllableTone(syllable: string): Tone {
  const s = syllable.normalize('NFC');
  const digit = /([1-5])$/.exec(s);
  if (digit) return Number(digit[1]) as Tone;
  for (const ch of s) if (MARKS[ch]) return MARKS[ch];
  return 5;
}

/** Splits pinyin into syllables on spaces and apostrophes ("xī'ān", "ni3 hao3"). Punctuation is dropped. */
export function splitPinyin(pinyin: string): string[] {
  return pinyin
    .normalize('NFC')
    .split(/[\s'’·,，.。!！?？;；:：-]+/)
    .filter((s) => s !== '');
}

const isHan = (ch: string) => /\p{Script=Han}/u.test(ch);

export interface ToneSegment {
  text: string;
  tone: Tone;
}

/**
 * Hanzi paired with tones for colouring: the n-th Chinese character takes the tone of the
 * n-th syllable. If the counts don't match (e.g. pinyin without spaces), everything is neutral.
 */
export function hanziTones(hanzi: string, pinyin: string): ToneSegment[] {
  const syllables = splitPinyin(pinyin);
  const chars = [...hanzi];
  const hanCount = chars.filter(isHan).length;
  const match = hanCount > 0 && hanCount === syllables.length;
  let i = 0;
  return chars.map((ch) => {
    if (!isHan(ch)) return { text: ch, tone: 5 };
    const tone = match ? syllableTone(syllables[i]) : 5;
    i++;
    return { text: ch, tone };
  });
}

/** Pinyin syllables with their tones, keeping the original spacing between them. */
export function pinyinTones(pinyin: string): ToneSegment[] {
  return pinyin
    .normalize('NFC')
    .split(/(\s+)/)
    .filter((s) => s !== '')
    .map((text) => ({ text, tone: /^\s+$/.test(text) ? 5 : syllableTone(text) }));
}

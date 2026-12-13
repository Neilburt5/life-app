import { hanziTones, pinyinTones } from '../domain/tones';

/** Hanzi coloured by tone (from the pinyin). */
export function ToneHanzi({ hanzi, pinyin, className }: { hanzi: string; pinyin: string; className?: string }) {
  return (
    <span className={`hanzi ${className ?? ''}`} lang="zh-CN">
      {hanziTones(hanzi, pinyin).map((s, i) => <span key={i} className={`tone-${s.tone}`}>{s.text}</span>)}
    </span>
  );
}

/** Pinyin with each syllable coloured by its tone. */
export function TonePinyin({ pinyin, className }: { pinyin: string; className?: string }) {
  return (
    <span className={`pinyin ${className ?? ''}`} lang="zh-Latn-pinyin">
      {pinyinTones(pinyin).map((s, i) => <span key={i} className={`tone-${s.tone}`}>{s.text}</span>)}
    </span>
  );
}

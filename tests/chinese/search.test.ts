import { describe, expect, it } from 'vitest';
import { fold, searchNotes } from '../../src/modules/chinese/domain/search';
import { note } from './factories';

describe('note search', () => {
  const a = note('d', { hanzi: '你好', pinyin: 'nǐ hǎo', meaning: 'hola', tags: ['saludos'] });
  const b = note('d', { hanzi: '银行', pinyin: 'yín háng', meaning: 'banco', example: 'Voy al banco' });
  const c = note('d', { hanzi: '女', pinyin: 'nǚ', meaning: 'mujer, canción' });

  it('folds tone marks and accents', () => {
    expect(fold('Nǐ Hǎo')).toBe('ni hao');
    expect(fold('nǚ')).toBe('nu');
  });

  it('matches hanzi, pinyin with or without tones and spaces, meaning, example and tags', () => {
    expect(searchNotes([a, b, c], '好')).toEqual([a]);
    expect(searchNotes([a, b, c], 'nihao')).toEqual([a]);
    expect(searchNotes([a, b, c], 'yín')).toEqual([b]);
    expect(searchNotes([a, b, c], 'cancion')).toEqual([c]);
    expect(searchNotes([a, b, c], 'voy banco')).toEqual([b]);
    expect(searchNotes([a, b, c], 'saludos')).toEqual([a]);
    expect(searchNotes([a, b, c], '  ')).toEqual([a, b, c]);
    expect(searchNotes([a, b, c], 'xyz')).toEqual([]);
  });
});

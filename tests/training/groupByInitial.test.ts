import { describe, expect, it } from 'vitest';
import { groupByInitial } from '../../src/modules/training/domain/catalog';

describe('groupByInitial', () => {
  it('groups a sorted list by initial, accents folded, symbols under #', () => {
    const items = ['1RM test', 'Abdominales', 'Ábaco', 'Curl', 'Dominadas', 'Dips'].map((name) => ({ name }));
    expect(groupByInitial(items).map((g) => [g.letter, g.items.map((i) => i.name)])).toEqual([
      ['#', ['1RM test']],
      ['A', ['Abdominales', 'Ábaco']],
      ['C', ['Curl']],
      ['D', ['Dominadas', 'Dips']],
    ]);
  });

  it('returns no groups for an empty list', () => {
    expect(groupByInitial([])).toEqual([]);
  });
});

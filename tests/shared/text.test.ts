import { describe, expect, it } from 'vitest';
import { joinParts } from '../../src/shared/text';

const NB = ' ';

describe('joinParts', () => {
  it('keeps each part together and wraps only after a separator', () => {
    expect(joinParts('1 h 05 min', '2.708 kg')).toBe(`1${NB}h${NB}05${NB}min${NB}· 2.708${NB}kg`);
  });
  it('drops empty parts', () => {
    expect(joinParts('Pecho', false, null, '', 3)).toBe(`Pecho${NB}· 3`);
  });
});

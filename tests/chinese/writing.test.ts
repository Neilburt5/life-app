import { describe, expect, it } from 'vitest';
import { describeMistakes, suggestedGrade } from '../../src/modules/chinese/domain/writing';

describe('writing', () => {
  it('suggests Bien without mistakes, Difícil up to a quarter of the strokes, else Otra vez; never Fácil', () => {
    expect(suggestedGrade(0, 7)).toBe(3);
    expect(suggestedGrade(1, 2)).toBe(2); // at least one mistake allowed
    expect(suggestedGrade(2, 7)).toBe(2); // ceil(7/4) = 2
    expect(suggestedGrade(3, 7)).toBe(1);
    expect(suggestedGrade(4, 16)).toBe(2);
    expect(suggestedGrade(5, 16)).toBe(1);
  });
  it('describes mistakes', () => {
    expect([0, 1, 4].map(describeMistakes)).toEqual(['Sin fallos', '1 fallo', '4 fallos']);
  });
});

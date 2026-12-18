import type { Grade } from './types';

export type WriteMode = 'watch' | 'guided' | 'free';

/**
 * The grade the "Escribir el hanzi" card suggests (the owner confirms it with the usual buttons):
 * no mistakes → Bien; up to a quarter of the strokes wrong (at least 1) → Difícil; more → Otra vez.
 * Never Fácil: that one is the owner's call.
 */
export function suggestedGrade(mistakes: number, strokes: number): Grade {
  if (mistakes <= 0) return 3;
  return mistakes <= Math.max(1, Math.ceil(strokes / 4)) ? 2 : 1;
}

/** "Sin fallos", "1 fallo", "4 fallos". */
export const describeMistakes = (n: number): string => (n === 0 ? 'Sin fallos' : n === 1 ? '1 fallo' : `${n} fallos`);

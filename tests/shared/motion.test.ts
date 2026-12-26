import { describe, expect, it } from 'vitest';
import { navDirection } from '../../src/shared/motion';

describe('navDirection', () => {
  it.each([
    ['/', '/semana', 'forward'],
    ['/finanzas', '/finanzas/movimiento/abc', 'forward'],
    ['/finanzas/movimiento/abc', '/finanzas', 'back'],
    ['/entreno/historial/1', '/', 'back'],
    ['/finanzas', '/habitos', null],
    ['/semana?w=2026-12-07', '/semana?w=2026-11-30', null],
    ['/chino', '/chino/escribir?c=我', 'forward'],
  ])('%s → %s is %s', (from, to, expected) => {
    expect(navDirection(from, to)).toBe(expected);
  });
});

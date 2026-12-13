import { describe, expect, it } from 'vitest';
import { linear, nearestIndex, niceTicks } from '../../src/shared/charts/scale';

describe('chart scale', () => {
  it('makes round ticks that cover the range', () => {
    expect(niceTicks(72.3, 75.8)).toEqual([72, 73, 74, 75, 76]);
    expect(niceTicks(60, 102)).toEqual([60, 80, 100, 120]);
    expect(niceTicks(0, 1)).toEqual([0, 0.25, 0.5, 0.75, 1]);
    const flat = niceTicks(80, 80);
    expect(flat[0]).toBeLessThan(80);
    expect(flat[flat.length - 1]).toBeGreaterThan(80);
  });

  it('maps linearly and finds the nearest point', () => {
    const f = linear(0, 10, 100, 0);
    expect(f(5)).toBe(50);
    expect(linear(3, 3, 0, 10)(3)).toBe(5);
    expect(nearestIndex([1, 5, 9], 6)).toBe(1);
    expect(nearestIndex([1, 5, 9], 8)).toBe(2);
    expect(nearestIndex([], 1)).toBe(-1);
  });
});

describe('formatBytes', () => {
  it('shows KB and MB', async () => {
    const { formatBytes } = await import('../../src/shared/formatBytes');
    expect(formatBytes(45_000)).toBe('45 KB');
    expect(formatBytes(1_234_567)).toBe('1,2 MB');
    expect(formatBytes(10)).toBe('1 KB');
  });
});

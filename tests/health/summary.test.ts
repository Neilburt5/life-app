import { describe, expect, it } from 'vitest';
import { averageOf, lastDay, seriesOf, weekAverages } from '../../src/modules/health/domain/summary';
import type { HealthDay } from '../../src/modules/health/domain/types';

const d = (day: string, steps: number | null, sleepMin: number | null = null): HealthDay =>
  ({ day, steps, sleepMin, restingHr: null, activeKcal: null, importedAt: '' });

describe('Salud summary', () => {
  const days = [d('2026-12-13', 8000, 420), d('2026-12-10', null, 360), d('2026-12-08', 6000), d('2026-12-01', 3000)];

  it('series skip days without the value and stay in range, oldest first', () => {
    expect(seriesOf(days, 'steps', '2026-12-02', '2026-12-13')).toEqual([{ day: '2026-12-08', value: 6000 }, { day: '2026-12-13', value: 8000 }]);
  });

  it('averages count only days with data', () => {
    expect(averageOf(days, 'sleepMin', '2026-12-07', '2026-12-13')).toEqual({ value: 390, days: 2 });
    expect(averageOf(days, 'restingHr', '2026-12-07', '2026-12-13')).toBeNull();
  });

  it('compares the last 7 days with the 7 before', () => {
    const w = weekAverages(days, '2026-12-13');
    expect(w.steps).toEqual({ now: { value: 7000, days: 2 }, before: { value: 3000, days: 1 } });
    expect(lastDay(days)).toBe('2026-12-13');
    expect(lastDay([])).toBeNull();
  });
});

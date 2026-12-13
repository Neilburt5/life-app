import { describe, expect, it } from 'vitest';
import { sleepVsTraining } from '../../src/modules/health/domain/sleepTraining';

describe('sleep and training', () => {
  it('splits workouts by the night before, at 7 hours', () => {
    const sleep = new Map([['2026-12-01', 420], ['2026-12-02', 419], ['2026-12-03', 480]]);
    const w = (day: string, volumeG: number, minutes: number, records: number) => ({ day, volumeG, minutes, records });
    const r = sleepVsTraining([w('2026-12-01', 10_000_000, 60, 1), w('2026-12-03', 12_000_000, 70, 2), w('2026-12-02', 8_000_000, 50, 0), w('2026-12-04', 1, 1, 9)], sleep);
    expect(r.good).toEqual({ workouts: 2, volumeG: 11_000_000, minutes: 65, records: 1.5 });
    expect(r.short).toEqual({ workouts: 1, volumeG: 8_000_000, minutes: 50, records: 0 });
    expect(r.unknown).toBe(1);
  });

  it('an empty group has no means', () => {
    expect(sleepVsTraining([], new Map()).good).toEqual({ workouts: 0, volumeG: null, minutes: null, records: null });
  });
});

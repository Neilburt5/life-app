import { describe, expect, it } from 'vitest';
import {
  guitarWeek, isGuitarSession, perMinute, practiceStreak, previousBest, progressBySet, setKey, type GuitarSession,
} from '../../src/modules/guitar/domain/practice';

let n = 0;
const session = (over: Partial<GuitarSession>): GuitarSession => {
  n += 1;
  return { id: `s${n}`, day: '2026-12-20', chords: ['C', 'G'], seconds: 60, changes: 30, bpm: null, createdAt: `2026-12-20T10:00:${String(n).padStart(2, '0')}Z`, ...over };
};

describe('guitar sessions', () => {
  it('validates the shape', () => {
    expect(isGuitarSession(session({}))).toBe(true);
    expect(isGuitarSession(session({ bpm: 80, chords: ['Am', 'F', 'C', 'G'] }))).toBe(true);
    expect(isGuitarSession(session({ chords: ['C'] }))).toBe(false);
    expect(isGuitarSession(session({ chords: ['C', 'C'] }))).toBe(false);
    expect(isGuitarSession(session({ chords: ['C', 'H'] }))).toBe(false);
    expect(isGuitarSession(session({ chords: ['C', 'G', 'D', 'A', 'E'] }))).toBe(false);
    expect(isGuitarSession(session({ seconds: 0 }))).toBe(false);
    expect(isGuitarSession(session({ changes: -1 }))).toBe(false);
    expect(isGuitarSession(session({ changes: 2.5 }))).toBe(false);
    expect(isGuitarSession(session({ bpm: 10 }))).toBe(false);
    expect(isGuitarSession(session({ day: '20-12-2026' }))).toBe(false);
    expect(isGuitarSession(null)).toBe(false);
  });

  it('compares per minute and treats any order as the same set', () => {
    expect(perMinute({ changes: 18, seconds: 30 })).toBe(36);
    expect(perMinute({ changes: 50, seconds: 120 })).toBe(25);
    expect(perMinute({ changes: 7, seconds: 45 })).toBe(9.3);
    expect(setKey(['G', 'C'])).toBe(setKey(['C', 'G']));
  });

  it('keeps best and last per set, the most recent first', () => {
    const list = [
      session({ day: '2026-12-18', chords: ['C', 'G'], changes: 20 }),
      session({ day: '2026-12-19', chords: ['G', 'C'], changes: 15, seconds: 30 }),
      session({ day: '2026-12-20', chords: ['C', 'G'], changes: 25 }),
      session({ day: '2026-12-19', chords: ['D', 'A'], changes: 40 }),
    ];
    const p = progressBySet(list);
    expect(p.map((x) => x.key)).toEqual(['C G', 'A D']);
    expect(p[0]).toMatchObject({ sessions: 3, best: 30, last: 25, lastDay: '2026-12-20', chords: ['C', 'G'] });
    expect(previousBest(list, ['G', 'C'])).toBe(30);
    expect(previousBest(list, ['G', 'C'], list[1].id)).toBe(25);
    expect(previousBest(list, ['Em', 'G'])).toBeNull();
  });

  it('counts the streak and the week', () => {
    const list = [session({ day: '2026-12-18' }), session({ day: '2026-12-19' }), session({ day: '2026-12-19', seconds: 30 }), session({ day: '2026-12-21', seconds: 120 })];
    expect(practiceStreak(list, '2026-12-19')).toBe(2);
    expect(practiceStreak(list, '2026-12-20')).toBe(2);
    expect(practiceStreak(list, '2026-12-21')).toBe(1);
    expect(practiceStreak(list, '2026-12-23')).toBe(0);
    expect(guitarWeek(list, '2026-12-14', '2026-12-20')).toEqual({ rounds: 3, minutes: 3, days: 2 });
    expect(guitarWeek(list, '2026-12-21', '2026-12-27')).toEqual({ rounds: 1, minutes: 2, days: 1 });
  });
});

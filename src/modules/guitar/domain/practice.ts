import { addDays, type IsoDay } from '../../../shared/dates';
import { isChordId, type ChordId } from './chords';

/**
 * One timed round of chord changes (phase 20, T93): switch between 2–4 chords as many times as you
 * can for a set time, then write down how many changes you made.
 */
export interface GuitarSession {
  id: string;
  day: IsoDay;
  /** In the order practised; 2–4 different chords. */
  chords: ChordId[];
  /** How long the round lasted (it can be stopped early). */
  seconds: number;
  changes: number;
  /** Metronome tempo, or null when it was off. */
  bpm: number | null;
  createdAt: string;
}

export const MIN_CHORDS = 2;
export const MAX_CHORDS = 4;
export const MAX_SECONDS = 600;
export const MAX_CHANGES = 999;
export const MIN_BPM = 30;
export const MAX_BPM = 240;
export const DURATIONS = [30, 60, 120] as const;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isInt = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const isDay = (v: unknown): v is IsoDay => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

export function isChordList(v: unknown): v is ChordId[] {
  return Array.isArray(v) && v.length >= MIN_CHORDS && v.length <= MAX_CHORDS && v.every(isChordId) && new Set(v).size === v.length;
}

export function isGuitarSession(v: unknown): v is GuitarSession {
  return (
    isObj(v) &&
    typeof v.id === 'string' && v.id.length > 0 &&
    isDay(v.day) &&
    isChordList(v.chords) &&
    isInt(v.seconds, 1, MAX_SECONDS) &&
    isInt(v.changes, 0, MAX_CHANGES) &&
    (v.bpm === null || isInt(v.bpm, MIN_BPM, MAX_BPM)) &&
    typeof v.createdAt === 'string'
  );
}

/** The same chords in any order are the same exercise. */
export const setKey = (chords: ChordId[]): string => [...chords].sort().join(' ');

/** Changes per minute, one decimal; what records compare (rounds of different length stay fair). */
export const perMinute = (s: Pick<GuitarSession, 'changes' | 'seconds'>): number => Math.round((s.changes * 600) / s.seconds) / 10;

/** "32,5". */
export const formatRate = (n: number): string => n.toLocaleString('es-ES', { maximumFractionDigits: 1 });

export interface SetProgress {
  key: string;
  /** As last practised. */
  chords: ChordId[];
  sessions: number;
  best: number;
  last: number;
  lastDay: IsoDay;
}

/** One entry per set of chords practised, the most recent first. */
export function progressBySet(sessions: GuitarSession[]): SetProgress[] {
  const sorted = [...sessions].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const map = new Map<string, SetProgress>();
  for (const s of sorted) {
    const key = setKey(s.chords);
    const pm = perMinute(s);
    const p = map.get(key);
    if (p) {
      p.sessions += 1;
      p.best = Math.max(p.best, pm);
      p.last = pm;
      p.lastDay = s.day;
      p.chords = s.chords;
    } else {
      map.set(key, { key, chords: s.chords, sessions: 1, best: pm, last: pm, lastDay: s.day });
    }
  }
  return [...map.values()].sort((a, b) => b.lastDay.localeCompare(a.lastDay) || b.sessions - a.sessions);
}

/** Best changes per minute for a set before this session; null the first time. */
export function previousBest(sessions: GuitarSession[], chords: ChordId[], exceptId?: string): number | null {
  const key = setKey(chords);
  const same = sessions.filter((s) => s.id !== exceptId && setKey(s.chords) === key);
  return same.length ? Math.max(...same.map(perMinute)) : null;
}

/** Days with at least one round, in a row up to `today` (today may still be empty). */
export function practiceStreak(sessions: Pick<GuitarSession, 'day'>[], today: IsoDay): number {
  const days = new Set(sessions.map((s) => s.day));
  let day = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(day)) {
    n += 1;
    day = addDays(day, -1);
  }
  return n;
}

export interface GuitarWeek {
  rounds: number;
  /** Total time changing chords, in whole minutes (rounded). */
  minutes: number;
  days: number;
}

export function guitarWeek(sessions: Pick<GuitarSession, 'day' | 'seconds'>[], from: IsoDay, to: IsoDay): GuitarWeek {
  const week = sessions.filter((s) => s.day >= from && s.day <= to);
  return {
    rounds: week.length,
    minutes: Math.round(week.reduce((n, s) => n + s.seconds, 0) / 60),
    days: new Set(week.map((s) => s.day)).size,
  };
}

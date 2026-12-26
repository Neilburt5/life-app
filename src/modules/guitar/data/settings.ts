import { useSyncExternalStore } from 'react';
import { isChordId, type ChordId } from '../domain/chords';
import { DURATIONS, MAX_BPM, MAX_CHORDS, MIN_BPM } from '../domain/practice';

/**
 * This device's guitar choices (phase 20): the chords picked for the next round and how the round
 * runs. Device-local in localStorage, like the other per-device settings: not backed up, not synced.
 */
export interface GuitarSettings {
  pick: ChordId[];
  seconds: number;
  metronome: boolean;
  bpm: number;
  /** Beats on each chord when the metronome leads the changes. */
  beatsPerChord: 1 | 2 | 4;
}

const KEY = 'home.guitar';
const DEFAULTS: GuitarSettings = { pick: ['Em', 'G'], seconds: 60, metronome: false, bpm: 60, beatsPerChord: 4 };

function read(): GuitarSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<GuitarSettings> | null;
    if (!raw || typeof raw !== 'object') return DEFAULTS;
    const pick = Array.isArray(raw.pick) ? [...new Set(raw.pick.filter(isChordId))].slice(0, MAX_CHORDS) : DEFAULTS.pick;
    return {
      pick,
      seconds: (DURATIONS as readonly number[]).includes(raw.seconds as number) ? (raw.seconds as number) : DEFAULTS.seconds,
      metronome: typeof raw.metronome === 'boolean' ? raw.metronome : DEFAULTS.metronome,
      bpm: Number.isInteger(raw.bpm) && (raw.bpm as number) >= MIN_BPM && (raw.bpm as number) <= MAX_BPM ? (raw.bpm as number) : DEFAULTS.bpm,
      beatsPerChord: raw.beatsPerChord === 1 || raw.beatsPerChord === 2 || raw.beatsPerChord === 4 ? raw.beatsPerChord : DEFAULTS.beatsPerChord,
    };
  } catch {
    return DEFAULTS;
  }
}

let current: GuitarSettings | null = null;
const listeners = new Set<() => void>();
const snapshot = () => (current ??= read());

export function setGuitarSettings(patch: Partial<GuitarSettings>): void {
  current = { ...snapshot(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Private mode or full storage: the choice lasts until the app closes.
  }
  listeners.forEach((l) => l());
}

export function useGuitarSettings(): GuitarSettings {
  return useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, snapshot);
}

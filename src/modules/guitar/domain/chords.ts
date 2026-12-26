/**
 * Guitar chords (phase 20, T93), standard tuning. Every voicing is built here from a few shapes
 * written for this app: open chords at their own place, and movable shapes (the E, A and D forms)
 * slid up the neck. No chord database is bundled; tests check every voicing against the theory.
 */

/** Strings from the low E (index 0) to the high E (index 5). MIDI notes of the open strings. */
export const OPEN_STRINGS = [40, 45, 50, 55, 59, 64] as const;

/** Pitch classes 0..11 from C, spelled as on chord sheets. Ids are ASCII; names use ♯ and ♭. */
export const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;
export type Root = (typeof ROOTS)[number];
/** Spanish names, shown under the letter: the owner reads both. */
const SOLFEGE = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];

export const QUALITIES = ['', 'm', '7', 'm7', 'maj7', 'sus2', 'sus4'] as const;
export type Quality = (typeof QUALITIES)[number];

export const QUALITY_LABEL: Record<Quality, string> = {
  '': 'Mayor',
  m: 'Menor',
  '7': 'Séptima',
  m7: 'Menor 7',
  maj7: 'Maj 7',
  sus2: 'Sus 2',
  sus4: 'Sus 4',
};

/** Semitones above the root. */
const INTERVALS: Record<Quality, number[]> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  '7': [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  maj7: [0, 4, 7, 11],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
};

/** 'C', 'F#m7', 'Bbmaj7'… (root id + quality). Stored in practice sessions. */
export type ChordId = string;

export interface Chord {
  id: ChordId;
  root: Root;
  quality: Quality;
}

/** A way to play a chord: per string, the fret (0 open) or null (not played), and the finger (1–4, 0 none). */
export interface Voicing {
  frets: (number | null)[];
  fingers: number[];
  /** A barre with the first finger at this fret, across strings `from`..`to`. */
  barre: { fret: number; from: number; to: number } | null;
  /** The lowest fretted note (1 for open chords). */
  position: number;
}

const CHORD_RE = /^(C#|Eb|F#|Ab|Bb|[A-G])(m7|maj7|sus2|sus4|m|7)?$/;

export function parseChord(id: string): Chord | null {
  const m = CHORD_RE.exec(id);
  if (!m || !(ROOTS as readonly string[]).includes(m[1])) return null;
  return { id, root: m[1] as Root, quality: (m[2] ?? '') as Quality };
}

export const chordId = (root: Root, quality: Quality): ChordId => `${root}${quality}`;
export const isChordId = (v: unknown): v is ChordId => typeof v === 'string' && parseChord(v) !== null;

const pretty = (root: Root) => root.replace('#', '♯').replace('b', '♭');

/** "F♯m7". */
export function chordName(id: ChordId): string {
  const c = parseChord(id);
  return c ? `${pretty(c.root)}${c.quality}` : id;
}

/** "Fa♯ menor 7". */
export function chordLongName(id: ChordId): string {
  const c = parseChord(id);
  if (!c) return id;
  const q = c.quality === '' ? 'mayor' : QUALITY_LABEL[c.quality].toLowerCase();
  return `${SOLFEGE[ROOTS.indexOf(c.root)]} ${q}`;
}

export function chordPitchClasses(id: ChordId): number[] {
  const c = parseChord(id);
  if (!c) return [];
  const r = ROOTS.indexOf(c.root);
  return INTERVALS[c.quality].map((i) => (r + i) % 12);
}

type Fret = number | null;
const x = null;

/** A chord played in one place: absolute frets and fingers. */
interface OpenShape { kind: 'open'; root: Root; quality: Quality; frets: Fret[]; fingers: number[] }
/**
 * A shape slid up the neck: frets relative to the base fret (the barre), fingers as played with a
 * barre. At base 0 it is the open chord: the barre becomes open strings and each finger moves down one.
 */
interface MovableShape { kind: 'movable'; quality: Quality; rootString: number; frets: Fret[]; fingers: number[] }

const SHAPES: (OpenShape | MovableShape)[] = [
  // Major
  { kind: 'movable', quality: '', rootString: 0, frets: [0, 2, 2, 1, 0, 0], fingers: [1, 3, 4, 2, 1, 1] },
  { kind: 'movable', quality: '', rootString: 1, frets: [x, 0, 2, 2, 2, 0], fingers: [0, 1, 2, 3, 4, 1] },
  { kind: 'movable', quality: '', rootString: 2, frets: [x, x, 0, 2, 3, 2], fingers: [0, 0, 1, 2, 4, 3] },
  { kind: 'open', root: 'C', quality: '', frets: [x, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0] },
  { kind: 'open', root: 'G', quality: '', frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, 0, 0, 0, 3] },
  // Minor
  { kind: 'movable', quality: 'm', rootString: 0, frets: [0, 2, 2, 0, 0, 0], fingers: [1, 3, 4, 1, 1, 1] },
  { kind: 'movable', quality: 'm', rootString: 1, frets: [x, 0, 2, 2, 1, 0], fingers: [0, 1, 3, 4, 2, 1] },
  { kind: 'open', root: 'D', quality: 'm', frets: [x, x, 0, 2, 3, 1], fingers: [0, 0, 0, 2, 3, 1] },
  // Dominant 7
  { kind: 'movable', quality: '7', rootString: 0, frets: [0, 2, 0, 1, 0, 0], fingers: [1, 3, 1, 2, 1, 1] },
  { kind: 'movable', quality: '7', rootString: 1, frets: [x, 0, 2, 0, 2, 0], fingers: [0, 1, 3, 1, 4, 1] },
  { kind: 'open', root: 'D', quality: '7', frets: [x, x, 0, 2, 1, 2], fingers: [0, 0, 0, 2, 1, 3] },
  { kind: 'open', root: 'C', quality: '7', frets: [x, 3, 2, 3, 1, 0], fingers: [0, 3, 2, 4, 1, 0] },
  { kind: 'open', root: 'G', quality: '7', frets: [3, 2, 0, 0, 0, 1], fingers: [3, 2, 0, 0, 0, 1] },
  { kind: 'open', root: 'B', quality: '7', frets: [x, 2, 1, 2, 0, 2], fingers: [0, 2, 1, 3, 0, 4] },
  // Minor 7
  { kind: 'movable', quality: 'm7', rootString: 0, frets: [0, 2, 0, 0, 0, 0], fingers: [1, 3, 1, 1, 1, 1] },
  { kind: 'movable', quality: 'm7', rootString: 1, frets: [x, 0, 2, 0, 1, 0], fingers: [0, 1, 3, 1, 2, 1] },
  { kind: 'open', root: 'D', quality: 'm7', frets: [x, x, 0, 2, 1, 1], fingers: [0, 0, 0, 2, 1, 1] },
  // Major 7
  { kind: 'movable', quality: 'maj7', rootString: 0, frets: [0, x, 1, 1, 0, x], fingers: [1, 0, 3, 4, 2, 0] },
  { kind: 'movable', quality: 'maj7', rootString: 1, frets: [x, 0, 2, 1, 2, 0], fingers: [0, 1, 3, 2, 4, 1] },
  { kind: 'open', root: 'C', quality: 'maj7', frets: [x, 3, 2, 0, 0, 0], fingers: [0, 3, 2, 0, 0, 0] },
  { kind: 'open', root: 'D', quality: 'maj7', frets: [x, x, 0, 2, 2, 2], fingers: [0, 0, 0, 1, 2, 3] },
  { kind: 'open', root: 'F', quality: 'maj7', frets: [x, x, 3, 2, 1, 0], fingers: [0, 0, 3, 2, 1, 0] },
  { kind: 'open', root: 'G', quality: 'maj7', frets: [3, 2, 0, 0, 0, 2], fingers: [3, 2, 0, 0, 0, 1] },
  // Suspended
  { kind: 'movable', quality: 'sus2', rootString: 1, frets: [x, 0, 2, 2, 0, 0], fingers: [0, 1, 3, 4, 1, 1] },
  { kind: 'open', root: 'D', quality: 'sus2', frets: [x, x, 0, 2, 3, 0], fingers: [0, 0, 0, 1, 3, 0] },
  { kind: 'movable', quality: 'sus4', rootString: 0, frets: [0, 2, 2, 2, 0, 0], fingers: [1, 2, 3, 4, 1, 1] },
  { kind: 'movable', quality: 'sus4', rootString: 1, frets: [x, 0, 2, 2, 3, 0], fingers: [0, 1, 2, 3, 4, 1] },
  { kind: 'open', root: 'D', quality: 'sus4', frets: [x, x, 0, 2, 3, 3], fingers: [0, 0, 0, 1, 2, 3] },
];

/** The highest base fret a movable shape is slid to (every root gets each shape once). */
const MAX_BASE = 11;

function finish(frets: Fret[], fingers: number[], barreFret: number | null): Voicing {
  const fretted = frets.filter((f): f is number => f !== null && f > 0);
  let barre: Voicing['barre'] = null;
  if (barreFret !== null) {
    const on = frets.map((f, i) => (f === barreFret && fingers[i] === 1 ? i : -1)).filter((i) => i >= 0);
    if (on.length >= 2) barre = { fret: barreFret, from: on[0], to: on[on.length - 1] };
  }
  return { frets, fingers, barre, position: fretted.length ? Math.min(...fretted) : 1 };
}

/** Every voicing of a chord, the easiest (lowest on the neck, open first) first. */
export function voicings(id: ChordId): Voicing[] {
  const c = parseChord(id);
  if (!c) return [];
  const root = ROOTS.indexOf(c.root);
  const out: Voicing[] = [];
  for (const s of SHAPES) {
    if (s.quality !== c.quality) continue;
    if (s.kind === 'open') {
      if (s.root === c.root) out.push(finish(s.frets, s.fingers, null));
      continue;
    }
    const base = (((root - OPEN_STRINGS[s.rootString] - (s.frets[s.rootString] ?? 0)) % 12) + 12) % 12;
    if (base > MAX_BASE) continue;
    const frets = s.frets.map((f) => (f === null ? null : f + base));
    const fingers = s.frets.map((f, i) => {
      if (f === null) return 0;
      if (base > 0) return s.fingers[i];
      return f === 0 ? 0 : s.fingers[i] - 1;
    });
    out.push(finish(frets, fingers, base === 0 ? null : base));
  }
  const key = (v: Voicing) => (v.frets.some((f) => f === 0) && v.position <= 3 ? 0 : 1) * 100 + v.position;
  return out.sort((a, b) => key(a) - key(b));
}

/** The pitch class each played string sounds. */
export function soundedPitchClasses(v: Voicing): number[] {
  return v.frets.flatMap((f, i) => (f === null ? [] : [(OPEN_STRINGS[i] + f) % 12]));
}

/** MIDI notes of the played strings, low to high (for the sound). */
export function midiNotes(v: Voicing): number[] {
  return v.frets.flatMap((f, i) => (f === null ? [] : [OPEN_STRINGS[i] + f]));
}

/** Every chord of the library, by root then quality. */
export const ALL_CHORDS: ChordId[] = ROOTS.flatMap((r) => QUALITIES.map((q) => chordId(r, q)));

/** Pairs to start with when nothing has been practised yet (open chords). */
export const STARTER_SETS: ChordId[][] = [
  ['Em', 'G'], ['C', 'G'], ['D', 'A'], ['Am', 'C'], ['E', 'A'], ['G', 'D'], ['Am', 'Em'], ['C', 'F'],
];

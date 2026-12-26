import { describe, expect, it } from 'vitest';
import {
  ALL_CHORDS, chordLongName, chordName, chordPitchClasses, midiNotes, parseChord, QUALITIES, ROOTS,
  soundedPitchClasses, STARTER_SETS, voicings,
} from '../../src/modules/guitar/domain/chords';

const ROOT_PC = (id: string) => ROOTS.indexOf(parseChord(id)!.root);

describe('chord names', () => {
  it('parses ids and rejects others', () => {
    expect(parseChord('F#m7')).toEqual({ id: 'F#m7', root: 'F#', quality: 'm7' });
    expect(parseChord('Bbmaj7')).toEqual({ id: 'Bbmaj7', root: 'Bb', quality: 'maj7' });
    expect(parseChord('C')).toEqual({ id: 'C', root: 'C', quality: '' });
    for (const bad of ['', 'H', 'Cb', 'E#', 'Cdim', 'cm', 'Am ']) expect(parseChord(bad)).toBeNull();
  });

  it('shows sharps, flats and the Spanish name', () => {
    expect(chordName('F#m7')).toBe('F♯m7');
    expect(chordName('Ebmaj7')).toBe('E♭maj7');
    expect(chordLongName('Am')).toBe('La menor');
    expect(chordLongName('G')).toBe('Sol mayor');
    expect(chordLongName('Bb7')).toBe('Si♭ séptima');
  });

  it('has 12 roots × 7 qualities', () => {
    expect(ALL_CHORDS).toHaveLength(84);
    expect(chordPitchClasses('Cmaj7')).toEqual([0, 4, 7, 11]);
    expect(chordPitchClasses('Am')).toEqual([9, 0, 4]);
  });
});

describe('voicings', () => {
  it('gives every chord at least one way to play it', () => {
    for (const id of ALL_CHORDS) expect(voicings(id).length, id).toBeGreaterThan(0);
  });

  it('every voicing sounds only chord notes, every chord note, with the root in the bass', () => {
    for (const id of ALL_CHORDS) {
      const pcs = chordPitchClasses(id);
      for (const v of voicings(id)) {
        const sounded = soundedPitchClasses(v);
        const label = `${id} ${v.frets.map((f) => f ?? 'x').join('')}`;
        expect(sounded.length, label).toBeGreaterThanOrEqual(4);
        for (const pc of sounded) expect(pcs, label).toContain(pc);
        // A 7th chord may leave out the fifth; everything else is played.
        const needed = pcs.length === 4 ? pcs.filter((_, i) => i !== 2) : pcs;
        for (const pc of needed) expect(sounded, label).toContain(pc);
        expect(sounded[0], label).toBe(ROOT_PC(id));
      }
    }
  });

  it('every voicing is playable: four fingers, a stretch of four frets, fingers only on fretted strings', () => {
    for (const id of ALL_CHORDS) {
      for (const v of voicings(id)) {
        const label = `${id} ${v.frets.map((f) => f ?? 'x').join('')}`;
        const fretted = v.frets.filter((f): f is number => f !== null && f > 0);
        if (fretted.length) expect(Math.max(...fretted) - Math.min(...fretted), label).toBeLessThanOrEqual(3);
        expect(Math.max(...v.fingers), label).toBeLessThanOrEqual(4);
        v.frets.forEach((f, i) => {
          if (f === null || f === 0) expect(v.fingers[i], label).toBe(0);
          else expect(v.fingers[i], label).toBeGreaterThan(0);
        });
        expect(v.position, label).toBe(fretted.length ? Math.min(...fretted) : 1);
        // A finger other than the barre's sits on one fret only.
        for (const finger of [2, 3, 4]) {
          const frets = new Set(v.frets.filter((_, i) => v.fingers[i] === finger));
          expect(frets.size, `${label} finger ${finger}`).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('puts the open chord first and knows the classics', () => {
    const first = (id: string) => voicings(id)[0].frets.map((f) => f ?? 'x').join('');
    expect(first('C')).toBe('x32010');
    expect(first('G')).toBe('320003');
    expect(first('D')).toBe('xx0232');
    expect(first('A')).toBe('x02220');
    expect(first('E')).toBe('022100');
    expect(first('Am')).toBe('x02210');
    expect(first('Em')).toBe('022000');
    expect(first('Dm')).toBe('xx0231');
    expect(voicings('E')[0].fingers).toEqual([0, 2, 3, 1, 0, 0]);
  });

  it('draws the F barre at the first fret across all six strings', () => {
    const f = voicings('F')[0];
    expect(f.frets).toEqual([1, 3, 3, 2, 1, 1]);
    expect(f.fingers).toEqual([1, 3, 4, 2, 1, 1]);
    expect(f.barre).toEqual({ fret: 1, from: 0, to: 5 });
    expect(voicings('Bm')[0].barre).toEqual({ fret: 2, from: 1, to: 5 });
  });

  it('gives MIDI notes low to high for the sound', () => {
    expect(midiNotes(voicings('Em')[0])).toEqual([40, 47, 52, 55, 59, 64]);
  });

  it('starter sets are real chords', () => {
    for (const set of STARTER_SETS) for (const id of set) expect(parseChord(id), id).not.toBeNull();
    expect(QUALITIES).toContain('');
  });
});

describe('chord box', () => {
  it('starts at the nut when the chord fits, else at its lowest fret', async () => {
    const { windowStart, describeVoicing } = await import('../../src/modules/guitar/domain/diagram');
    expect(windowStart(voicings('C')[0])).toBe(1);
    expect(windowStart(voicings('F')[0])).toBe(1);
    const high = voicings('Bm').find((v) => v.position >= 7)!;
    expect(windowStart(high)).toBe(high.position);
    expect(describeVoicing(voicings('C')[0])).toBe('Mi grave sin tocar; La traste 3, dedo 3; Re traste 2, dedo 2; Sol al aire; Si traste 1, dedo 1; Mi agudo al aire');
  });
});

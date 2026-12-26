import { useSearchParams } from 'react-router-dom';
import { Chips } from '../../../shared/ui';
import { ChordDiagram } from '../components/ChordDiagram';
import { GuitarHeader } from '../components/GuitarHeader';
import { setGuitarSettings, useGuitarSettings } from '../data/settings';
import { chordId, chordLongName, chordName, midiNotes, parseChord, QUALITIES, QUALITY_LABEL, ROOTS, voicings, type Quality } from '../domain/chords';
import { MAX_CHORDS } from '../domain/practice';
import { audioAvailable, strum } from '../services/sound';

const ROOT_CHOICES = ROOTS.map((r) => ({ value: r, label: chordName(r) }));
const QUALITY_CHOICES = QUALITIES.map((q) => ({ value: (q || 'maj') as string, label: QUALITY_LABEL[q] }));

/** Acordes: every chord of the library, each way to play it, and its sound. The chord lives in the URL (?c=Am). */
export function ChordsPage() {
  const [params, setParams] = useSearchParams();
  const chord = parseChord(params.get('c') ?? '') ?? parseChord('C')!;
  const { pick } = useGuitarSettings();
  const go = (root: string, quality: Quality) => setParams({ c: chordId(root as typeof chord.root, quality) }, { replace: true });
  const list = voicings(chord.id);
  const inPick = pick.includes(chord.id);
  const sound = audioAvailable();

  return (
    <div className="screen screen-wide">
      <GuitarHeader />
      <section className="panel gt-library-pick" aria-label="Elegir acorde">
        <Chips label="Nota" value={chord.root} onChange={(r) => go(r, chord.quality)} choices={ROOT_CHOICES} />
        <Chips label="Tipo" value={chord.quality || 'maj'} onChange={(q) => go(chord.root, (q === 'maj' ? '' : q) as Quality)} choices={QUALITY_CHOICES} />
      </section>

      <div className="gt-chord-head">
        <h2>{chordName(chord.id)} <span className="muted">{chordLongName(chord.id)}</span></h2>
        <button type="button" className="btn btn-secondary" disabled={inPick || pick.length >= MAX_CHORDS} onClick={() => setGuitarSettings({ pick: [...pick, chord.id] })}>
          {inPick ? 'Ya está en tu ronda' : pick.length >= MAX_CHORDS ? `Tu ronda ya tiene ${MAX_CHORDS}` : 'Añadir a la ronda'}
        </button>
      </div>

      <ul className="gt-voicings" aria-label={`Formas de tocar ${chordName(chord.id)}`}>
        {list.map((v) => {
          const key = v.frets.map((f) => f ?? 'x').join('-');
          return (
            <li key={key} className="panel">
              <ChordDiagram chord={chord.id} voicing={v} size="lg" />
              <p className="gt-voicing-where">{v.frets.some((f) => f === 0) && v.position <= 3 ? 'Al aire' : v.barre ? `Cejilla en el traste ${v.barre.fret}` : `Desde el traste ${v.position}`}</p>
              {sound && <button type="button" className="btn btn-secondary gt-listen" onClick={() => strum(midiNotes(v))}>Escuchar</button>}
            </li>
          );
        })}
      </ul>
      <p className="muted small-note">Los números son los dedos: 1 índice, 2 corazón, 3 anular, 4 meñique. × no se toca, ○ al aire; en color, la nota que da nombre al acorde.</p>
    </div>
  );
}

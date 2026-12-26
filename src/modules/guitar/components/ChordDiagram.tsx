import { chordName, chordPitchClasses, OPEN_STRINGS, type ChordId, type Voicing } from '../domain/chords';
import { describeVoicing, FRETS, windowStart } from '../domain/diagram';

const LEFT = 24;
const GAP = 16;
const TOP = 26;
const ROW = 24;
/**
 * A chord box (phase 20): strings upright, low E on the left, the nut at the top. Dots carry the
 * finger; the chord's root is drawn in the guitar accent. Colours are CSS variables (both themes).
 */
export function ChordDiagram({ chord, voicing, size = 'md' }: { chord: ChordId; voicing: Voicing; size?: 'sm' | 'md' | 'lg' }) {
  const start = windowStart(voicing);
  const root = chordPitchClasses(chord)[0];
  const sx = (i: number) => LEFT + i * GAP;
  const fy = (f: number) => TOP + (f - start + 0.5) * ROW;
  const width = LEFT + 5 * GAP + 14;
  const height = TOP + FRETS * ROW + 6;
  return (
    <svg className={`chord-svg chord-${size}`} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${chordName(chord)}: ${describeVoicing(voicing)}`}>
      {start === 1
        ? <rect className="cd-nut" x={sx(0) - 1} y={TOP - 4} width={5 * GAP + 2} height={4} rx={1} />
        : <text className="cd-fretno" x={LEFT - 10} y={fy(start) + 4} textAnchor="end">{start}</text>}
      {Array.from({ length: FRETS + 1 }, (_, i) => (
        <line key={`f${i}`} className="cd-fret" x1={sx(0)} x2={sx(5)} y1={TOP + i * ROW} y2={TOP + i * ROW} />
      ))}
      {OPEN_STRINGS.map((_, i) => (
        <line key={`s${i}`} className="cd-string" x1={sx(i)} x2={sx(i)} y1={TOP} y2={TOP + FRETS * ROW} />
      ))}
      {voicing.frets.map((f, i) => {
        if (f === null) {
          const c = sx(i);
          return <path key={`m${i}`} className="cd-muted" d={`M${c - 4} 9l8 8M${c + 4} 9l-8 8`} />;
        }
        if (f === 0) return <circle key={`o${i}`} className={`cd-open${(OPEN_STRINGS[i] % 12) === root ? ' is-root' : ''}`} cx={sx(i)} cy={13} r={4.5} />;
        return null;
      })}
      {voicing.barre && (
        <rect className="cd-barre" x={sx(voicing.barre.from) - 7} y={fy(voicing.barre.fret) - 7} width={sx(voicing.barre.to) - sx(voicing.barre.from) + 14} height={14} rx={7} />
      )}
      {voicing.frets.map((f, i) => {
        if (f === null || f === 0) return null;
        const isRoot = (OPEN_STRINGS[i] + f) % 12 === root;
        const onBarre = voicing.barre !== null && voicing.fingers[i] === 1 && f === voicing.barre.fret && i !== voicing.barre.from;
        return (
          <g key={`d${i}`}>
            {!onBarre && <circle className={`cd-dot${isRoot ? ' is-root' : ''}`} cx={sx(i)} cy={fy(f)} r={7} />}
            {!onBarre && size !== 'sm' && <text className="cd-finger" x={sx(i)} y={fy(f) + 3.5} textAnchor="middle">{voicing.fingers[i]}</text>}
          </g>
        );
      })}
    </svg>
  );
}

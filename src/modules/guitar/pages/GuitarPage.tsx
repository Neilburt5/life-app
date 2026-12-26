import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { todayIso } from '../../../shared/dates';
import { Chips, Loading } from '../../../shared/ui';
import { ChordDiagram } from '../components/ChordDiagram';
import { GuitarHeader } from '../components/GuitarHeader';
import { setGuitarSettings, useGuitarSettings } from '../data/settings';
import { chordId, chordLongName, chordName, QUALITIES, QUALITY_LABEL, ROOTS, STARTER_SETS, voicings, type ChordId, type Quality, type Root } from '../domain/chords';
import { formatRate as fmt, MAX_CHORDS, MIN_CHORDS, practiceStreak, progressBySet } from '../domain/practice';
import { useGuitarSessions } from '../hooks/useGuitar';

const ROOT_CHOICES = ROOTS.map((r) => ({ value: r, label: chordName(r) }));
const QUALITY_CHOICES = QUALITIES.map((q) => ({ value: (q || 'maj') as string, label: QUALITY_LABEL[q] }));
const toQuality = (v: string): Quality => (v === 'maj' ? '' : (v as Quality));

/** Practicar: pick the chords for a round of changes, or repeat a recent set. */
export function GuitarPage() {
  const sessions = useGuitarSessions();
  const settings = useGuitarSettings();
  const navigate = useNavigate();
  if (!sessions) return <><GuitarHeader /><Loading /></>;

  const today = todayIso();
  const sets = progressBySet(sessions);
  const todayRounds = sessions.filter((s) => s.day === today).length;
  const streak = practiceStreak(sessions, today);
  const start = (chords: ChordId[]) => {
    setGuitarSettings({ pick: chords });
    navigate('/guitarra/practicar');
  };

  return (
    <div className="screen screen-wide">
      <GuitarHeader />
      <div className="hub-cols">
        <div className="hub-col">
          <ChordPicker pick={settings.pick} onStart={() => navigate('/guitarra/practicar')} />
        </div>
        <div className="hub-col">
          <section className="panel" aria-label="Hoy">
            <dl className="zh-tiles">
              <div><dt>Rondas hoy</dt><dd>{todayRounds}</dd></div>
              <div><dt>Racha</dt><dd>{streak} {streak === 1 ? 'día' : 'días'}</dd></div>
              <div><dt>Rondas</dt><dd>{sessions.length}</dd></div>
            </dl>
          </section>
          <section className="panel" aria-label={sets.length ? 'Tus cambios' : 'Para empezar'}>
            <div className="panel-head"><h2>{sets.length ? 'Tus cambios' : 'Para empezar'}</h2></div>
            {!sets.length && <p className="muted small-note">Parejas de acordes al aire, las primeras que se suelen practicar.</p>}
            <ul className="nav-list gt-sets">
              {(sets.length ? sets.slice(0, 6).map((s) => ({ chords: s.chords, sub: `Récord ${fmt(s.best)} por minuto · ${s.sessions} ${s.sessions === 1 ? 'ronda' : 'rondas'}` }))
                : STARTER_SETS.slice(0, 6).map((c) => ({ chords: c, sub: c.map(chordLongName).join(' y ') }))).map((s) => (
                <li key={s.chords.join(' ')}>
                  <button type="button" className="nav-row" onClick={() => start(s.chords)}>
                    <span className="tx-text">
                      <span className="tx-title">{s.chords.map(chordName).join(' – ')}</span>
                      <span className="tx-sub">{s.sub}</span>
                    </span>
                    <span className="nav-chevron" aria-hidden="true">›</span>
                  </button>
                </li>
              ))}
            </ul>
            {sets.length > 0 && <Link to="/guitarra/progreso" className="btn btn-secondary">Ver progreso</Link>}
          </section>
        </div>
      </div>
    </div>
  );
}

function ChordPicker({ pick, onStart }: { pick: ChordId[]; onStart: () => void }) {
  const [root, setRoot] = useState<Root>('A');
  const [quality, setQuality] = useState<Quality>('m');
  const id = chordId(root, quality);
  const full = pick.length >= MAX_CHORDS;
  const has = pick.includes(id);
  return (
    <section className="panel gt-picker" aria-label="Ronda de cambios">
      <div className="panel-head"><h2>Ronda de cambios</h2></div>
      <p className="muted small-note">Elige de {MIN_CHORDS} a {MAX_CHORDS} acordes y cambia entre ellos tantas veces como puedas.</p>
      <ul className="gt-pick" aria-label="Acordes elegidos">
        {pick.map((c) => (
          <li key={c}>
            <ChordDiagram chord={c} voicing={voicings(c)[0]} size="sm" />
            <span className="gt-pick-name">{chordName(c)}</span>
            <button type="button" className="gt-remove" aria-label={`Quitar ${chordName(c)}`} onClick={() => setGuitarSettings({ pick: pick.filter((x) => x !== c) })}>×</button>
          </li>
        ))}
        {pick.length === 0 && <li className="muted">Ningún acorde todavía.</li>}
      </ul>
      <div className="gt-choose">
        <Chips label="Nota" value={root} onChange={(v) => setRoot(v)} choices={ROOT_CHOICES} />
        <Chips label="Tipo" value={quality || 'maj'} onChange={(v) => setQuality(toQuality(v))} choices={QUALITY_CHOICES} />
      </div>
      <button type="button" className="btn btn-secondary" disabled={full || has} onClick={() => setGuitarSettings({ pick: [...pick, id] })}>
        {has ? `${chordName(id)} ya está` : full ? `Máximo ${MAX_CHORDS} acordes` : `Añadir ${chordName(id)}`}
      </button>
      <button type="button" className="btn btn-primary" disabled={pick.length < MIN_CHORDS} onClick={onStart}>
        {pick.length < MIN_CHORDS ? `Elige ${MIN_CHORDS - pick.length} ${MIN_CHORDS - pick.length === 1 ? 'acorde' : 'acordes'} más` : 'Empezar ronda'}
      </button>
    </section>
  );
}

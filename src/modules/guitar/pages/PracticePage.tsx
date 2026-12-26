import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Empty, Loading, PageHeader, Segmented } from '../../../shared/ui';
import { ChordDiagram } from '../components/ChordDiagram';
import { guitarRepo } from '../data/repository';
import { setGuitarSettings, useGuitarSettings } from '../data/settings';
import { chordName, midiNotes, voicings } from '../domain/chords';
import { DURATIONS, formatRate, MAX_BPM, MAX_CHANGES, MIN_BPM, MIN_CHORDS, perMinute, previousBest } from '../domain/practice';
import { useGuitarSessions } from '../hooks/useGuitar';
import { audioAvailable, beep, endBell, startMetronome, strum, unlockAudio, type Metronome } from '../services/sound';

type Phase = 'ready' | 'lead' | 'running' | 'count' | 'done';
const LEAD_IN = 3;
/** A round stopped before this is not worth writing down: back to the start. */
const MIN_ROUND = 5;

const durationLabel = (s: number) => (s < 60 ? `${s} s` : `${s / 60} min`);
const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Keeps the screen on during a round (iPadOS 16.4+); silently does nothing elsewhere. */
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    navigator.wakeLock.request('screen').then((l) => {
      if (cancelled) void l.release();
      else lock = l;
    }).catch(() => undefined);
    return () => {
      cancelled = true;
      void lock?.release();
    };
  }, [on]);
}

/** A round of chord changes: settings, lead-in, the timer (with an optional metronome), then the count. */
export function PracticePage() {
  const sessions = useGuitarSessions();
  const settings = useGuitarSettings();
  const { pick, seconds, metronome, bpm, beatsPerChord } = settings;
  const [phase, setPhase] = useState<Phase>('ready');
  const [lead, setLead] = useState(LEAD_IN);
  const [elapsed, setElapsed] = useState(0);
  const [beat, setBeat] = useState(-1);
  const [length, setLength] = useState(seconds);
  const [changes, setChanges] = useState(0);
  const [result, setResult] = useState<{ rate: number; best: number | null } | null>(null);
  const metro = useRef<Metronome | null>(null);
  const timers = useRef<ReturnType<typeof setInterval>[]>([]);
  const startedAt = useRef(0);

  const clearAll = () => {
    metro.current?.stop();
    metro.current = null;
    timers.current.forEach((t) => clearInterval(t));
    timers.current = [];
  };
  useEffect(() => clearAll, []);
  useWakeLock(phase === 'lead' || phase === 'running');

  if (!sessions) return <><PageHeader title="Ronda de cambios" back /><Loading /></>;
  if (pick.length < MIN_CHORDS) {
    return (
      <div className="screen">
        <PageHeader title="Ronda de cambios" back />
        <Empty text="Elige al menos dos acordes para hacer una ronda de cambios." to="/guitarra" cta="Elegir acordes" />
      </div>
    );
  }

  const guided = metronome && phase === 'running' && beat >= 0;
  const current = guided ? Math.floor(beat / beatsPerChord) % pick.length : -1;

  const finish = (secs: number, guidedChanges: number) => {
    clearAll();
    endBell();
    setLength(secs);
    setChanges(guidedChanges);
    setPhase('count');
  };

  const run = () => {
    setPhase('running');
    setBeat(-1);
    startedAt.current = performance.now();
    let beats = 0;
    if (metronome) {
      metro.current = startMetronome(bpm, beatsPerChord, (n) => {
        beats = n + 1;
        setBeat(n);
      });
    }
    const t = setInterval(() => {
      const ms = performance.now() - startedAt.current;
      setElapsed(ms);
      if (ms >= seconds * 1000) finish(seconds, metronome ? Math.max(0, Math.floor((beats - 1) / beatsPerChord)) : 0);
    }, 100);
    timers.current.push(t);
  };

  const start = () => {
    unlockAudio();
    setElapsed(0);
    setLead(LEAD_IN);
    setPhase('lead');
    beep(false);
    let left = LEAD_IN;
    const t = setInterval(() => {
      left -= 1;
      if (left > 0) {
        setLead(left);
        beep(false);
      } else {
        clearInterval(t);
        timers.current = timers.current.filter((x) => x !== t);
        run();
      }
    }, 1000);
    timers.current.push(t);
  };

  const stop = () => {
    const secs = Math.round((performance.now() - startedAt.current) / 1000);
    if (phase !== 'running' || secs < MIN_ROUND) {
      clearAll();
      setPhase('ready');
      return;
    }
    finish(Math.min(secs, seconds), metronome ? Math.max(0, Math.floor((beat) / beatsPerChord)) : 0);
  };

  const save = async () => {
    const best = previousBest(sessions, pick);
    const saved = await guitarRepo.saveRound({ chords: pick, seconds: length, changes, bpm: metronome ? bpm : null });
    if (!saved) return;
    setResult({ rate: perMinute(saved), best });
    setPhase('done');
  };

  return (
    <div className="screen screen-wide gt-practice">
      <PageHeader title="Ronda de cambios" back />

      <ul className={`gt-board gt-board-${pick.length}`} aria-label="Acordes de la ronda">
        {pick.map((c, i) => (
          <li key={c} className={i === current ? 'is-now' : ''} aria-current={i === current ? 'step' : undefined}>
            <span className="gt-board-name">{chordName(c)}</span>
            <ChordDiagram chord={c} voicing={voicings(c)[0]} size="lg" />
            {phase === 'ready' && audioAvailable() && (
              <button type="button" className="btn btn-secondary gt-listen" onClick={() => strum(midiNotes(voicings(c)[0]))}>Escuchar</button>
            )}
          </li>
        ))}
      </ul>

      {phase === 'ready' && (
        <section className="panel gt-setup" aria-label="Cómo es la ronda">
          <Segmented label="Duración" value={String(seconds)} onChange={(v) => setGuitarSettings({ seconds: Number(v) })} choices={DURATIONS.map((d) => ({ value: String(d), label: durationLabel(d) }))} />
          <label className="switch-row">
            <span>Metrónomo</span>
            <input type="checkbox" role="switch" checked={metronome} onChange={(e) => setGuitarSettings({ metronome: e.target.checked })} />
          </label>
          {metronome && (
            <>
              <div className="stepper">
                <button type="button" onClick={() => setGuitarSettings({ bpm: Math.max(MIN_BPM, bpm - 5) })} aria-label="Más lento">−</button>
                <span>{bpm} pulsos por minuto</span>
                <button type="button" onClick={() => setGuitarSettings({ bpm: Math.min(MAX_BPM, bpm + 5) })} aria-label="Más rápido">+</button>
              </div>
              <Segmented label="Cambiar cada" value={String(beatsPerChord)} onChange={(v) => setGuitarSettings({ beatsPerChord: Number(v) as 1 | 2 | 4 })}
                choices={[{ value: '4', label: '4 pulsos' }, { value: '2', label: '2 pulsos' }, { value: '1', label: 'Cada pulso' }]} />
              <p className="muted small-note">El acorde que toca se ilumina y el primer pulso de cada acorde suena más alto.</p>
            </>
          )}
          {!metronome && <p className="muted small-note">Cambia tan rápido como puedas sin que suenen mal; al acabar apuntas cuántos cambios hiciste.</p>}
          <button type="button" className="btn btn-primary gt-go" onClick={start}>Empezar ronda de {durationLabel(seconds)}</button>
        </section>
      )}

      {(phase === 'lead' || phase === 'running') && (
        <section className="panel gt-timer" aria-live="polite">
          <p className="gt-clock">{phase === 'lead' ? lead : clock(seconds * 1000 - elapsed)}</p>
          <p className="muted">{phase === 'lead' ? 'Prepárate…' : metronome ? `${bpm} pulsos por minuto` : '¡Cambia!'}</p>
          <button type="button" className="btn btn-secondary gt-go" onClick={stop}>{phase === 'lead' ? 'Cancelar' : 'Parar'}</button>
        </section>
      )}

      {phase === 'count' && (
        <section className="panel gt-count" aria-label="Apuntar cambios">
          <h2>¿Cuántos cambios has hecho?</h2>
          <p className="muted small-note">En {durationLabel(length)}. Cuenta solo los que han sonado limpios.</p>
          <div className="stepper gt-stepper">
            <button type="button" onClick={() => setChanges((n) => Math.max(0, n - 1))} aria-label="Uno menos">−</button>
            <input
              type="number" inputMode="numeric" min={0} max={MAX_CHANGES} value={changes} aria-label="Cambios"
              onChange={(e) => setChanges(Math.min(MAX_CHANGES, Math.max(0, Math.floor(Number(e.target.value) || 0))))}
            />
            <button type="button" onClick={() => setChanges((n) => Math.min(MAX_CHANGES, n + 1))} aria-label="Uno más">+</button>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => void save()}>Guardar ronda</button>
          <button type="button" className="btn btn-secondary" onClick={() => setPhase('ready')}>Descartar</button>
        </section>
      )}

      {phase === 'done' && result && (
        <section className="panel gt-result" aria-live="polite">
          <p className="gt-rate"><strong>{formatRate(result.rate)}</strong> cambios por minuto</p>
          <p className="muted">
            {result.best === null ? 'Primera ronda con estos acordes.'
              : result.rate > result.best ? `¡Nuevo récord! Antes: ${formatRate(result.best)}.`
              : `Tu récord: ${formatRate(result.best)}.`}
          </p>
          <button type="button" className="btn btn-primary" onClick={() => setPhase('ready')}>Otra ronda</button>
          <Link to="/guitarra/progreso" className="btn btn-secondary">Ver progreso</Link>
        </section>
      )}
    </div>
  );
}

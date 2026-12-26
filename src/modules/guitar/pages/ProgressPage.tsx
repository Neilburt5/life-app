import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { undoable } from '../../../data/undo';
import { CHART_GUITAR } from '../../../shared/charts/colors';
import { LineChart } from '../../../shared/charts/LineChart';
import { addDays, formatDayShort, parseIsoDay, todayIso, toIsoDay, type IsoDay } from '../../../shared/dates';
import { Chips, Empty, Loading } from '../../../shared/ui';
import { GuitarHeader } from '../components/GuitarHeader';
import { guitarRepo } from '../data/repository';
import { setGuitarSettings } from '../data/settings';
import { chordName } from '../domain/chords';
import { formatRate, guitarWeek, perMinute, practiceStreak, progressBySet, setKey, type GuitarSession } from '../domain/practice';
import { useGuitarSessions } from '../hooks/useGuitar';

const x = (day: IsoDay) => parseIsoDay(day).getTime();
const formatX = (v: number) => formatDayShort(toIsoDay(new Date(v)));
const durationLabel = (s: number) => (s % 60 === 0 ? `${s / 60} min` : `${s} s`);

/** Progreso: totals, then each set of chords with its best, a chart of changes per minute and its rounds. */
export function ProgressPage() {
  const sessions = useGuitarSessions();
  const [chosen, setChosen] = useState<string | null>(null);
  const navigate = useNavigate();
  if (!sessions) return <><GuitarHeader /><Loading /></>;
  if (sessions.length === 0) {
    return <div className="screen"><GuitarHeader /><Empty text="Haz tu primera ronda de cambios y aquí verás cómo vas mejorando." to="/guitarra" cta="Practicar" /></div>;
  }

  const today = todayIso();
  const sets = progressBySet(sessions);
  const key = sets.some((s) => s.key === chosen) ? chosen! : sets[0].key;
  const set = sets.find((s) => s.key === key)!;
  const rounds = sessions.filter((s) => setKey(s.chords) === key);
  const week = guitarWeek(sessions, addDays(today, -6), today);
  const streak = practiceStreak(sessions, today);
  const dailyBest = new Map<IsoDay, number>();
  for (const r of rounds) dailyBest.set(r.day, Math.max(dailyBest.get(r.day) ?? 0, perMinute(r)));

  return (
    <div className="screen screen-wide">
      <GuitarHeader />
      <div className="hub-cols">
        <div className="hub-col">
          <section className="panel" aria-label="Resumen">
            <dl className="zh-tiles">
              <div><dt>Racha</dt><dd>{streak} {streak === 1 ? 'día' : 'días'}</dd></div>
              <div><dt>Últimos 7 días</dt><dd>{week.minutes} min</dd></div>
              <div><dt>Rondas</dt><dd>{sessions.length}</dd></div>
            </dl>
          </section>
          {sets.length > 1 && (
            <section className="panel" aria-label="Acordes">
              <Chips label="Acordes" value={key} onChange={setChosen} choices={sets.map((s) => ({ value: s.key, label: s.chords.map(chordName).join(' – ') }))} />
            </section>
          )}
          <section className="panel" aria-label="Cambios por minuto">
            <div className="panel-head"><h2>{set.chords.map(chordName).join(' – ')}</h2><span className="muted">Récord {formatRate(set.best)}</span></div>
            {dailyBest.size < 2
              ? <p className="muted small-note">Con rondas de dos días distintos verás aquí la gráfica.</p>
              : <LineChart ariaLabel={`Mejores cambios por minuto de cada día con ${set.chords.map(chordName).join(' y ')}`} tableTitle="Ver datos"
                  formatY={formatRate} formatX={formatX}
                  series={[{ id: 'best', label: 'Cambios por minuto', color: CHART_GUITAR, mark: dailyBest.size > 40 ? 'line' : 'dots',
                    points: [...dailyBest].sort(([a], [b]) => a.localeCompare(b)).map(([day, v]) => ({ x: x(day), y: v })) }]} />}
            <button type="button" className="btn btn-primary" onClick={() => { setGuitarSettings({ pick: set.chords }); navigate('/guitarra/practicar'); }}>Practicar estos acordes</button>
          </section>
        </div>
        <div className="hub-col">
          <section className="panel" aria-label="Rondas">
            <div className="panel-head"><h2>Rondas</h2><span className="muted">{rounds.length}</span></div>
            <ul className="gt-rounds">
              {[...rounds].reverse().slice(0, 30).map((r) => <RoundRow key={r.id} round={r} best={set.best} />)}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

/** A round; deleting takes two taps and can be undone. */
function RoundRow({ round, best }: { round: GuitarSession; best: number }) {
  const [armed, setArmed] = useState(false);
  const rate = perMinute(round);
  return (
    <li>
      <span className="tx-text">
        <span className="tx-title">{formatRate(rate)} por minuto{rate === best && <span className="badge gt-best">Récord</span>}</span>
        <span className="tx-sub">{formatDayShort(round.day)} · {round.changes} cambios en {durationLabel(round.seconds)}{round.bpm ? ` · ${round.bpm} bpm` : ''}</span>
      </span>
      <button type="button" className={`gt-delete${armed ? ' armed' : ''}`} onBlur={() => setArmed(false)}
        onClick={() => (armed ? void undoable('Ronda borrada', () => guitarRepo.remove(round.id)) : setArmed(true))}>
        {armed ? '¿Borrar?' : 'Borrar'}
      </button>
    </li>
  );
}

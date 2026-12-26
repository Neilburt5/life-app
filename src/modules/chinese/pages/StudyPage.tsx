import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { canSpeak, primeSpeech, speakChinese, stopSpeech } from '../../../services/speech';
import { todayIso } from '../../../shared/dates';
import { useNow } from '../../../shared/useNow';
import { Loading, PageHeader } from '../../../shared/ui';
import { CharWriter, type WriteResult } from '../components/CharWriter';
import { ToneHanzi, TonePinyin } from '../components/Tones';
import { chineseRepo } from '../data/repository';
import { useStudySettings } from '../data/settings';
import { GRADE_LABELS } from '../domain/labels';
import { buildQueue, nextCard, queueCounts, type StudyQueue } from '../domain/queue';
import { formatInterval, GRADES, previewGrades } from '../domain/scheduler';
import { todayStats } from '../domain/stats';
import { hanSequence } from '../domain/strokes';
import type { Card, Grade, Note } from '../domain/types';
import { describeMistakes, suggestedGrade } from '../domain/writing';
import { useCards, useDayLogs, useDecks, useNotes } from '../hooks/useChinese';
import { slideTransition } from '../../../shared/motion';

type Undo = { before: Card; logId: string };
/** A card as it was when picked; a new answer changes `reps`, so a stale copy never matches. */
type Pick = { id: string; reps: number };

const same = (c: Card | undefined, p: Pick | null) => !!c && !!p && c.id === p.id && c.reps === p.reps;

/** The queue without one card (the one just answered, until the live data catches up). */
function without(queue: StudyQueue, skip: Pick | null): StudyQueue {
  if (!skip) return queue;
  const keep = (c: Card) => !same(c, skip);
  return { learning: queue.learning.filter(keep), later: queue.later.filter(keep), review: queue.review.filter(keep), fresh: queue.fresh.filter(keep) };
}

/** The review session: today's queue, one card at a time. `?mazo=` limits it to one deck. */
export function StudyPage() {
  const [params] = useSearchParams();
  const onlyDeck = params.get('mazo') ?? undefined;
  const now = useNow(15_000);
  const today = todayIso(now);
  const decks = useDecks();
  const cards = useCards();
  const notes = useNotes();
  const logs = useDayLogs(today);
  const settings = useStudySettings();
  const [current, setCurrent] = useState<Pick | null>(null);
  const [answered, setAnswered] = useState<Pick | null>(null);
  /** After undo: wait until the live data shows the restored card. */
  const [holding, setHolding] = useState(false);
  const [revealed, setRevealed] = useState(false);
  /** Writing cards: the grade the mistakes suggest, and the mistakes made. */
  const [suggest, setSuggest] = useState<{ grade: Grade; text: string } | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const [busy, setBusy] = useState(false);
  const noteById = useMemo(() => new Map((notes ?? []).map((n) => [n.id, n])), [notes]);

  const queue = useMemo(() => (decks && cards && logs ? without(buildQueue(cards, decks, logs, now, onlyDeck), answered) : null), [decks, cards, logs, now, onlyDeck, answered]);
  const found = current ? cards?.find((c) => c.id === current.id) : undefined;
  const card = same(found, current) ? found : undefined;
  // Pick the next card once and keep it while it is on screen, so a clock tick never swaps it.
  if (holding && (card || (cards && !found))) setHolding(false);
  if (queue && !card && !holding) {
    const next = nextCard(queue, now);
    const pick = next ? { id: next.id, reps: next.reps } : null;
    if (pick?.id !== current?.id || pick?.reps !== current?.reps) setCurrent(pick);
  }
  const note = card ? noteById.get(card.noteId) : undefined;

  const autoplay = settings?.autoplay ?? false;
  const hanziVisible = !!card && (card.direction === 'recognition' || revealed);
  useEffect(() => {
    if (autoplay && hanziVisible && note) speakChinese(note.hanzi);
  }, [autoplay, hanziVisible, note]);
  useEffect(() => stopSpeech, []);

  if (!queue || !settings || !notes || !logs || holding) return <Loading />;
  const deckName = onlyDeck ? decks?.find((d) => d.id === onlyDeck)?.name : undefined;

  const answer = async (grade: Grade) => {
    if (!card || busy) return;
    primeSpeech();
    setBusy(true);
    try {
      const result = await chineseRepo.answer(card.id, grade);
      setUndo(result);
      setAnswered({ id: card.id, reps: card.reps });
      setRevealed(false);
      setSuggest(null);
      setCurrent(null);
    } finally {
      setBusy(false);
    }
  };

  const undoLast = async () => {
    if (!undo || busy) return;
    setBusy(true);
    try {
      await chineseRepo.undoAnswer(undo.before, undo.logId);
      setAnswered(null);
      setHolding(true);
      setCurrent({ id: undo.before.id, reps: undo.before.reps });
      setRevealed(false);
      setSuggest(null);
      setUndo(null);
    } finally {
      setBusy(false);
    }
  };

  const reveal = () => {
    primeSpeech();
    setRevealed(true);
  };

  const header = (
    <PageHeader
      title={deckName ?? 'Estudiar'}
      back
      action={undo ? <button type="button" className="btn-small" onClick={undoLast} disabled={busy}>Deshacer</button> : undefined}
    />
  );

  if (!card || !note) {
    return (
      <div className="screen">
        {header}
        <Finished queue={queue} now={now} logs={logs} today={today} />
      </div>
    );
  }

  const preview = revealed ? previewGrades(card, now) : null;
  const writing = card.direction === 'writing';
  return (
    <div className="screen study">
      {header}
      <Counts queue={queue} current={card} />
      {writing ? (
        <div className="study-card study-write">
          <Front card={card} note={note} hidePinyin={settings.hidePinyin} revealed={revealed} />
          {revealed ? <Back card={card} note={note} /> : (
            <WritingTask key={`${card.id}-${card.reps}`} hanzi={note.hanzi} onDone={(mistakes, strokes) => {
              setSuggest({ grade: suggestedGrade(mistakes, strokes), text: describeMistakes(mistakes) });
              reveal();
            }} />
          )}
          {revealed && suggest && <span className="study-write-result">{suggest.text} · te propongo «{GRADE_LABELS[suggest.grade]}»</span>}
        </div>
      ) : (
        <button type="button" className="study-card" onClick={revealed ? undefined : reveal} aria-label={revealed ? undefined : 'Mostrar respuesta'}>
          <Front card={card} note={note} hidePinyin={settings.hidePinyin} revealed={revealed} />
          {revealed && <Back card={card} note={note} />}
        </button>
      )}
      {hanziVisible && canSpeak() && (
        <button type="button" className="speak-btn" onClick={() => speakChinese(note.hanzi)} aria-label="Escuchar">🔊 Escuchar</button>
      )}
      <div className="study-actions">
        {preview ? (
          GRADES.map((g) => (
            <button key={g} type="button" className={`grade-btn grade-${g}${suggest?.grade === g ? ' suggested' : ''}`} disabled={busy} onClick={() => slideTransition('forward', () => answer(g))}>
              <span className="grade-when">{formatInterval(now, new Date(preview[g].due))}</span>
              <span className="grade-label">{GRADE_LABELS[g]}</span>
            </button>
          ))
        ) : writing ? (
          <button type="button" className="btn btn-secondary reveal-btn" onClick={() => { setSuggest({ grade: 1, text: 'No te acordabas' }); reveal(); }}>No me acuerdo</button>
        ) : (
          <button type="button" className="btn btn-primary reveal-btn" onClick={reveal}>Mostrar respuesta</button>
        )}
      </div>
    </div>
  );
}

function Front({ card, note, hidePinyin, revealed }: { card: Card; note: Note; hidePinyin: boolean; revealed: boolean }) {
  if (card.direction === 'writing') {
    return (
      <span className="study-front">
        <span className="study-prompt">Escríbelo</span>
        <span className="study-meaning">{note.meaning}</span>
        {!revealed && note.pinyin && <TonePinyin pinyin={note.pinyin} className="study-pinyin" />}
      </span>
    );
  }
  if (card.direction === 'production') {
    return (
      <span className="study-front">
        <span className="study-prompt">¿Cómo se dice?</span>
        <span className="study-meaning">{note.meaning}</span>
      </span>
    );
  }
  const showPinyin = !hidePinyin || revealed;
  return (
    <span className="study-front">
      {showPinyin ? <ToneHanzi hanzi={note.hanzi} pinyin={note.pinyin} className="study-hanzi" /> : <span className="hanzi study-hanzi" lang="zh-CN">{note.hanzi}</span>}
      {showPinyin && note.pinyin && <TonePinyin pinyin={note.pinyin} className="study-pinyin" />}
    </span>
  );
}

function Back({ card, note }: { card: Card; note: Note }) {
  return (
    <span className="study-back">
      {card.direction !== 'recognition' ? (
        <>
          <ToneHanzi hanzi={note.hanzi} pinyin={note.pinyin} className="study-hanzi" />
          {note.pinyin && <TonePinyin pinyin={note.pinyin} className="study-pinyin" />}
        </>
      ) : (
        <span className="study-meaning">{note.meaning}</span>
      )}
      {note.example && <span className="study-example" lang="zh-CN">{note.example}</span>}
    </span>
  );
}

/** "Escribir el hanzi": each character from memory (a hint after 3 misses), then the total mistakes. */
function WritingTask({ hanzi, onDone }: { hanzi: string; onDone: (mistakes: number, strokes: number) => void }) {
  const chars = hanSequence(hanzi);
  const [index, setIndex] = useState(0);
  const total = useRef({ mistakes: 0, strokes: 0 });
  const size = Math.min(280, Math.max(200, window.innerWidth - 64));
  if (chars.length === 0) return null;
  const done = (r: WriteResult) => {
    total.current = { mistakes: total.current.mistakes + r.mistakes, strokes: total.current.strokes + r.strokes };
    const last = index >= chars.length - 1;
    window.setTimeout(() => (last ? onDone(total.current.mistakes, total.current.strokes) : setIndex(index + 1)), 600);
  };
  return (
    <div className="study-write-task">
      {chars.length > 1 && <span className="muted small">Carácter {index + 1} de {chars.length}</span>}
      <CharWriter key={index} char={chars[index]} mode="free" size={size} onDone={done} />
    </div>
  );
}

function Counts({ queue, current }: { queue: StudyQueue; current: Card }) {
  const c = queueCounts(queue);
  const kind = current.state === 'new' ? 'fresh' : current.state === 'review' ? 'review' : 'learning';
  return (
    <p className="zh-counts study-counts" aria-label="Pendientes">
      <span className={kind === 'fresh' ? 'is-current' : ''}>Nuevas <b>{c.fresh}</b></span>
      <span className={kind === 'learning' ? 'is-current' : ''}>Aprendiendo <b>{c.learning}</b></span>
      <span className={kind === 'review' ? 'is-current' : ''}>Repaso <b>{c.review}</b></span>
    </p>
  );
}

function Finished({ queue, now, logs, today }: { queue: StudyQueue; now: Date; logs: Parameters<typeof todayStats>[0]; today: string }) {
  const stats = todayStats(logs, today);
  const later = queue.later[0];
  return (
    <section className="panel study-done">
      <h2>{later ? 'Por ahora, nada más' : 'Hecho por hoy'}</h2>
      {stats.reviews > 0 && (
        <p>{stats.reviews} {stats.reviews === 1 ? 'respuesta' : 'respuestas'} hoy · {stats.correctPct} % sin fallar</p>
      )}
      {later ? (
        <p className="muted">
          {queue.later.length === 1 ? 'Queda 1 tarjeta' : `Quedan ${queue.later.length} tarjetas`} en aprendizaje. Vuelve en {formatInterval(now, new Date(later.due))}; esta pantalla se actualiza sola.
        </p>
      ) : (
        <p className="muted">No quedan tarjetas para hoy. Añade palabras nuevas cuando quieras.</p>
      )}
      <Link to="/chino" className="btn btn-secondary">Volver</Link>
    </section>
  );
}

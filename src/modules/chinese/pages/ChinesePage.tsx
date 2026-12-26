import { Link } from 'react-router-dom';
import { Empty, Loading } from '../../../shared/ui';
import { todayIso } from '../../../shared/dates';
import { ChineseHeader } from '../components/ChineseHeader';
import { buildQueue, queueCounts } from '../domain/queue';
import { setStudySetting, useStudySettings } from '../data/settings';
import { useCards, useDayLogs, useDecks } from '../hooks/useChinese';
import { MoreList } from '../../../shared/SectionHeader';
import { chineseSections } from '../components/chineseSections';

/** Estudiar: what is due today, per deck. */
export function ChinesePage() {
  const now = new Date();
  const decks = useDecks();
  const cards = useCards();
  const logs = useDayLogs(todayIso(now));
  if (!decks || !cards || !logs) return <><ChineseHeader /><Loading /></>;

  if (decks.length === 0) {
    return (
      <div className="screen">
        <ChineseHeader />
        <Empty text="Crea un mazo y añade palabras para empezar a repasar." to="/chino/mazo/nuevo" cta="Crear mazo" />
        <Link to="/chino/importar" className="btn btn-secondary">Importar de Anki</Link>
      </div>
    );
  }

  const total = queueCounts(buildQueue(cards, decks, logs, now));
  return (
    <div className="screen screen-wide">
      <ChineseHeader />
      <div className="hub-cols">
        <div className="hub-col">
          <section className="panel" aria-label="Hoy">
            <p className="zh-due-total"><strong>{total.total}</strong> {total.total === 1 ? 'tarjeta' : 'tarjetas'} para hoy</p>
            <DueCounts counts={total} />
            {total.total > 0 && <Link to="/chino/estudiar" className="btn btn-primary study-start">Estudiar</Link>}
          </section>
        </div>
        <div className="hub-col">
          <ul className="nav-list">
            {decks.map((d) => {
              const c = queueCounts(buildQueue(cards, decks, logs, now, d.id));
              return (
                <li key={d.id}>
                  <Link to={`/chino/mazo/${d.id}`} className="nav-row">
                    <span className="tx-text">
                      <span className="tx-title">{d.name}</span>
                      <DueCounts counts={c} small />
                    </span>
                    <span className="nav-chevron" aria-hidden="true">›</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <StudyOptions />
          <MoreList sections={chineseSections} />
        </div>
      </div>
    </div>
  );
}

function StudyOptions() {
  const settings = useStudySettings();
  if (!settings) return null;
  return (
    <section className="panel" aria-label="Opciones de estudio">
      <label className="switch-row">
        <span>Ocultar pinyin al ver los caracteres</span>
        <input type="checkbox" role="switch" checked={settings.hidePinyin} onChange={(e) => setStudySetting('hidePinyin', e.target.checked)} />
      </label>
      <label className="switch-row">
        <span>Leer en voz alta al aparecer los caracteres</span>
        <input type="checkbox" role="switch" checked={settings.autoplay} onChange={(e) => setStudySetting('autoplay', e.target.checked)} />
      </label>
    </section>
  );
}

function DueCounts({ counts, small }: { counts: { fresh: number; learning: number; review: number }; small?: boolean }) {
  return (
    <span className={`zh-counts ${small ? 'tx-sub' : ''}`}>
      <span>Nuevas <b>{counts.fresh}</b></span>
      <span>Aprendiendo <b>{counts.learning}</b></span>
      <span>Repaso <b>{counts.review}</b></span>
    </span>
  );
}

import { Link } from 'react-router-dom';
import { buildQueue, queueCounts } from '../domain/queue';
import { todayStats } from '../domain/stats';
import { useCards, useDayLogs, useDecks } from '../hooks/useChinese';
import { joinParts } from '../../../shared/text';

/** Hoy → Chino: cards due today with Estudiar, or what was done. Hidden without decks. */
export function TodayChineseCard({ today }: { today: string }) {
  const decks = useDecks();
  const cards = useCards();
  const logs = useDayLogs(today);
  if (!decks || !cards || !logs || decks.length === 0 || cards.length === 0) return null;

  const counts = queueCounts(buildQueue(cards, decks, logs, new Date()));
  const done = todayStats(logs, today).reviews;
  return (
    <section className="panel today-card" aria-label="Chino">
      <div className="panel-head">
        <h2>Chino</h2>
        <Link to="/chino" className="nav-chevron" aria-label="Ir a Chino">›</Link>
      </div>
      <div className="routine-row">
        <span className="routine-main">
          {counts.total > 0 ? (
            <>
              <span className="tx-title">{counts.total} {counts.total === 1 ? 'tarjeta' : 'tarjetas'} por repasar</span>
              <span className="tx-sub">{joinParts(`Nuevas ${counts.fresh}`, `Aprendiendo ${counts.learning}`, `Repaso ${counts.review}`)}</span>
            </>
          ) : (
            <>
              <span className="tx-title">{done > 0 ? 'Repaso de hoy hecho' : 'Nada que repasar hoy'}</span>
              {done > 0 && <span className="tx-sub">{done} {done === 1 ? 'respuesta' : 'respuestas'}</span>}
            </>
          )}
        </span>
        {counts.total > 0 && <Link to="/chino/estudiar" className="btn-small">Estudiar</Link>}
      </div>
    </section>
  );
}

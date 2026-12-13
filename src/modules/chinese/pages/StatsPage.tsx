import { useState } from 'react';
import { CHART_CHINESE } from '../../../shared/charts/colors';
import { ColumnChart } from '../../../shared/charts/ColumnChart';
import { addDays, formatDayShort, todayIso, WEEKDAY_SHORT, weekdayOf } from '../../../shared/dates';
import { Chips, Empty, Loading } from '../../../shared/ui';
import { ChineseHeader } from '../components/ChineseHeader';
import { activeCards, forecast, reviewsByDay, stateCounts, streak, todayStats } from '../domain/stats';
import { useAllLogs, useCards, useDecks } from '../hooks/useChinese';

const ALL = 'all';

/** Estadísticas: today, streak, cards by state, the next 7 days and the last 30. */
export function StatsPage() {
  const decks = useDecks();
  const cards = useCards();
  const logs = useAllLogs();
  const [deckId, setDeckId] = useState<string>(ALL);
  if (!decks || !cards || !logs) return <><ChineseHeader /><Loading /></>;
  if (decks.length === 0) {
    return <div className="screen"><ChineseHeader /><Empty text="Aquí verás tu progreso cuando tengas un mazo." to="/chino/mazo/nuevo" cta="Crear mazo" /></div>;
  }

  const today = todayIso();
  const scope = deckId === ALL ? decks : decks.filter((d) => d.id === deckId);
  const myCards = activeCards(cards, scope);
  const myLogs = deckId === ALL ? logs : logs.filter((l) => l.deckId === deckId);
  const day = todayStats(myLogs, today);
  const days = streak(myLogs, today);
  const states = stateCounts(myCards);
  const next = forecast(myCards, today, 7);
  const last30 = reviewsByDay(myLogs, addDays(today, -29), today);

  return (
    <div className="screen">
      <ChineseHeader />
      {decks.length > 1 && (
        <div className="chips-scroll">
          <Chips label="Mazo" value={deckId} onChange={setDeckId} choices={[{ value: ALL, label: 'Todos' }, ...decks.map((d) => ({ value: d.id, label: d.name }))]} />
        </div>
      )}

      <section className="panel" aria-label="Hoy">
        <div className="panel-head"><h2>Hoy</h2></div>
        <dl className="zh-tiles">
          <div><dt>Respuestas</dt><dd>{day.reviews}</dd></div>
          <div><dt>Sin fallar</dt><dd>{day.correctPct === null ? '–' : `${day.correctPct} %`}</dd></div>
          <div><dt>Racha</dt><dd>{days} {days === 1 ? 'día' : 'días'}</dd></div>
        </dl>
      </section>

      <section className="panel" aria-label="Tarjetas">
        <div className="panel-head"><h2>Tarjetas</h2><span className="muted">{myCards.length}</span></div>
        <dl className="zh-tiles">
          <div><dt>Nuevas</dt><dd>{states.fresh}</dd></div>
          <div><dt>Aprendiendo</dt><dd>{states.learning}</dd></div>
          <div><dt>Maduras</dt><dd>{states.mature}</dd></div>
        </dl>
        <p className="muted small-note">Madura: la recuerdas con un intervalo de 21 días o más.</p>
      </section>

      <section className="panel" aria-label="Próximos 7 días">
        <div className="panel-head"><h2>Próximos 7 días</h2></div>
        <ColumnChart
          columns={next.map((d, i) => ({ label: i === 0 ? `Hoy, ${formatDayShort(d.day)}` : formatDayShort(d.day), short: i === 0 ? 'Hoy' : WEEKDAY_SHORT[weekdayOf(d.day) - 1], value: d.count }))}
          color={CHART_CHINESE} valueLabel="Tarjetas" ariaLabel="Tarjetas que tocan cada uno de los próximos 7 días" tableTitle="Ver datos"
        />
        <p className="muted small-note">Repasos y tarjetas en aprendizaje; hoy incluye las atrasadas. Sin contar las nuevas.</p>
      </section>

      <section className="panel" aria-label="Últimos 30 días">
        <div className="panel-head"><h2>Últimos 30 días</h2><span className="muted">{last30.reduce((n, d) => n + d.count, 0)} respuestas</span></div>
        <ColumnChart
          columns={last30.map((d, i) => ({ label: formatDayShort(d.day), short: i === 0 || i === last30.length - 1 ? formatDayShort(d.day) : '', value: d.count }))}
          color={CHART_CHINESE} valueLabel="Respuestas" ariaLabel="Respuestas de cada uno de los últimos 30 días" tableTitle="Ver datos"
        />
      </section>
    </div>
  );
}

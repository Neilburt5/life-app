import { Link } from 'react-router-dom';
import { weekdayOf, type IsoDay } from '../../../shared/dates';

/** Hoy: on Sundays a card that opens Tu semana; other days a quiet link at the end. */
export function TodayWeekCard({ today }: { today: IsoDay }) {
  if (weekdayOf(today) === 7) {
    return (
      <Link to="/semana" data-expand className="panel today-card" aria-label="Tu semana">
        <div className="panel-head">
          <h2>Tu semana está lista</h2>
          <span className="nav-chevron" aria-hidden="true">›</span>
        </div>
        <p className="muted">Mira cómo te ha ido frente a la semana pasada.</p>
      </Link>
    );
  }
  return <Link to="/semana" className="link-quiet">Tu semana ›</Link>;
}

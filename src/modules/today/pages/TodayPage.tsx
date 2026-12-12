import { Link } from 'react-router-dom';
import { useLastBackup, useRecordCount } from '../../../data/hooks';
import { backupNudge } from '../../../shared/backupNudge';
import { formatDayLong, todayIso } from '../../../shared/dates';

export function TodayPage() {
  const today = todayIso();
  const lastBackup = useLastBackup();
  const records = useRecordCount();
  const nudge = lastBackup === undefined || records === undefined ? null : backupNudge(lastBackup, records, today);

  return (
    <div className="screen">
      <header className="home-header">
        <div>
          <h1>Hoy</h1>
          <p className="muted today-date">{formatDayLong(today)}</p>
        </div>
      </header>

      {nudge && (
        <Link to="/ajustes" className="nudge">
          Tus datos solo están en este móvil.{' '}
          {nudge === 'never' ? 'Aún no has guardado ninguna copia.' : 'Hace más de un mes de tu última copia.'} Guarda una ahora.
        </Link>
      )}

      <div className="empty">
        <p>Tu día, de un vistazo. Aquí verás los hábitos que te tocan hoy, tu entreno, las tarjetas de chino por repasar y tu gasto del mes.</p>
        <p>Cada bloque aparecerá cuando su módulo esté listo.</p>
        <Link className="btn btn-secondary" to="/ajustes">Ver copia de seguridad y Excel</Link>
      </div>
    </div>
  );
}

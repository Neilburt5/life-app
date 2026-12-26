import { Link } from 'react-router-dom';
import { useLastBackup, useRecordCount } from '../../../data/hooks';
import { backupNudge } from '../../../shared/backupNudge';
import { formatDayLong, todayIso, weekdayOf } from '../../../shared/dates';
import { TodayChineseCard } from '../../chinese/components/TodayChineseCard';
import { TodayFinanceCard } from '../../finance/components/TodayFinanceCard';
import { TodayHabitsCard } from '../../habits/components/TodayHabitsCard';
import { TodayTrainingCard } from '../../training/components/TodayTrainingCard';
import { TodayNutritionCard } from '../../nutrition/components/TodayNutritionCard';
import { TodayTradingCard } from '../../trading/components/TodayTradingCard';
import { TodayWeekCard } from '../../week/components/TodayWeekCard';
import { deviceWord } from '../../../shared/layout';
import { Icon } from '../../../shared/icons';

export function TodayPage() {
  const today = todayIso();
  const lastBackup = useLastBackup();
  const records = useRecordCount();
  const nudge = lastBackup === undefined || records === undefined ? null : backupNudge(lastBackup, records, today);

  return (
    <div className="screen screen-wide">
      <header className="home-header">
        <div>
          <h1>Hoy</h1>
          <p className="muted today-date">{formatDayLong(today)}</p>
        </div>
      </header>

      {/* Quick capture first (T91): the two things most often written down during the day. */}
      <div className="quick-row">
        <Link to="/finanzas/nuevo" className="quick-add"><Icon name="finance" className="quick-icon" />Apuntar gasto</Link>
        <Link to="/entreno/comida/nueva" className="quick-add"><Icon name="training" className="quick-icon" />Apuntar comida</Link>
      </div>

      {weekdayOf(today) === 7 && <TodayWeekCard today={today} />}

      {nudge && (
        <Link to="/ajustes" className="nudge">
          Tus datos solo están en este {deviceWord()}.{' '}
          {nudge === 'never' ? 'Aún no has guardado ninguna copia.' : 'Hace más de un mes de tu última copia.'} Guarda una ahora.
        </Link>
      )}

      {/* Two columns on the iPad (T89); in the pocket layout the columns vanish and the cards keep this order. */}
      <div className="hub-cols">
        <div className="hub-col">
          <TodayHabitsCard today={today} />
          <TodayTrainingCard today={today} />
        </div>
        <div className="hub-col">
          <TodayNutritionCard today={today} />
          <TodayChineseCard today={today} />
          <TodayFinanceCard today={today} />
          <TodayTradingCard today={today} />
        </div>
      </div>

      {weekdayOf(today) !== 7 && <TodayWeekCard today={today} />}
    </div>
  );
}

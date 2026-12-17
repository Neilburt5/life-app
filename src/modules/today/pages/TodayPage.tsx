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

      {weekdayOf(today) === 7 && <TodayWeekCard today={today} />}

      {nudge && (
        <Link to="/ajustes" className="nudge">
          Tus datos solo están en este móvil.{' '}
          {nudge === 'never' ? 'Aún no has guardado ninguna copia.' : 'Hace más de un mes de tu última copia.'} Guarda una ahora.
        </Link>
      )}

      <TodayHabitsCard today={today} />

      <TodayTrainingCard today={today} />
      <TodayNutritionCard today={today} />

      <TodayChineseCard today={today} />

      <TodayFinanceCard today={today} />

      <TodayTradingCard today={today} />

      {weekdayOf(today) !== 7 && <TodayWeekCard today={today} />}
    </div>
  );
}

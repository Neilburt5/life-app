import type { BackupTables } from '../../data/backupFormat';
import type { SheetRows } from '../../services/excelExport';
import type { HealthDay } from './domain/types';

/** SALUD: one row per day, newest first. Sleep in hours with 2 decimals (and minutes). */
export function healthSheets(tables: BackupTables): Record<string, SheetRows> {
  const days = ((tables.healthDays ?? []) as HealthDay[]).slice().sort((a, b) => b.day.localeCompare(a.day));
  return {
    SALUD: days.map((d) => ({
      Fecha: d.day,
      Pasos: d.steps,
      'Sueño (h)': d.sleepMin === null ? null : Math.round((d.sleepMin / 60) * 100) / 100,
      'Sueño (min)': d.sleepMin,
      'Pulso en reposo (lpm)': d.restingHr,
      'Kcal activas': d.activeKcal,
      Importado: d.importedAt.slice(0, 10),
    })),
  };
}

import type { ModuleData } from '../../data/modules';
import { habitSheets } from './excelSheets';
import { habitFromBackup, isHabit, isHabitLog } from './domain/validation';

/** Hábitos in the global backup and Excel export. */
export const habitsModule: ModuleData = {
  id: 'habits',
  tables: [
    { name: 'habits', key: 'id', label: 'Hábitos', isValid: isHabit, fromBackup: habitFromBackup },
    { name: 'habitLogs', key: 'id', label: 'Registro de hábitos', isValid: isHabitLog },
  ],
  sheets: habitSheets,
};

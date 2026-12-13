import type { ModuleData } from '../../data/modules';
import { isHealthDay } from './domain/validation';
import { healthSheets } from './excelSheets';

/** Salud (inside Entreno) in the global backup and the Excel export. */
export const healthModule: ModuleData = {
  id: 'health',
  tables: [{ name: 'healthDays', key: 'day', label: 'Salud', isValid: isHealthDay }],
  sheets: healthSheets,
};

import type { ModuleData } from '../../data/modules';
import { isGuitarSession } from './domain/practice';
import { guitarSheets } from './excelSheets';

/** Guitarra (phase 20) in the global backup, the Excel export and sync. */
export const guitarModule: ModuleData = {
  id: 'guitar',
  tables: [{ name: 'guitarSessions', key: 'id', label: 'Rondas de guitarra', isValid: isGuitarSession }],
  sheets: guitarSheets,
};

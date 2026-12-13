import type { ModuleData } from '../../data/modules';
import { tradingSheets } from './excelSheets';
import { isFill, isTradePlan } from './domain/validation';

/** Inversiones in the global backup and the Excel export. */
export const tradingModule: ModuleData = {
  id: 'trading',
  tables: [
    { name: 'tradeFills', key: 'id', label: 'Ejecuciones de trading', isValid: isFill },
    { name: 'tradePlans', key: 'id', label: 'Planes de trading', isValid: isTradePlan },
  ],
  sheets: tradingSheets,
};

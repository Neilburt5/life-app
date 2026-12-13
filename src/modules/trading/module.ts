import type { ModuleData } from '../../data/modules';
import { tradingSheets } from './excelSheets';
import { fillFromBackup, isFill, isTradeDecision, isTradeLimits, isTradeNote, isTradePlan, isTradePortfolio } from './domain/validation';

/** Inversiones in the global backup and the Excel export. */
export const tradingModule: ModuleData = {
  id: 'trading',
  tables: [
    { name: 'tradeFills', key: 'id', label: 'Ejecuciones de trading', isValid: isFill, fromBackup: fillFromBackup },
    { name: 'tradePlans', key: 'id', label: 'Planes de trading', isValid: isTradePlan },
    { name: 'tradeDecisions', key: 'id', label: 'Decisiones de trading', isValid: isTradeDecision },
    { name: 'tradeNotes', key: 'tradeId', label: 'Notas de operaciones', isValid: isTradeNote },
    { name: 'tradePortfolios', key: 'account', label: 'Carteras de trading', isValid: isTradePortfolio },
    { name: 'tradeSettings', key: 'id', label: 'Límites de trading', isValid: isTradeLimits },
  ],
  sheets: tradingSheets,
};

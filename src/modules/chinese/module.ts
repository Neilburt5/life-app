import type { ModuleData } from '../../data/modules';
import { chineseSheets } from './excelSheets';
import { isCard, isDeck, isNote, isReviewLog, noteFromBackup } from './domain/validation';

/** Chino in the global backup and the Excel export. */
export const chineseModule: ModuleData = {
  id: 'chinese',
  tables: [
    { name: 'zhDecks', key: 'id', label: 'Mazos de chino', isValid: isDeck },
    { name: 'zhNotes', key: 'id', label: 'Notas de chino', isValid: isNote, fromBackup: noteFromBackup },
    { name: 'zhCards', key: 'id', label: 'Tarjetas de chino', isValid: isCard },
    { name: 'zhReviews', key: 'id', label: 'Repasos de chino', isValid: isReviewLog },
  ],
  sheets: chineseSheets,
};

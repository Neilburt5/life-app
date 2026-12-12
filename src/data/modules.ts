import type { BackupTables, TableSpec } from './backupFormat';
import type { SheetRows } from '../services/excelExport';

/**
 * What each module contributes to the global backup and the Excel export.
 * A module adds itself here when it gets its tables (Finanzas in phase 1, Hábitos in phase 2, ...).
 */
export interface ModuleData {
  id: string;
  tables: TableSpec[];
  /** Excel sheets for this module: sheet name -> one row per record. */
  sheets?: (data: BackupTables) => Record<string, SheetRows>;
}

export const MODULES: ModuleData[] = [];

export const allTableSpecs = (modules: ModuleData[] = MODULES): TableSpec[] => modules.flatMap((m) => m.tables);

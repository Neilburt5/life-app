import type { BackupTables, TableSpec } from './backupFormat';
import type { SheetRows } from '../services/excelExport';
import type { IsoDay } from '../shared/dates';
import { financeModule } from '../modules/finance/module';
import { habitsModule } from '../modules/habits/module';
import { trainingModule } from '../modules/training/module';
import { chineseModule } from '../modules/chinese/module';
import { tradingModule } from '../modules/trading/module';
import { nutritionModule } from '../modules/nutrition/module';
import { healthModule } from '../modules/health/module';
import { guitarModule } from '../modules/guitar/module';

/**
 * What each module contributes to the global backup and the Excel export.
 * A module adds itself here when it gets its tables.
 */
export interface ModuleData {
  id: string;
  tables: TableSpec[];
  /** Excel sheets for this module: sheet name -> one row per record. */
  sheets?: (data: BackupTables, today: IsoDay) => Record<string, SheetRows>;
}

export const MODULES: ModuleData[] = [financeModule, habitsModule, trainingModule, chineseModule, tradingModule, nutritionModule, healthModule, guitarModule];

export const allTableSpecs = (modules: ModuleData[] = MODULES): TableSpec[] => modules.flatMap((m) => m.tables);

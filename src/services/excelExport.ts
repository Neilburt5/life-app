import { utils, write } from 'xlsx';
import type { BackupTables } from '../data/backupFormat';
import type { ModuleData } from '../data/modules';
import { todayIso } from '../shared/dates';

export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
/** Fixed name so the user can choose "Replace" in Files. */
export const EXPORT_FILENAME = 'life-app.xlsx';

export type Cell = string | number | null;
export type SheetRows = Record<string, Cell>[];

/** Cents -> currency units with 2 decimals, as a number Excel can sum. */
export const centsToUnits = (cents: number) => Math.round(cents) / 100;

/**
 * Every module's sheets (one row per record) plus an INFO sheet, which also keeps
 * the workbook valid while no module has data yet.
 */
export function buildSheets(data: BackupTables, modules: ModuleData[], now: Date = new Date()): Record<string, SheetRows> {
  const sheets: Record<string, SheetRows> = {};
  for (const module of modules) {
    for (const [name, rows] of Object.entries(module.sheets?.(data, todayIso(now)) ?? {})) {
      if (name in sheets || name === 'INFO') throw new Error(`Duplicate Excel sheet name: ${name}`);
      sheets[name] = rows;
    }
  }
  sheets.INFO = [
    { Campo: 'App', Valor: 'Life App' },
    { Campo: 'Exportado', Valor: now.toLocaleString('es-ES') },
    { Campo: 'Hojas', Valor: Object.keys(sheets).length },
  ];
  return sheets;
}

export function buildWorkbookBlob(sheets: Record<string, SheetRows>): Blob {
  const wb = utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) {
    utils.book_append_sheet(wb, utils.json_to_sheet(rows), name);
  }
  const bytes = write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Blob([bytes], { type: XLSX_MIME });
}

import { utils, write } from 'xlsx';
import { XLSX_MIME, type SheetRows } from './excelExport';

/** Writes the .xlsx file. Kept apart from excelExport so SheetJS loads only when the user exports. */
export function buildWorkbookBlob(sheets: Record<string, SheetRows>): Blob {
  const wb = utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) {
    utils.book_append_sheet(wb, utils.json_to_sheet(rows), name);
  }
  const bytes = write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Blob([bytes], { type: XLSX_MIME });
}

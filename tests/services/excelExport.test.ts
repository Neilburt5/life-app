import { read } from 'xlsx';
import { describe, expect, it } from 'vitest';
import type { ModuleData } from '../../src/data/modules';
import { buildSheets, centsToUnits } from '../../src/services/excelExport';
import { buildWorkbookBlob } from '../../src/services/excelWorkbook';
import { noteSpec } from '../data/fixtures';

const notesModule: ModuleData = {
  id: 'notes',
  tables: [noteSpec],
  sheets: (data) => ({ NOTAS: (data.notes as { id: string; text: string }[]).map((n) => ({ Texto: n.text, ID: n.id })) }),
};

describe('excel export', () => {
  it('builds a valid workbook with only INFO when no module has sheets', async () => {
    const sheets = buildSheets({}, []);
    expect(Object.keys(sheets)).toEqual(['INFO']);
    const wb = read(await buildWorkbookBlob(sheets).arrayBuffer());
    expect(wb.SheetNames).toEqual(['INFO']);
  });

  it('adds each module sheet, one row per record', () => {
    const sheets = buildSheets({ notes: [{ id: 'n1', text: 'hola' }] }, [notesModule]);
    expect(Object.keys(sheets)).toEqual(['NOTAS', 'INFO']);
    expect(sheets.NOTAS).toEqual([{ Texto: 'hola', ID: 'n1' }]);
  });

  it('refuses duplicate sheet names', () => {
    expect(() => buildSheets({ notes: [] }, [notesModule, { ...notesModule, id: 'x' }])).toThrow('NOTAS');
  });

  it('converts cents to units', () => {
    expect(centsToUnits(1250)).toBe(12.5);
  });
});

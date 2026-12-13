import { isIsoDay, type IsoDay } from './dates';

/**
 * Shared reading of the text files that iOS Shortcuts automations append to (Apple Pay, Salud):
 * one record per line, fields separated by "|" (tabs or ";" also work), a flexible date first.
 */

/** "2026-12-09T19:45:00+01:00", "2026-12-09", "9/12/2026", "09-12-2026 23:30", "9/12/26" → "2026-12-09". */
export function parseShortcutDate(text: string): IsoDay | null {
  const t = text.trim();
  const iso = t.slice(0, 10);
  if (isIsoDay(iso)) return iso;
  const m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)/);
  if (m) {
    const year = m[3].length === 2 ? `20${m[3]}` : m[3];
    const day = `${year}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    if (isIsoDay(day)) return day;
  }
  return null;
}

export function splitShortcutLine(line: string): string[] {
  const sep = line.includes('|') ? '|' : line.includes('\t') ? '\t' : ';';
  return line.split(sep).map((p) => p.trim());
}

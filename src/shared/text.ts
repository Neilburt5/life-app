const NBSP = ' ';

/**
 * "viernes, 11 de diciembre · 1 h 05 min · 2.708 kg": joins the parts with " · " and keeps each
 * part on one line (its spaces become non-breaking), so a line only wraps after a " · ", never before it.
 * Empty parts (false, null, '') are left out.
 */
export function joinParts(...parts: (string | number | false | null | undefined)[]): string {
  return parts
    .filter((p): p is string | number => p !== false && p !== null && p !== undefined && p !== '')
    .map((p) => String(p).replace(/ /g, NBSP))
    .join(`${NBSP}· `);
}

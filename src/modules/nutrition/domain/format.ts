/** Typed whole number: '' → null (left empty), digits → the number, anything else → NaN (the form says why). */
export function parseWhole(input: string): number | null {
  const t = input.trim();
  if (t === '') return null;
  return /^\d{1,6}$/.test(t) ? Number(t) : Number.NaN;
}

const n = (v: number) => v.toLocaleString('es-ES');

/** '650 kcal' */
export const formatKcal = (kcal: number) => `${n(kcal)} kcal`;
/** '32 g proteína' */
export const formatProtein = (g: number) => `${n(g)} g proteína`;

/** The numbers of a meal for a subtitle, or [] when it has none. */
export function mealNumbers(m: { kcal: number | null; proteinG: number | null }): string[] {
  return [m.kcal !== null ? formatKcal(m.kcal) : null, m.proteinG !== null ? formatProtein(m.proteinG) : null].filter((x): x is string => x !== null);
}

/** 400 → "6 h 40 min", 420 → "7 h", 45 → "45 min". */
export function formatSleep(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export const formatSteps = (n: number): string => new Intl.NumberFormat('es-ES').format(n);

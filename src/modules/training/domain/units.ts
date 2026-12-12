/** Parsing and formatting of training units. Stored values are integers (g, m, s). */

const decimal = (text: string): number | null => {
  const t = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
};

/** '22,5' -> 22500 g. Up to 3 decimals (grams). Empty or invalid -> null. */
export function parseKg(text: string): number | null {
  const n = decimal(text);
  return n === null ? null : Math.round(n * 1000);
}

/** 22500 -> '22,5'; 100000 -> '100'. */
export function formatKg(grams: number): string {
  const kg = Math.round(grams / 10) / 100;
  return kg.toLocaleString('es-ES', { maximumFractionDigits: 2, useGrouping: false });
}

/** Whole positive number (reps). */
export function parseCount(text: string): number | null {
  const t = text.trim();
  if (!/^\d+$/.test(t)) return null;
  return Number(t);
}

/** '5,2' (km) -> 5200 m. */
export function parseKm(text: string): number | null {
  const n = decimal(text);
  return n === null ? null : Math.round(n * 1000);
}

/** 5200 -> '5,2' (km). */
export function formatKm(meters: number): string {
  return (meters / 1000).toLocaleString('es-ES', { maximumFractionDigits: 2, useGrouping: false });
}

/** '1:30' -> 90, '45' -> 45, '1:02:03' -> 3723. A comma or dot also separates (iPhone decimal keypad): '1,30' -> 90. */
export function parseDuration(text: string): number | null {
  const t = text.trim().replace(/[.,]/g, ':');
  if (!/^\d+(:\d{1,2}){0,2}$/.test(t)) return null;
  const parts = t.split(':').map(Number);
  if (parts.slice(1).some((p) => p >= 60)) return null;
  return parts.reduce((acc, p) => acc * 60 + p, 0);
}

/** 90 -> '1:30', 3723 -> '1:02:03', 45 -> '0:45'. */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/** Workout length in words: '1 h 05 min', '45 min'. */
export function formatLength(seconds: number): string {
  const totalMin = Math.max(0, Math.round(seconds / 60));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`;
}

/** Volume in kg with thousands separator: 12345678 g -> '12.346 kg'. */
export function formatVolume(grams: number): string {
  return `${Math.round(grams / 1000).toLocaleString('es-ES', { useGrouping: 'always' })} kg`;
}

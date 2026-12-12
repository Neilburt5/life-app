import type { PersonalRecord } from './metrics';
import { formatDuration, formatKg, formatKm } from './units';

/** Estimated values to 0,1 kg. */
export const roundTo100g = (grams: number): number => Math.round(grams / 100) * 100;

/** A record in words, without the exercise name: 'Peso máximo: 82,5 kg (antes 80)'. */
export function describeRecord(r: PersonalRecord): string {
  switch (r.kind) {
    case 'weight':
      return `Peso máximo: ${formatKg(r.value)} kg (antes ${formatKg(r.previous)})`;
    case 'oneRm':
      return `1RM estimado: ${formatKg(roundTo100g(r.value))} kg (antes ${formatKg(roundTo100g(r.previous))})`;
    case 'repsAtWeight':
      return `${r.value} reps con ${formatKg(r.weightG ?? 0)} kg (antes ${r.previous})`;
    case 'reps':
      return `Más reps: ${r.value} (antes ${r.previous})`;
    case 'seconds':
      return `Más tiempo: ${formatDuration(r.value)} (antes ${formatDuration(r.previous)})`;
    case 'meters':
      return `Más distancia: ${formatKm(r.value)} km (antes ${formatKm(r.previous)})`;
  }
}

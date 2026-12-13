import type { IsoDay } from '../../../shared/dates';
import { parseShortcutDate, splitShortcutLine } from '../../../shared/shortcutFile';
import { MAX_ACTIVE_KCAL, MAX_HR, MAX_SLEEP_MIN, MAX_STEPS, MIN_HR, type HealthDay } from './types';

/**
 * salud.txt, written by the iOS Shortcuts automation: one line per day,
 *   date|steps|sleep|resting heart rate|active kcal
 * Empty fields stay empty. If a day appears twice, the last line wins (the automation also writes
 * yesterday, to recover a night when the locked iPhone hid Health data).
 */
export type HealthDraft = Omit<HealthDay, 'importedAt'>;

export interface HealthParse {
  days: HealthDraft[];
  /** Lines that could not be read (bad date or a value that makes no sense). */
  invalid: string[];
}

const BAD = Symbol('bad');
type Num = number | null | typeof BAD;

/**
 * A number as Shortcuts may write it: "9532", "9.532" (Spanish thousands), "9532,4", "7,5", "54 lpm".
 * Empty → null; not a number → BAD.
 */
export function parseNumber(text: string): Num {
  const compact = text.replace(/[\s\u00a0]/g, '');
  if (compact === '') return null;
  const unit = compact.match(/^(\d[\d.,]*)[a-zñáéíóú/]*$/i); // a unit may follow the number
  if (!unit?.[1]) return BAD;
  const t = unit[1];
  let normalized: string;
  const lastComma = t.lastIndexOf(',');
  const lastDot = t.lastIndexOf('.');
  if (lastComma >= 0 && lastDot >= 0) normalized = lastComma > lastDot ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  else if (lastComma >= 0) normalized = t.replace(/,/g, (_m, i: number) => (i === lastComma ? '.' : ''));
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) normalized = t.replace(/\./g, '');
  else normalized = t;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : BAD;
}

/**
 * Sleep: "7:30" (h:mm), "7,5" (hours, up to 24), "450" (minutes, up to a day) or "27000" (seconds, what
 * Shortcuts gives when it adds up sample durations) → minutes.
 */
export function parseSleep(text: string): Num {
  const t = text.trim();
  const hm = t.match(/^(\d{1,2}):(\d{2})$/);
  if (hm) return Number(hm[2]) < 60 ? Number(hm[1]) * 60 + Number(hm[2]) : BAD;
  const words = t.match(/^(\d{1,2})\s*h\s*(\d{1,2})\s*min$/i); // "7 h 30 min"
  if (words) return Number(words[2]) < 60 ? Number(words[1]) * 60 + Number(words[2]) : BAD;
  const n = parseNumber(t);
  if (n === null || n === BAD) return n;
  return Math.round(n <= 24 ? n * 60 : n <= 24 * 60 ? n : n / 60);
}

const inRange = (n: Num, min: number, max: number): Num => (n === null || n === BAD ? n : n >= min && n <= max ? Math.round(n) : BAD);

export function parseHealthFile(text: string): HealthParse {
  const byDay = new Map<IsoDay, HealthDraft>();
  const invalid: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === '' || line.startsWith('#')) continue;
    const [dateText = '', stepsText = '', sleepText = '', hrText = '', kcalText = ''] = splitShortcutLine(line);
    const day = parseShortcutDate(dateText);
    if (!day && /^fecha/i.test(dateText)) continue; // a header line
    const steps = inRange(parseNumber(stepsText), 0, MAX_STEPS);
    const sleepMin = inRange(parseSleep(sleepText), 0, MAX_SLEEP_MIN);
    const restingHr = inRange(parseNumber(hrText), MIN_HR, MAX_HR);
    const activeKcal = inRange(parseNumber(kcalText), 0, MAX_ACTIVE_KCAL);
    if (!day || steps === BAD || sleepMin === BAD || restingHr === BAD || activeKcal === BAD) {
      invalid.push(line);
      continue;
    }
    if (steps === null && sleepMin === null && restingHr === null && activeKcal === null) continue;
    byDay.delete(day); // the last line wins, and keeps its place at the end
    byDay.set(day, { day, steps, sleepMin, restingHr, activeKcal });
  }
  return { days: [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day)), invalid };
}

/** What an import would do: new days, changed days and days already there with the same values. */
export function compareWithStored(drafts: HealthDraft[], stored: Map<IsoDay, HealthDay>): { added: number; updated: number; same: number } {
  let added = 0;
  let updated = 0;
  let same = 0;
  for (const d of drafts) {
    const old = stored.get(d.day);
    if (!old) added++;
    else if (old.steps === d.steps && old.sleepMin === d.sleepMin && old.restingHr === d.restingHr && old.activeKcal === d.activeKcal) same++;
    else updated++;
  }
  return { added, updated, same };
}

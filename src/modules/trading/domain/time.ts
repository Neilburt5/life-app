import type { IsoDay } from '../../../shared/dates';

/**
 * New York ↔ Madrid times, by rule (no device time zone), so it works the same on any phone and in tests.
 * US daylight time: second Sunday of March 02:00 local → first Sunday of November 02:00 local.
 * EU summer time: last Sunday of March 01:00 UTC → last Sunday of October 01:00 UTC.
 * The two change on different days, so for a few weeks a year the gap is 5 h instead of 6 h.
 */

const pad = (n: number) => String(n).padStart(2, '0');

/** Day of month of the n-th Sunday (n ≥ 1) of a month (0-based), or the last one with n = -1. */
function sunday(year: number, month: number, n: number): number {
  if (n > 0) {
    const first = new Date(Date.UTC(year, month, 1)).getUTCDay();
    return 1 + ((7 - first) % 7) + (n - 1) * 7;
  }
  const lastDay = new Date(Date.UTC(year, month + 1, 0));
  return lastDay.getUTCDate() - lastDay.getUTCDay();
}

/** UTC offset of New York at a UTC instant, in minutes (−240 or −300). */
export function nyOffset(utcMs: number): number {
  const y = new Date(utcMs).getUTCFullYear();
  const start = Date.UTC(y, 2, sunday(y, 2, 2), 7); // 02:00 EST
  const end = Date.UTC(y, 10, sunday(y, 10, 1), 6); // 02:00 EDT
  return utcMs >= start && utcMs < end ? -240 : -300;
}

/** UTC offset of Madrid at a UTC instant, in minutes (60 or 120). */
export function madridOffset(utcMs: number): number {
  const y = new Date(utcMs).getUTCFullYear();
  const start = Date.UTC(y, 2, sunday(y, 2, -1), 1);
  const end = Date.UTC(y, 9, sunday(y, 9, -1), 1);
  return utcMs >= start && utcMs < end ? 120 : 60;
}

const HAS_OFFSET = /([+-]\d{2}:\d{2}|Z)$/;

/** UTC milliseconds of a skill time; one without an offset is New York wall clock. */
export function instantOf(at: string): number {
  if (HAS_OFFSET.test(at)) return Date.parse(at);
  const local = Date.parse(`${at.length === 16 ? `${at}:00` : at}Z`);
  // Guess with standard time, then correct with the offset at that instant.
  return local - nyOffset(local + 300 * 60_000) * 60_000;
}

function wallClock(utcMs: number, offsetMin: number): { day: IsoDay; time: string } {
  const iso = new Date(utcMs + offsetMin * 60_000).toISOString();
  return { day: iso.slice(0, 10), time: iso.slice(11, 16) };
}

/** A skill time (New York) as a Madrid day and "HH:MM". */
export function toMadrid(at: string): { day: IsoDay; time: string } {
  const ms = instantOf(at);
  return wallClock(ms, madridOffset(ms));
}

/** "HH:MM" New York wall clock of a skill time (for the entry window). */
export function nyClock(at: string): string {
  const ms = instantOf(at);
  return wallClock(ms, nyOffset(ms)).time;
}

/** New York trading day of a skill time. */
export function nyDay(at: string): IsoDay {
  const ms = instantOf(at);
  return wallClock(ms, nyOffset(ms)).day;
}

/** A Madrid day and "HH:MM" typed by the owner → New York ISO time with offset, as the skill writes it. */
export function madridToNy(day: IsoDay, time: string): string {
  const local = Date.parse(`${day}T${time}:00Z`);
  const guess = local - 60 * 60_000;
  const utc = local - madridOffset(guess) * 60_000;
  const off = nyOffset(utc);
  const { day: d, time: t } = wallClock(utc, off);
  const sign = off < 0 ? '-' : '+';
  return `${d}T${t}:00${sign}${pad(Math.floor(Math.abs(off) / 60))}:${pad(Math.abs(off) % 60)}`;
}

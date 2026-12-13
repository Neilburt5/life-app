import type { ClockTime, PushReminder, Weekday } from './protocol';

const pad = (n: number) => String(n).padStart(2, '0');
const toMinutes = (t: ClockTime) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const toClock = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

/** Times of an 'every' schedule: from, from + N h, … up to `to` (included). */
export function everyTimes(hours: number, from: ClockTime, to: ClockTime): ClockTime[] {
  const out: ClockTime[] = [];
  for (let m = toMinutes(from); m <= toMinutes(to); m += hours * 60) out.push(toClock(m));
  return out;
}

export interface LocalMinute {
  day: string;
  time: ClockTime;
  weekday: Weekday;
}

const WEEKDAYS: Record<string, Weekday> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

/** The local day, time and weekday of an instant in a time zone (DST handled by Intl). */
export function localMinute(at: Date, timeZone: string): LocalMinute {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  return { day: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}`, weekday: WEEKDAYS[parts.weekday] };
}

/** Reminders that fire at this local minute and are not skipped for this day. */
export function dueReminders(reminders: PushReminder[], skips: Record<string, string>, now: LocalMinute): PushReminder[] {
  return reminders.filter((r) => {
    const s = r.schedule;
    if (s.days.length > 0 && !s.days.includes(now.weekday)) return false;
    const fires = s.type === 'at' ? s.time === now.time : everyTimes(s.hours, s.from, s.to).includes(now.time);
    if (!fires) return false;
    const skipUntil = skips[r.group];
    return !(skipUntil && skipUntil >= now.day);
  });
}

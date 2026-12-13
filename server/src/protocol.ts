/**
 * What the app and the push Worker exchange. Shared by both (the app imports this file).
 * The Worker only ever knows reminder texts and schedules (D12), never habit data.
 */

/** 'HH:MM', 24 h, in the device's time zone. */
export type ClockTime = string;
/** 1 = Monday … 7 = Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type Schedule =
  /** Once at `time` on `days` (empty = every day). */
  | { type: 'at'; time: ClockTime; days: Weekday[] }
  /** Every `hours` hours from `from` to `to` (both included) on `days`. */
  | { type: 'every'; hours: number; from: ClockTime; to: ClockTime; days: Weekday[] };

export interface PushReminder {
  id: string;
  title: string;
  body: string;
  /** App URL opened by tapping the notification. */
  url: string;
  schedule: Schedule;
  /** Reminders with the same group are skipped together (see `skips`). */
  group: string;
}

/** Full state the app sends on every sync. */
export interface DeviceSync {
  /** IANA time zone, e.g. 'Europe/Madrid'. */
  timeZone: string;
  reminders: PushReminder[];
  /** group -> last local day (YYYY-MM-DD) on which its reminders are not sent. */
  skips: Record<string, string>;
}

/** The browser's PushSubscription.toJSON(). */
export interface SubscriptionJson {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export interface RegisterRequest {
  subscription: SubscriptionJson;
}

export interface RegisterResponse {
  id: string;
  token: string;
}

/** Notification payload, read by the app's service worker. */
export interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag: string;
}

export const LIMITS = { reminders: 300, text: 200, skips: 300, devices: 10 } as const;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
export const isClockTime = (v: unknown): v is ClockTime => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const isDays = (v: unknown): v is Weekday[] => Array.isArray(v) && v.length <= 7 && v.every((d) => Number.isInteger(d) && d >= 1 && d <= 7);

export function isSchedule(v: unknown): v is Schedule {
  if (!isObj(v)) return false;
  if (v.type === 'at') return isClockTime(v.time) && isDays(v.days);
  if (v.type === 'every') {
    return Number.isInteger(v.hours) && (v.hours as number) >= 1 && (v.hours as number) <= 12 && isClockTime(v.from) && isClockTime(v.to) && v.from <= v.to && isDays(v.days);
  }
  return false;
}

export function isDeviceSync(v: unknown): v is DeviceSync {
  if (!isObj(v) || !isStr(v.timeZone, 64) || !Array.isArray(v.reminders) || !isObj(v.skips)) return false;
  if (v.reminders.length > LIMITS.reminders || Object.keys(v.skips).length > LIMITS.skips) return false;
  const reminderOk = (r: unknown) => isObj(r) && isStr(r.id, 120) && isStr(r.title, LIMITS.text) && isStr(r.body, LIMITS.text)
    && isStr(r.url, 300) && isStr(r.group, 120) && isSchedule(r.schedule);
  return v.reminders.every(reminderOk) && Object.values(v.skips).every((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d));
}

export function isSubscription(v: unknown): v is SubscriptionJson {
  return isObj(v) && isStr(v.endpoint, 1000) && v.endpoint.startsWith('https://') && isObj(v.keys) && isStr(v.keys.p256dh, 200) && isStr(v.keys.auth, 100);
}

import type { DeviceSync, RegisterResponse, SubscriptionJson } from '../../../../server/src/protocol';
import { db } from '../../../data/db';
import type { ReminderSettings } from '../domain/pushPlan';

/** The push Worker (server/, deployed with wrangler). Empty would show avisos as unavailable. */
export const PUSH_API_URL = 'https://life-app-push.life-app-push.workers.dev';
/** VAPID public key (the private one is a Worker secret). */
export const VAPID_PUBLIC_KEY = 'BH_mVgGTyLuSIt3xJZI8s2wFXVx9-snG1g9cgODOGd-rrofxvWKU0PpRlOOu-CDZ0Sv4dcrfN053PJCJx9dqx1o';

/** Device-local (meta), never backed up: a restored phone registers again. */
export const DEVICE_KEY = 'push.device';
export const SETTINGS_KEY = 'push.settings';
export const LAST_SYNC_KEY = 'push.lastSync';

export interface PushDevice {
  id: string;
  token: string;
  endpoint: string;
}

export const DEFAULT_SETTINGS: ReminderSettings = { chinese: null, backup: null, weekly: null };

export type PushSupport = 'ok' | 'install' | 'unsupported' | 'unconfigured';

/** iOS only offers Web Push to apps opened from the home screen (16.4+). */
export function pushSupport(): PushSupport {
  if (!PUSH_API_URL) return 'unconfigured';
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) return 'ok';
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return ios && !standalone ? 'install' : 'unsupported';
}

export async function getDevice(): Promise<PushDevice | null> {
  const v = (await db.meta.get(DEVICE_KEY))?.value;
  return v && typeof v === 'object' ? (v as PushDevice) : null;
}

export async function getSettings(): Promise<ReminderSettings> {
  const v = (await db.meta.get(SETTINGS_KEY))?.value;
  return { ...DEFAULT_SETTINGS, ...(v && typeof v === 'object' ? (v as Partial<ReminderSettings>) : {}) };
}

export async function setSetting<K extends keyof ReminderSettings>(key: K, value: ReminderSettings[K]): Promise<void> {
  await db.meta.put({ key: SETTINGS_KEY, value: { ...(await getSettings()), [key]: value } });
}

function keyBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64url.length + 3) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

async function subscription(): Promise<PushSubscription> {
  const reg = await navigator.serviceWorker.ready;
  const current = await reg.pushManager.getSubscription();
  if (current) return current;
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) });
}

async function api(path: string, init: RequestInit, token?: string): Promise<Response> {
  return fetch(`${PUSH_API_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
}

/** Must run from a tap (iOS asks for permission only then). */
export async function enablePush(): Promise<void> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error(permission === 'denied'
      ? 'Los avisos están bloqueados. Actívalos en Ajustes del iPhone → Notificaciones → Home.'
      : 'No se dio permiso para los avisos.');
  }
  const sub = await subscription();
  const res = await api('/devices', { method: 'POST', body: JSON.stringify({ subscription: sub.toJSON() }) });
  if (!res.ok) throw new Error('El servidor de avisos no respondió. Prueba más tarde.');
  const { id, token } = (await res.json()) as RegisterResponse;
  await db.meta.put({ key: DEVICE_KEY, value: { id, token, endpoint: sub.endpoint } satisfies PushDevice });
  await db.meta.delete(LAST_SYNC_KEY);
}

/** Forgets this device locally (and on the Worker when reachable). */
export async function disablePush(): Promise<void> {
  const device = await getDevice();
  if (device) await api(`/devices/${device.id}`, { method: 'DELETE' }, device.token).catch(() => undefined);
  try {
    await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription().then((s) => s?.unsubscribe());
  } catch {
    // Already gone.
  }
  await db.meta.bulkDelete([DEVICE_KEY, LAST_SYNC_KEY]);
}

export async function sendTestPush(): Promise<void> {
  const device = await getDevice();
  if (!device) throw new Error('Los avisos no están activados.');
  const res = await api(`/devices/${device.id}/test`, { method: 'POST' }, device.token);
  if (res.status === 401) {
    await db.meta.bulkDelete([DEVICE_KEY, LAST_SYNC_KEY]);
    throw new Error('El servidor ya no reconoce este iPhone. Vuelve a activar los avisos.');
  }
  const { status } = (await res.json()) as { status: number };
  if (status < 200 || status >= 300) throw new Error(`El servicio de avisos de Apple respondió ${status}.`);
}

/** How long a sync stays good before it is sent again anyway. */
const RESYNC_MS = 12 * 3600_000;

/**
 * Sends the reminders when they changed (or every 12 h), with the current subscription.
 * Returns 'lost' when the Worker no longer knows the device.
 */
export async function syncPush(sync: DeviceSync, now: Date = new Date()): Promise<'sent' | 'unchanged' | 'lost' | 'off'> {
  const device = await getDevice();
  if (!device || pushSupport() !== 'ok') return 'off';
  const sub = await subscription().catch(() => null);
  const subJson = sub?.toJSON() as SubscriptionJson | undefined;
  const hash = JSON.stringify({ sync, endpoint: subJson?.endpoint ?? device.endpoint });
  const last = (await db.meta.get(LAST_SYNC_KEY))?.value as { hash: string; at: string } | undefined;
  if (last && last.hash === hash && now.getTime() - Date.parse(last.at) < RESYNC_MS) return 'unchanged';

  const res = await api(`/devices/${device.id}`, { method: 'PUT', body: JSON.stringify({ ...sync, ...(subJson ? { subscription: subJson } : {}) }) }, device.token);
  if (res.status === 401) {
    await db.meta.bulkDelete([DEVICE_KEY, LAST_SYNC_KEY]);
    return 'lost';
  }
  if (!res.ok) throw new Error(`sync ${res.status}`);
  await db.meta.put({ key: LAST_SYNC_KEY, value: { hash, at: now.toISOString() } });
  if (subJson && subJson.endpoint !== device.endpoint) await db.meta.put({ key: DEVICE_KEY, value: { ...device, endpoint: subJson.endpoint } });
  return 'sent';
}

import { db as defaultDb, type LifeDatabase } from '../../../data/db';

/** The running rest timer. Device-local (in `meta`), so it survives closing the app; not backed up. */
export interface RestState {
  /** Epoch ms when the rest ends. */
  endsAt: number;
  totalSec: number;
  /** Exercise it follows, for the bar. */
  label: string;
}

export const REST_KEY = 'training.rest';
export const BEEP_KEY = 'training.beep';

const isRest = (v: unknown): v is RestState =>
  typeof v === 'object' && v !== null && typeof (v as RestState).endsAt === 'number' && typeof (v as RestState).totalSec === 'number';

export function createRestStore(db: LifeDatabase = defaultDb) {
  return {
    async get(): Promise<RestState | null> {
      const v = (await db.meta.get(REST_KEY))?.value;
      return isRest(v) ? v : null;
    },
    async start(totalSec: number, label: string, now: number): Promise<RestState> {
      const rest = { endsAt: now + totalSec * 1000, totalSec, label };
      await db.meta.put({ key: REST_KEY, value: rest });
      return rest;
    },
    /** Adds (or removes) seconds; never ends before now. */
    async adjust(deltaSec: number, now: number): Promise<RestState | null> {
      const rest = await this.get();
      if (!rest) return null;
      const endsAt = Math.max(now, rest.endsAt + deltaSec * 1000);
      const next = { ...rest, endsAt, totalSec: Math.max(1, rest.totalSec + deltaSec) };
      await db.meta.put({ key: REST_KEY, value: next });
      return next;
    },
    async clear(): Promise<void> {
      await db.meta.delete(REST_KEY);
    },
    async beepOn(): Promise<boolean> {
      return (await db.meta.get(BEEP_KEY))?.value !== false;
    },
    async setBeep(on: boolean): Promise<void> {
      await db.meta.put({ key: BEEP_KEY, value: on });
    },
  };
}

export const restStore = createRestStore();

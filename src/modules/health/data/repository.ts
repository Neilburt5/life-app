import { type LifeDatabase, db as defaultDb } from '../../../data/db';
import { compareWithStored, type HealthDraft } from '../domain/healthFile';

export function createHealthRepository(db: LifeDatabase, clock: () => Date = () => new Date()) {
  return {
    db,

    /**
     * Writes the days of salud.txt: new days are added, days already there take the file's values
     * (the file is the iPhone's record; a later line for a day is a correction). Other days stay.
     */
    async importDays(drafts: HealthDraft[]): Promise<{ added: number; updated: number; same: number }> {
      const importedAt = clock().toISOString();
      return db.transaction('rw', db.healthDays, async () => {
        const stored = await db.healthDays.bulkGet(drafts.map((d) => d.day));
        const map = new Map(stored.flatMap((s) => (s ? [[s.day, s] as const] : [])));
        const result = compareWithStored(drafts, map);
        const changed = drafts.filter((d) => {
          const old = map.get(d.day);
          return !old || old.steps !== d.steps || old.sleepMin !== d.sleepMin || old.restingHr !== d.restingHr || old.activeKcal !== d.activeKcal;
        });
        await db.healthDays.bulkPut(changed.map((d) => ({ ...d, importedAt })));
        return result;
      });
    },
  };
}

export type HealthRepository = ReturnType<typeof createHealthRepository>;
export const healthRepo = createHealthRepository(defaultDb);

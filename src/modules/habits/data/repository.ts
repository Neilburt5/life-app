import { type LifeDatabase, db as defaultDb } from '../../../data/db';
import type { IsoDay } from '../../../shared/dates';
import { logId, type Habit } from '../domain/types';
import type { HabitDraft } from '../domain/validation';

const newId = () => crypto.randomUUID();
const nowIso = () => new Date().toISOString();

/** Normalizes fields that do not apply to the kind, so stored habits stay consistent. */
function clean(d: HabitDraft): HabitDraft {
  const check = d.kind === 'check';
  return {
    ...d,
    name: d.name.trim(),
    unit: check ? '' : d.unit.trim(),
    target: check ? 1 : d.target,
    step: d.kind === 'count' ? d.step : 1,
    source: check ? d.source : null,
    frequency: d.frequency.type === 'weekdays' ? { type: 'weekdays', days: [...d.frequency.days].sort((a, b) => a - b) } : d.frequency,
  };
}

export function createHabitsRepository(db: LifeDatabase) {
  return {
    db,

    async saveHabit(draft: HabitDraft & { id?: string }): Promise<string> {
      const now = nowIso();
      const data = clean(draft);
      if (draft.id) {
        const existing = await db.habits.get(draft.id);
        if (!existing) throw new Error('El hábito ya no existe.');
        await db.habits.put({ ...existing, ...data, id: existing.id, updatedAt: now });
        return existing.id;
      }
      const id = newId();
      const habit: Habit = { ...data, id, archived: false, createdAt: now, updatedAt: now };
      await db.habits.add(habit);
      return id;
    },

    async setArchived(id: string, archived: boolean): Promise<void> {
      await db.habits.update(id, { archived, updatedAt: nowIso() });
    },

    /** Deletes the habit and its whole history, in one transaction. */
    async deleteHabit(id: string): Promise<void> {
      await db.transaction('rw', db.habits, db.habitLogs, async () => {
        await db.habitLogs.where('habitId').equals(id).delete();
        await db.habits.delete(id);
      });
    },

    /** Sets the value of one day. 0 removes the row. */
    async setValue(habitId: string, day: IsoDay, value: number): Promise<void> {
      const id = logId(habitId, day);
      if (value <= 0) await db.habitLogs.delete(id);
      else await db.habitLogs.put({ id, habitId, day, value: Math.round(value), updatedAt: nowIso() });
    },

    /** Adds `delta` (may be negative) to a day's value, never below 0. Atomic. */
    async addToDay(habitId: string, day: IsoDay, delta: number): Promise<number> {
      return db.transaction('rw', db.habitLogs, async () => {
        const current = (await db.habitLogs.get(logId(habitId, day)))?.value ?? 0;
        const next = Math.max(0, current + delta);
        await this.setValue(habitId, day, next);
        return next;
      });
    },

    /**
     * 'check' habits: done <-> not done. `sourceDone`: the habit's source counts the day as done.
     * Unticking such a day stores 0, so the source no longer marks it (a manual tap always wins);
     * otherwise unticking removes the row.
     */
    async toggle(habit: Pick<Habit, 'id' | 'target'>, day: IsoDay, sourceDone = false): Promise<void> {
      await db.transaction('rw', db.habitLogs, async () => {
        const id = logId(habit.id, day);
        const row = await db.habitLogs.get(id);
        const current = row?.value ?? (sourceDone ? habit.target : 0);
        if (current < habit.target) await this.setValue(habit.id, day, habit.target);
        else if (sourceDone) await db.habitLogs.put({ id, habitId: habit.id, day, value: 0, updatedAt: nowIso() });
        else await this.setValue(habit.id, day, 0);
      });
    },

    /** 'limit' habits: logs the day's amount (0 included). null clears the day ("sin apuntar"). */
    async setLimitValue(habitId: string, day: IsoDay, value: number | null): Promise<void> {
      const id = logId(habitId, day);
      if (value === null) await db.habitLogs.delete(id);
      else await db.habitLogs.put({ id, habitId, day, value: Math.max(0, Math.round(value)), updatedAt: nowIso() });
    },
  };
}

export type HabitsRepository = ReturnType<typeof createHabitsRepository>;
export const habitsRepo = createHabitsRepository(defaultDb);

import { type LifeDatabase, db as defaultDb } from '../../../data/db';
import type { IsoDay } from '../../../shared/dates';
import { defaultMealType } from '../../training/domain/media';
import type { Meal } from '../../training/domain/types';
import { GOAL_ID, type NutritionGoal, type SavedMeal } from '../domain/types';
import type { GoalDraft, SavedMealDraft } from '../domain/validation';

const newId = () => crypto.randomUUID();

export function createNutritionRepository(db: LifeDatabase, clock: () => Date = () => new Date()) {
  const nowIso = () => clock().toISOString();

  return {
    db,

    /* ---------- Mis comidas ---------- */

    async saveSavedMeal(draft: SavedMealDraft & { id?: string }): Promise<string> {
      const now = nowIso();
      const data = { name: draft.name.trim(), type: draft.type, text: draft.text.trim(), kcal: draft.kcal, proteinG: draft.proteinG };
      if (draft.id) {
        const existing = await db.savedMeals.get(draft.id);
        if (!existing) throw new Error('La comida habitual ya no existe.');
        await db.savedMeals.put({ ...existing, ...data, updatedAt: now });
        return existing.id;
      }
      const id = newId();
      await db.savedMeals.add({ ...data, id, uses: 0, lastUsedAt: null, createdAt: now, updatedAt: now });
      return id;
    },

    async deleteSavedMeal(id: string): Promise<void> {
      await db.savedMeals.delete(id);
    },

    /** "Guardar como habitual": a saved meal from a logged one (counts as one use). */
    async saveMealAsUsual(meal: Meal, name: string): Promise<string> {
      const now = nowIso();
      const id = newId();
      await db.savedMeals.add({
        id, name: name.trim(), type: meal.type, text: meal.text, kcal: meal.kcal, proteinG: meal.proteinG,
        uses: 1, lastUsedAt: now, createdAt: now, updatedAt: now,
      });
      return id;
    },

    /** One tap: logs the saved meal on `day` at `time` (null on past days) and counts the use. */
    async logSavedMeal(savedId: string, day: IsoDay, time: string | null): Promise<string> {
      return db.transaction('rw', db.savedMeals, db.meals, async () => {
        const saved = await db.savedMeals.get(savedId);
        if (!saved) throw new Error('La comida habitual ya no existe.');
        const now = nowIso();
        const id = newId();
        await db.meals.add({
          id, day, time, type: saved.type ?? defaultMealType(time ?? '13:00'), text: saved.text || saved.name, photo: null,
          kcal: saved.kcal, proteinG: saved.proteinG, createdAt: now, updatedAt: now,
        });
        await db.savedMeals.put({ ...saved, uses: saved.uses + 1, lastUsedAt: now });
        return id;
      });
    },

    /* ---------- Complete days and goals ---------- */

    async setDayComplete(day: IsoDay, complete: boolean): Promise<void> {
      await db.nutritionDays.put({ day, complete, updatedAt: nowIso() });
    },

    async getGoal(): Promise<NutritionGoal | undefined> {
      return db.nutritionSettings.get(GOAL_ID);
    },

    async saveGoal(draft: GoalDraft): Promise<void> {
      await db.nutritionSettings.put({ id: GOAL_ID, ...draft, paceG: draft.weightGoal === 'keep' ? 0 : draft.paceG, updatedAt: nowIso() });
    },
  };
}

export type NutritionRepository = ReturnType<typeof createNutritionRepository>;
export const nutritionRepo = createNutritionRepository(defaultDb);

/** Saved meals by use: most used first, then most recently used, then name. */
export function sortSavedMeals(list: SavedMeal[]): SavedMeal[] {
  return list.slice().sort((a, b) => b.uses - a.uses || (b.lastUsedAt ?? '').localeCompare(a.lastUsedAt ?? '') || a.name.localeCompare(b.name, 'es'));
}

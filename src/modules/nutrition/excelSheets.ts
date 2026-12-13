import type { BackupTables } from '../../data/backupFormat';
import type { SheetRows } from '../../services/excelExport';
import { MEAL_LABELS } from '../training/domain/media';
import { WEIGHT_GOAL_LABELS } from './domain/labels';
import type { NutritionDay, NutritionGoal, SavedMeal } from './domain/types';

/** MIS COMIDAS (one per saved meal), DÍAS COMPLETOS (one per marked day), OBJETIVOS (the goals row). Meals with kcal are in COMIDAS. */
export function nutritionSheets(tables: BackupTables): Record<string, SheetRows> {
  const saved = ((tables.savedMeals ?? []) as SavedMeal[]).slice().sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name));
  const days = ((tables.nutritionDays ?? []) as NutritionDay[]).slice().sort((a, b) => b.day.localeCompare(a.day));
  const goals = (tables.nutritionSettings ?? []) as NutritionGoal[];
  return {
    'MIS COMIDAS': saved.map((m) => ({
      Nombre: m.name, Tipo: m.type ? MEAL_LABELS[m.type] : null, Descripción: m.text, Kcal: m.kcal, 'Proteína (g)': m.proteinG,
      Usos: m.uses, 'Último uso': m.lastUsedAt, ID: m.id,
    })),
    'DÍAS COMPLETOS': days.map((d) => ({ Fecha: d.day, Completo: d.complete ? 'Sí' : 'No' })),
    OBJETIVOS: goals.map((g) => ({
      'Kcal al día': g.kcal, 'Proteína al día (g)': g.proteinG, 'Meta de peso': g.weightGoal ? WEIGHT_GOAL_LABELS[g.weightGoal] : null,
      'Ritmo (kg/semana)': g.weightGoal && g.weightGoal !== 'keep' ? g.paceG / 1000 : null, Actualizado: g.updatedAt,
    })),
  };
}

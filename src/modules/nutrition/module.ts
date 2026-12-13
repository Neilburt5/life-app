import type { ModuleData } from '../../data/modules';
import { nutritionSheets } from './excelSheets';
import { isNutritionDay, isNutritionGoal, isSavedMeal } from './domain/validation';

/** Nutrición (inside Entreno) in the global backup and the Excel export. Meal kcal travel with `meals`. */
export const nutritionModule: ModuleData = {
  id: 'nutrition',
  tables: [
    { name: 'savedMeals', key: 'id', label: 'Mis comidas', isValid: isSavedMeal },
    { name: 'nutritionDays', key: 'day', label: 'Días completos', isValid: isNutritionDay },
    { name: 'nutritionSettings', key: 'id', label: 'Objetivos de nutrición', isValid: isNutritionGoal },
  ],
  sheets: nutritionSheets,
};

import type { ModuleData } from '../../data/modules';
import { trainingSheets } from './excelSheets';
import { isMealRow, isProgressPhotoRow, mealFromBackup, mealToBackup, photoFromBackup, photoToBackup } from './domain/media';
import { isBodyWeight, isCustomExercise, isRoutine, isWorkout } from './domain/validation';

/** Entreno in the global backup and the Excel export. */
export const trainingModule: ModuleData = {
  id: 'training',
  tables: [
    { name: 'exercises', key: 'id', label: 'Ejercicios propios', isValid: isCustomExercise },
    { name: 'routines', key: 'id', label: 'Rutinas', isValid: isRoutine },
    { name: 'workouts', key: 'id', label: 'Entrenos', isValid: isWorkout },
    { name: 'bodyWeights', key: 'day', label: 'Peso corporal', isValid: isBodyWeight },
    { name: 'progressPhotos', key: 'id', label: 'Fotos de progreso', isValid: isProgressPhotoRow, toBackup: photoToBackup, fromBackup: photoFromBackup },
    { name: 'meals', key: 'id', label: 'Comidas', isValid: isMealRow, toBackup: mealToBackup, fromBackup: mealFromBackup },
  ],
  sheets: trainingSheets,
};

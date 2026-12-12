import type { ModuleData } from '../../data/modules';
import { isBodyWeight, isCustomExercise, isRoutine, isWorkout } from './domain/validation';

/** Entreno in the global backup. Excel sheets come with the rest of phase 3 (step 8). */
export const trainingModule: ModuleData = {
  id: 'training',
  tables: [
    { name: 'exercises', key: 'id', label: 'Ejercicios propios', isValid: isCustomExercise },
    { name: 'routines', key: 'id', label: 'Rutinas', isValid: isRoutine },
    { name: 'workouts', key: 'id', label: 'Entrenos', isValid: isWorkout },
    { name: 'bodyWeights', key: 'day', label: 'Peso corporal', isValid: isBodyWeight },
  ],
};

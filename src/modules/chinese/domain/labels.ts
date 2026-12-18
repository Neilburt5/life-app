import type { CardState, Direction, Grade } from './types';

export const DIRECTION_LABELS: Record<Direction, string> = { recognition: 'Hanzi → significado', production: 'Significado → hanzi', writing: 'Escribir el hanzi' };
export const STATE_LABELS: Record<CardState, string> = { new: 'Nueva', learning: 'Aprendiendo', review: 'Repaso', relearning: 'Reaprendiendo' };
export const GRADE_LABELS: Record<Grade, string> = { 1: 'Otra vez', 2: 'Difícil', 3: 'Bien', 4: 'Fácil' };

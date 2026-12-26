import type { Section } from '../../../shared/SectionHeader';

/** Sections of the Entreno tab; Progreso and Salud are rows of Entrenar on the iPhone (T91). */
export const trainingSections: Section[] = [
  { to: '/entreno', label: 'Entrenar' },
  { to: '/entreno/historial', label: 'Historial' },
  { to: '/entreno/progreso', label: 'Progreso', more: 'Peso corporal, fotos y cada ejercicio' },
  { to: '/entreno/comidas', label: 'Comidas' },
  { to: '/entreno/salud', label: 'Salud', more: 'Pasos, sueño y pulso en reposo' },
];

import type { Section } from '../../../shared/SectionHeader';

/** Sections of Chino; Estadísticas is a row of Estudiar on the iPhone (T91). */
export const chineseSections: Section[] = [
  { to: '/chino', label: 'Estudiar' },
  { to: '/chino/escribir', label: 'Escribir' },
  { to: '/chino/mazos', label: 'Mazos' },
  { to: '/chino/estadisticas', label: 'Estadísticas', more: 'Repasos de los últimos 30 días y de los próximos 7' },
];

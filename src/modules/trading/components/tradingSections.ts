import type { Section } from '../../../shared/SectionHeader';

/** Sections of Inversiones; on the iPhone Estadísticas and Importar are rows of Diario (T91). */
export const tradingSections: Section[] = [
  { to: '/inversiones', label: 'Diario' },
  { to: '/inversiones/estadisticas', label: 'Estadísticas', more: 'Resultado, R, setups y disciplina' },
  { to: '/inversiones/importar', label: 'Importar', more: 'Archivos del day-trader-skill' },
];

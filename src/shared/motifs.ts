/** The section backdrops' drawings (T86). */
export type Motif = 'today' | 'habits' | 'training' | 'ledger' | 'chinese' | 'trading' | 'plain';

/** Which section a route belongs to; Más and Ajustes keep the mesh without a drawing. */
export function motifForPath(path: string): Motif {
  const first = path.split('/')[1] ?? '';
  switch (first) {
    case '':
    case 'semana':
      return 'today';
    case 'habitos':
      return 'habits';
    case 'entreno':
      return 'training';
    case 'finanzas':
      return 'ledger';
    case 'chino':
      return 'chinese';
    case 'inversiones':
      return 'trading';
    default:
      return 'plain';
  }
}

import { describe, expect, it } from 'vitest';
import { motifForPath } from '../../src/shared/motifs';

describe('motifForPath', () => {
  it('gives each section its drawing', () => {
    expect(motifForPath('/')).toBe('today');
    expect(motifForPath('/semana')).toBe('today');
    expect(motifForPath('/habitos/abc/editar')).toBe('habits');
    expect(motifForPath('/entreno/en-curso')).toBe('training');
    expect(motifForPath('/finanzas/patrimonio')).toBe('ledger');
    expect(motifForPath('/chino/estudiar')).toBe('chinese');
    expect(motifForPath('/inversiones')).toBe('trading');
  });

  it('keeps Más and Ajustes plain', () => {
    expect(motifForPath('/mas')).toBe('plain');
    expect(motifForPath('/ajustes')).toBe('plain');
  });
});

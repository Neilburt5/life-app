import { describe, expect, it } from 'vitest';
import { financeSheets } from '../../src/modules/finance/excelSheets';
import { account, investment, sub, tx } from './factories';

describe('financeSheets', () => {
  it('builds one row per record with euros as numbers', () => {
    const a1 = account({ id: 'a1', name: 'BBVA', openingBalance: 10000 });
    const sheets = financeSheets({
      financeAccounts: [a1],
      financeTransactions: [tx({ amount: 1250, accountId: 'a1' }), tx({ type: 'income', amount: 5000, accountId: 'a1', category: 'salary', date: '2026-12-02' })],
      financeSubscriptions: [sub({ amount: 12000, period: 'yearly' })],
      financeInvestments: [investment({ invested: 1000, value: 1250 })],
    });
    expect(Object.keys(sheets)).toEqual(['MOVIMIENTOS', 'CUENTAS', 'SUSCRIPCIONES', 'INVERSIONES']);
    expect(sheets.MOVIMIENTOS[0]).toMatchObject({ Fecha: '2026-12-02', Tipo: 'Ingreso', Importe: 50, 'Importe con signo': 50 });
    expect(sheets.MOVIMIENTOS[1]).toMatchObject({ Tipo: 'Gasto', Categoría: 'Supermercado', 'Importe con signo': -12.5, Cuenta: 'BBVA' });
    expect(sheets.CUENTAS[0]).toMatchObject({ 'Saldo actual': 137.5 });
    expect(sheets.SUSCRIPCIONES[0]).toMatchObject({ 'Equivalente mensual': 10 });
    expect(sheets.INVERSIONES[0]).toMatchObject({ Ganancia: 2.5, 'Rentabilidad %': 25 });
  });

  it('works with an empty backup', () => {
    expect(financeSheets({}).MOVIMIENTOS).toEqual([]);
  });
});

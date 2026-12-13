import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildBackup, parseBackup } from '../../src/data/backupFormat';
import { exportTables, importTables } from '../../src/data/backupStore';
import { LifeDatabase } from '../../src/data/db';
import { allTableSpecs, MODULES } from '../../src/data/modules';
import { buildSheets } from '../../src/services/excelExport';
import { createTradingRepository, type TradingRepository } from '../../src/modules/trading/data/repository';
import { parseSkillFile, type FillDraft, type PlanDraft } from '../../src/modules/trading/domain/skillFiles';
import { brokerJson, planJson, timemachineJson } from './fixtures';

let repo: TradingRepository;
let counter = 0;
const freshDb = () => new LifeDatabase(`trading-test-${++counter}-${Math.random()}`);
const clock = () => new Date('2026-12-13T10:00:00.000Z');

const fills = (): FillDraft[] => {
  const r = parseSkillFile(brokerJson());
  if (!r.ok || r.file.kind !== 'broker') throw new Error('broker');
  return r.file.fills;
};
const planOf = (text: string): PlanDraft => {
  const r = parseSkillFile(text);
  if (!r.ok || r.file.kind !== 'plan') throw new Error('plan');
  return r.file.plan;
};

beforeEach(() => {
  repo = createTradingRepository(freshDb(), clock);
});

describe('trading repository', () => {
  it('imports fills once per account', async () => {
    expect(await repo.importFills(fills(), 'paper')).toEqual({ added: 6, existing: 0 });
    expect(await repo.importFills(fills(), 'paper')).toEqual({ added: 0, existing: 6 });
    expect(await repo.importFills(fills().slice(0, 2), 'real')).toEqual({ added: 2, existing: 0 });
    expect(await repo.db.tradeFills.where('account').equals('paper').count()).toBe(6);
    expect((await repo.db.tradeFills.toArray())[0].importedAt).toBe('2026-12-13T10:00:00.000Z');
    expect(await repo.clearAccount('real')).toBe(2);
    expect(await repo.db.tradeFills.count()).toBe(6);
  });

  it('merges a plan with its Time Machine odds in either order', async () => {
    expect(await repo.importPlan(planOf(timemachineJson))).toBe('added');
    expect(await repo.importPlan(planOf(planJson))).toBe('updated');
    const all = await repo.db.tradePlans.toArray();
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ id: '2026-10-19|TSLA|buy|10:15 AM', odds: { pTarget: 0.31 } });
  });

  it('round-trips through the backup and fills the Excel sheets', async () => {
    await repo.importFills(fills(), 'paper');
    await repo.importPlan(planOf(timemachineJson));
    const specs = allTableSpecs();
    const text = JSON.stringify(buildBackup(await exportTables(repo.db, specs), new Date()));
    const parsed = parseBackup(text, specs);
    if (!parsed.ok) throw new Error(parsed.error);
    const other = freshDb();
    const result = await importTables(other, specs, parsed.tables);
    expect(await other.tradeFills.count()).toBe(6);
    expect(await other.tradePlans.count()).toBe(1);
    expect(result).toBeTruthy();

    const sheets = buildSheets(parsed.tables, MODULES, new Date('2026-12-13T10:00:00'));
    expect(sheets.EJECUCIONES).toHaveLength(6);
    expect(sheets.PLANES[0]).toMatchObject({ Símbolo: 'TSLA', 'Prob. objetivo': 0.31 });
    expect(sheets.OPERACIONES.map((r) => [r.Símbolo, r['Resultado USD'], r.R])).toEqual([
      ['TSLA', 46.72, 0.99], ['AAPL', -24, null], ['MSFT', null, null],
    ]);
  });

  it('rejects broken rows in a backup', () => {
    const text = JSON.stringify({ app: 'life-app', schemaVersion: 7, exportedAt: 'x', tables: { tradeFills: [{ id: 'x', account: 'demo' }] } });
    expect(parseBackup(text, allTableSpecs())).toMatchObject({ ok: false });
  });
});

describe('link with Finanzas', () => {
  it('creates and then updates the real account in Patrimonio', async () => {
    const first = await repo.syncFinance({ investedCents: 500000, pnlUsdCents: 10000, eurPerUsd: 0.9, today: '2026-12-13' });
    expect(first).toMatchObject({ id: 'trading-real', name: 'Trading (real)', kind: 'stock', invested: 500000, value: 509000, valuedOn: '2026-12-13' });
    expect(await repo.lastRate()).toBe(0.9);
    await repo.db.financeInvestments.update('trading-real', { invested: 600000, name: 'Mi bróker' });
    const second = await repo.syncFinance({ investedCents: null, pnlUsdCents: -5000, eurPerUsd: 0.95, today: '2026-12-14' });
    expect(second).toMatchObject({ name: 'Mi bróker', invested: 600000, value: 595250, createdAt: first.createdAt });
    expect(await repo.db.financeInvestments.count()).toBe(1);
  });
});

import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildBackup, parseBackup } from '../../src/data/backupFormat';
import { exportTables, importTables } from '../../src/data/backupStore';
import { LifeDatabase } from '../../src/data/db';
import { allTableSpecs, MODULES } from '../../src/data/modules';
import { buildSheets } from '../../src/services/excelExport';
import { createTradingRepository, type TradingRepository } from '../../src/modules/trading/data/repository';
import { parseSkillFile, type FillDraft, type PlanDraft } from '../../src/modules/trading/domain/skillFiles';
import { fillFromBackup, isFill, isTradeDecision, isTradeLimits, isTradeNote, isTradePortfolio } from '../../src/modules/trading/domain/validation';
import { DEFAULT_LIMITS, type TradeDecision } from '../../src/modules/trading/domain/types';
import { validateManualTrade, type ManualTradeDraft } from '../../src/modules/trading/domain/manual';
import { buildTrades } from '../../src/modules/trading/domain/trades';
import { brokerJson, fill, planJson, timemachineJson } from './fixtures';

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

  it('imports decisions once, counts the events, and clears them with the account', async () => {
    const r = parseSkillFile(brokerJson());
    if (!r.ok || r.file.kind !== 'broker') throw new Error('broker');
    expect(await repo.importDecisions(r.file.decisions, 'paper')).toEqual({ added: 3, events: 1 });
    expect(await repo.importDecisions(r.file.decisions, 'paper')).toEqual({ added: 0, events: 0 });
    await repo.importFills(r.file.fills, 'paper');
    await repo.clearAccount('paper');
    expect(await repo.db.tradeDecisions.count()).toBe(0);
  });

  it('keeps only the last portfolio of each account and remembers the rate', async () => {
    await repo.importPortfolio({ cashCents: 100, positions: [] }, 'real', 0.9);
    await repo.importPortfolio({ cashCents: 200, positions: [{ symbol: 'A', shares: 1, costCents: 50 }] }, 'real', 0.93);
    await repo.importPortfolio({ cashCents: 999, positions: [] }, 'paper', 0.93);
    expect(await repo.db.tradePortfolios.get('real')).toMatchObject({ cashCents: 200, eurPerUsd: 0.93 });
    expect(await repo.db.tradePortfolios.count()).toBe(2);
    expect(await repo.lastRate()).toBe(0.93);
  });

  it('stores the rate typed at import on each new fill', async () => {
    await repo.importFills(fills().slice(0, 1), 'real', 0.92);
    expect(await repo.db.tradeFills.toArray()).toMatchObject([{ source: 'skill', eurPerUsd: 0.92 }]);
    expect(await repo.lastRate()).toBe(0.92);
  });

  it('reads fills from backups older than v10 as from the skill, without rate', () => {
    const old: Record<string, unknown> = { ...fill({}) };
    delete old.source;
    delete old.eurPerUsd;
    expect(isFill(old)).toBe(true);
    expect(fillFromBackup(old)).toMatchObject({ source: 'skill', eurPerUsd: null });
    expect(isFill({ ...old, source: 'broker' })).toBe(false);
    expect(isFill({ ...old, eurPerUsd: 0 })).toBe(false);
  });

  it('upgrades fills stored by v7–v9', async () => {
    const name = `trading-old-${Math.random()}`;
    const old = new Dexie(name);
    old.version(7).stores({ meta: 'key', tradeFills: 'id, account, day', tradePlans: 'id, day' });
    const row: Record<string, unknown> = { ...fill({ id: 'f-old' }) };
    delete row.source;
    delete row.eurPerUsd;
    await old.table('tradeFills').add(row);
    old.close();
    const upgraded = new LifeDatabase(name);
    expect(await upgraded.tradeFills.get('f-old')).toMatchObject({ source: 'skill', eurPerUsd: null });
    upgraded.close();
  });

  it('validates the new v10 rows', () => {
    const decision: TradeDecision = {
      id: 'd', account: 'paper', day: '2026-10-19', at: '2026-10-19T10:15:00-04:00', status: 'failed', symbol: 'TSLA', side: 'buy', qty: 8,
      maxLossCents: null, stopCents: null, text: 'BUY 8 TSLA', importedAt: 'x',
    };
    expect(isTradeDecision(decision)).toBe(true);
    expect(isTradeDecision({ ...decision, status: 'filled' })).toBe(false);
    expect(isTradeNote({ tradeId: 't', note: '', setup: 'orb', eurPerUsd: null, maxLossCents: null, updatedAt: 'x' })).toBe(true);
    expect(isTradeNote({ tradeId: 't', note: '', setup: '', eurPerUsd: 150, maxLossCents: null, updatedAt: 'x' })).toBe(false);
    expect(isTradePortfolio({ account: 'real', cashCents: -500, positions: [{ symbol: 'TSLA', shares: 1.5, costCents: 54630 }], eurPerUsd: 0.92, importedAt: 'x' })).toBe(true);
    expect(isTradePortfolio({ account: 'real', cashCents: 0, positions: [{ symbol: '', shares: 1, costCents: 1 }], eurPerUsd: 0.92, importedAt: 'x' })).toBe(false);
    expect(isTradeLimits({ ...DEFAULT_LIMITS, updatedAt: 'x' })).toBe(true);
    expect(isTradeLimits({ ...DEFAULT_LIMITS, noEntriesBefore: '16:00', updatedAt: 'x' })).toBe(false);
  });

  it('exports events, the portfolio and the owner notes to Excel', async () => {
    await repo.importFills(fills(), 'paper', 0.9);
    const first = (await repo.db.tradeFills.orderBy('id').toArray()).find((f) => f.symbol === 'TSLA' && f.side === 'buy')!;
    const tables = await exportTables(repo.db, allTableSpecs());
    tables.tradeNotes = [{ tradeId: first.id, note: 'Entré tarde', setup: 'bandera', eurPerUsd: 0.95, maxLossCents: null, updatedAt: 'x' }];
    tables.tradeDecisions = [
      { id: 'a', account: 'paper', day: '2026-10-19', at: '2026-10-19T10:14:00-04:00', status: 'approved', symbol: 'TSLA', side: 'buy', qty: 8, maxLossCents: 4704, stopCents: 35832, text: 'BUY 8 TSLA', importedAt: 'x' },
      { id: 'b', account: 'paper', day: '2026-10-19', at: '2026-10-19T11:00:00-04:00', status: 'failed', symbol: 'AAPL', side: 'buy', qty: 2, maxLossCents: null, stopCents: null, text: 'BUY 2 AAPL', importedAt: 'x' },
    ];
    tables.tradePortfolios = [{ account: 'real', cashCents: 50000, positions: [{ symbol: 'MSFT', shares: 2, costCents: 84000 }], eurPerUsd: 0.92, importedAt: '2026-12-13T10:00:00.000Z' }];
    const sheets = buildSheets(tables, MODULES, new Date('2026-12-13T10:00:00'));
    expect(sheets.EVENTOS).toEqual([expect.objectContaining({ Cuenta: 'Paper', Estado: 'Fallida', Símbolo: 'AAPL', Orden: 'BUY 2 AAPL' })]);
    expect(sheets.CARTERA.map((r) => [r.Concepto, r['Coste USD']])).toEqual([['Efectivo', 500], ['MSFT', 840]]);
    expect(sheets.OPERACIONES[0]).toMatchObject({ Símbolo: 'TSLA', Setup: 'bandera', 'Cambio EUR/USD': 0.95, 'Resultado EUR': 44.38, Nota: 'Entré tarde', Origen: 'Skill' });
    expect(sheets.OPERACIONES[1]).toMatchObject({ 'Cambio EUR/USD': 0.9, Nota: null });
  });

  it('adds a manual trade in Madrid time, with its note; closes and deletes it', async () => {
    const draft: ManualTradeDraft = {
      account: 'real', symbol: 'AMD', qty: 2, entryDay: '2026-12-11', entryTime: '16:00', entryCents: 12000, exit: null, eurPerUsd: 0.93,
    };
    const id = await repo.addManualTrade(draft, { note: 'Fuera de la skill', setup: 'bandera', maxLossCents: 400 }, 'k1');
    expect(id).toBe('manual|k1|in');
    expect(await repo.db.tradeFills.get(id)).toMatchObject({ at: '2026-12-11T10:00:00-05:00', day: '2026-12-11', source: 'manual', eurPerUsd: 0.93 });
    await repo.closeManualTrade(id, { at: '2026-12-11T11:00:00-05:00', day: '2026-12-11', priceCents: 12300 });
    const [t] = buildTrades(await repo.db.tradeFills.toArray(), [], { notes: await repo.db.tradeNotes.toArray() }).trades;
    expect(t).toMatchObject({ pnlCents: 600, maxLossCents: 400, r: 1.5, setup: 'bandera', source: 'manual', eurPerUsd: 0.93 });
    await repo.deleteManualTrade(t.fillIds, t.id);
    expect(await repo.db.tradeFills.count()).toBe(0);
    expect(await repo.db.tradeNotes.count()).toBe(0);
  });

  it('never deletes imported fills as a manual trade; an empty note is removed', async () => {
    await repo.importFills(fills().slice(0, 1), 'paper');
    const f = (await repo.db.tradeFills.toArray())[0];
    await expect(repo.deleteManualTrade([f.id], f.id)).rejects.toThrow();
    await repo.saveNote(f.id, { note: ' ok ', setup: '', eurPerUsd: null, maxLossCents: null });
    expect((await repo.db.tradeNotes.get(f.id))?.note).toBe('ok');
    await repo.saveNote(f.id, { note: ' ', setup: '', eurPerUsd: null, maxLossCents: null });
    expect(await repo.db.tradeNotes.get(f.id)).toBeUndefined();
  });

  it('checks a manual trade before saving it', () => {
    const ok: ManualTradeDraft = { account: 'paper', symbol: 'TSLA', qty: 1, entryDay: '2026-12-11', entryTime: '16:00', entryCents: 100, exit: { day: '2026-12-11', time: '17:00', priceCents: 110 }, eurPerUsd: null };
    expect(validateManualTrade(ok)).toEqual([]);
    expect(validateManualTrade({ ...ok, symbol: '' })).toEqual(['Escribe el símbolo, por ejemplo TSLA.']);
    expect(validateManualTrade({ ...ok, exit: { day: '2026-12-11', time: '15:00', priceCents: 110 } })).toEqual(['La salida tiene que ser después de la entrada.']);
    expect(validateManualTrade({ ...ok, qty: NaN, entryCents: 0 })).toHaveLength(2);
  });

  it('rejects broken rows in a backup', () => {
    const text = JSON.stringify({ app: 'life-app', schemaVersion: 7, exportedAt: 'x', tables: { tradeFills: [{ id: 'x', account: 'demo' }] } });
    expect(parseBackup(text, allTableSpecs())).toMatchObject({ ok: false });
  });
});

describe('link with Finanzas from the real portfolio', () => {
  it('uses cash + shares at cost × the import rate; later real imports update it, paper never', async () => {
    await repo.importPortfolio({ cashCents: 50000, positions: [{ symbol: 'MSFT', shares: 2, costCents: 84000 }] }, 'real', 0.9, '2026-12-13');
    expect(await repo.db.financeInvestments.count()).toBe(0); // adding it stays the owner's choice
    const inv = await repo.syncFinance({ investedCents: 120000, pnlUsdCents: 999, eurPerUsd: 0.5, today: '2026-12-13' });
    expect(inv).toMatchObject({ id: 'trading-real', invested: 120000, value: 120600 }); // 1340 $ × 0.9
    expect(await repo.lastRate()).toBe(0.9); // the typed 0.5 is not used with a portfolio
    await repo.importPortfolio({ cashCents: 140000, positions: [] }, 'real', 0.95, '2026-12-14');
    expect(await repo.db.financeInvestments.get('trading-real')).toMatchObject({ invested: 120000, value: 133000, valuedOn: '2026-12-14' });
    await repo.importPortfolio({ cashCents: 1, positions: [] }, 'paper', 0.95, '2026-12-15');
    expect((await repo.db.financeInvestments.get('trading-real'))?.value).toBe(133000);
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

import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildBackup, parseBackup } from '../../src/data/backupFormat';
import { exportTables, importTables } from '../../src/data/backupStore';
import { LifeDatabase } from '../../src/data/db';
import { allTableSpecs } from '../../src/data/modules';
import { createRepository, type Repository } from '../../src/modules/finance/data/repository';
import { parseFinanceTrackerBackup } from '../../src/modules/finance/domain/legacyBackup';

let repo: Repository;
let counter = 0;
const freshDb = () => new LifeDatabase(`finance-test-${++counter}-${Math.random()}`);

beforeEach(() => {
  repo = createRepository(freshDb());
});

describe('finance repository', () => {
  it('creates a default account only once', async () => {
    await repo.ensureDefaultAccount();
    await repo.ensureDefaultAccount();
    expect(await repo.db.financeAccounts.count()).toBe(1);
  });

  it('saves and edits a transaction, clearing fields that do not apply', async () => {
    await repo.ensureDefaultAccount();
    const [acc] = await repo.db.financeAccounts.toArray();
    const id = await repo.saveTransaction({ type: 'expense', amount: 500, date: '2026-12-09', accountId: acc.id, toAccountId: 'x', category: 'groceries', note: '  pan ' });
    let t = await repo.db.financeTransactions.get(id);
    expect(t).toMatchObject({ toAccountId: null, note: 'pan', subscriptionId: null });
    await repo.saveTransaction({ id, type: 'income', amount: 700, date: '2026-12-09', accountId: acc.id, toAccountId: null, category: 'salary', note: '' });
    t = await repo.db.financeTransactions.get(id);
    expect(t).toMatchObject({ type: 'income', amount: 700, category: 'salary' });
    expect(await repo.db.financeTransactions.count()).toBe(1);
  });

  it('records a subscription charge and advances the date keeping the billing day', async () => {
    await repo.ensureDefaultAccount();
    const [acc] = await repo.db.financeAccounts.toArray();
    const subId = await repo.saveSubscription({ name: 'Gym', amount: 3500, period: 'monthly', nextCharge: '2026-01-31', category: 'sport', accountId: acc.id, active: true });
    await repo.recordCharge(subId);
    await repo.recordCharge(subId);
    const txs = await repo.db.financeTransactions.toArray();
    expect(txs.map((t) => t.date).sort()).toEqual(['2026-01-31', '2026-02-28']);
    expect(txs.every((t) => t.subscriptionId === subId && t.amount === 3500 && t.category === 'sport')).toBe(true);
    expect((await repo.db.financeSubscriptions.get(subId))?.nextCharge).toBe('2026-03-31');
  });

  it('archives accounts that have movements and deletes empty ones', async () => {
    const used = await repo.saveAccount({ name: 'A', kind: 'checking', openingBalance: 0, archived: false });
    const empty = await repo.saveAccount({ name: 'B', kind: 'cash', openingBalance: 0, archived: false });
    await repo.saveTransaction({ type: 'expense', amount: 1, date: '2026-12-09', accountId: used, toAccountId: null, category: 'groceries', note: '' });
    expect(await repo.deleteOrArchiveAccount(used)).toBe('archived');
    expect(await repo.deleteOrArchiveAccount(empty)).toBe('deleted');
    expect((await repo.db.financeAccounts.get(used))?.archived).toBe(true);
    expect(await repo.db.financeAccounts.get(empty)).toBeUndefined();
  });
});

describe('Apple Pay import', () => {
  it('imports once, remembers merchant categories and never duplicates', async () => {
    await repo.ensureDefaultAccount();
    const [acc] = await repo.db.financeAccounts.toArray();
    const items = [
      { key: 'l1', date: '2026-12-09', amount: 1250, merchant: 'MERCADONA', card: 'Visa', category: 'groceries' },
      { key: 'l2', date: '2026-12-09', amount: 300, merchant: 'Bar Pepe', card: '', category: 'leisure' },
    ];
    expect(await repo.importApplePay(items, acc.id)).toBe(2);
    expect(await repo.importApplePay(items, acc.id)).toBe(0);
    expect(await repo.importedKeys(['l1', 'l2', 'l3'])).toEqual(new Set(['l1', 'l2']));
    const txs = await repo.db.financeTransactions.toArray();
    expect(txs.find((t) => t.importKey === 'l1')).toMatchObject({ type: 'expense', note: 'Mercadona', category: 'groceries', accountId: acc.id });
    expect((await repo.merchantRules()).get('bar pepe')).toBe('leisure');
  });
});

// A real-shaped Mis Finanzas backup (finance-tracker schemaVersion 2).
const legacyV2 = {
  app: 'finance-tracker',
  schemaVersion: 2,
  exportedAt: '2026-12-10T10:00:00.000Z',
  accounts: [{ id: 'a1', name: 'BBVA', kind: 'checking', openingBalance: 120000, archived: false, createdAt: '2026-01-01T00:00:00Z' }],
  transactions: [
    { id: 't1', type: 'expense', amount: 1250, date: '2026-12-09', accountId: 'a1', toAccountId: null, category: 'groceries', note: 'Mercadona', subscriptionId: null, importKey: '2026-12-09|12,50 €|MERCADONA|Visa', createdAt: '2026-12-09T10:00:00Z', updatedAt: '2026-12-09T10:00:00Z' },
    { id: 't2', type: 'income', amount: 200000, date: '2026-12-01', accountId: 'a1', toAccountId: null, category: 'salary', note: '', subscriptionId: null, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z' },
  ],
  subscriptions: [{ id: 's1', name: 'Netflix', amount: 1299, period: 'monthly', nextCharge: '2026-12-15', billingDay: 15, category: 'subscriptions', accountId: 'a1', active: true, createdAt: 'x', updatedAt: 'x' }],
  investments: [{ id: 'i1', name: 'MSCI World', kind: 'etf', invested: 100000, value: 112000, note: '', valuedOn: '2026-12-01', createdAt: 'x', updatedAt: 'x' }],
  merchantRules: [{ merchant: 'mercadona', category: 'groceries', updatedAt: 'x' }],
};

describe('import from Mis Finanzas', () => {
  it('imports a v2 backup whole, merchant rules and Apple Pay keys included', async () => {
    const parsed = parseFinanceTrackerBackup(JSON.stringify(legacyV2));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(await repo.importFinanceTrackerBackup(parsed.data)).toEqual({ added: 5, skipped: 0 });
    expect(await repo.db.financeTransactions.get('t1')).toEqual(legacyV2.transactions[0]);
    expect(await repo.importedKeys([legacyV2.transactions[0].importKey!])).toEqual(new Set([legacyV2.transactions[0].importKey]));
    expect((await repo.merchantRules()).get('mercadona')).toBe('groceries');
  });

  it('is idempotent and never overwrites local changes', async () => {
    const parsed = parseFinanceTrackerBackup(JSON.stringify(legacyV2));
    if (!parsed.ok) throw new Error(parsed.error);
    await repo.importFinanceTrackerBackup(parsed.data);
    await repo.db.financeAccounts.update('a1', { name: 'BBVA nómina' });
    expect(await repo.importFinanceTrackerBackup(parsed.data)).toEqual({ added: 0, skipped: 5 });
    expect((await repo.db.financeAccounts.get('a1'))?.name).toBe('BBVA nómina');
  });

  it('reads v1 backups without merchant rules', async () => {
    const { merchantRules: _omit, ...v1 } = { ...legacyV2, schemaVersion: 1 };
    void _omit;
    const parsed = parseFinanceTrackerBackup(JSON.stringify(v1));
    expect(parsed.ok && parsed.data.merchantRules).toEqual([]);
  });

  it('rejects broken or foreign files', () => {
    expect(parseFinanceTrackerBackup('nope').ok).toBe(false);
    expect(parseFinanceTrackerBackup('{"app":"life-app","schemaVersion":1}').ok).toBe(false);
    expect(parseFinanceTrackerBackup(JSON.stringify({ ...legacyV2, schemaVersion: 3 })).ok).toBe(false);
    expect(parseFinanceTrackerBackup(JSON.stringify({ ...legacyV2, accounts: [{ id: 1 }] })).ok).toBe(false);
  });
});

describe('global backup with finance', () => {
  it('round-trips every finance table through the life-app backup', async () => {
    const parsed = parseFinanceTrackerBackup(JSON.stringify(legacyV2));
    if (!parsed.ok) throw new Error(parsed.error);
    await repo.importFinanceTrackerBackup(parsed.data);

    const text = JSON.stringify(buildBackup(await exportTables(repo.db, allTableSpecs())));
    const back = parseBackup(text, allTableSpecs());
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    const other = freshDb();
    expect(await importTables(other, allTableSpecs(), back.tables)).toEqual({ added: 6, skipped: 0 });
    expect(await other.financeMerchantRules.get('mercadona')).toEqual(legacyV2.merchantRules[0]);
    expect(await importTables(other, allTableSpecs(), back.tables)).toEqual({ added: 0, skipped: 6 });
  });
});

describe('schema upgrade', () => {
  it('opens a v1 life-app database and keeps its meta', async () => {
    const name = `upgrade-${++counter}`;
    const v1 = new Dexie(name);
    v1.version(1).stores({ meta: 'key' });
    await v1.table('meta').put({ key: 'lastBackup', value: '2026-12-12T10:00:00.000Z' });
    v1.close();
    const upgraded = new LifeDatabase(name);
    expect(await upgraded.meta.get('lastBackup')).toMatchObject({ value: '2026-12-12T10:00:00.000Z' });
    expect(await upgraded.financeAccounts.count()).toBe(0);
  });
});

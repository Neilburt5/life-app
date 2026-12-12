import { normalizeMerchant, prettyMerchant, type ApplePayItem } from '../domain/applePay';
import { nextChargeAfter } from '../domain/subscriptions';
import type { Account, Investment, IsoDay, Subscription } from '../domain/types';
import type { LegacyBackupData } from '../domain/legacyBackup';
import type { TransactionDraft } from '../domain/validation';
import { type LifeDatabase, db as defaultDb } from '../../../data/db';

const billingDayOf = (sub: Subscription) => sub.billingDay ?? Number(sub.nextCharge.slice(8, 10));
const newId = () => crypto.randomUUID();
const nowIso = () => new Date().toISOString();

/** All persistence goes through here. Created with a db so tests can use a fresh one. */
export function createRepository(db: LifeDatabase) {
  return {
    db,

    // ---------- Accounts ----------
    async ensureDefaultAccount(): Promise<void> {
      await db.transaction('rw', db.financeAccounts, async () => {
        if ((await db.financeAccounts.count()) === 0) {
          await db.financeAccounts.add({
            id: newId(),
            name: 'Cuenta corriente',
            kind: 'checking',
            openingBalance: 0,
            archived: false,
            createdAt: nowIso(),
          });
        }
      });
    },

    async saveAccount(input: Omit<Account, 'id' | 'createdAt'> & { id?: string }): Promise<string> {
      if (input.id) {
        const existing = await db.financeAccounts.get(input.id);
        if (!existing) throw new Error('La cuenta ya no existe.');
        await db.financeAccounts.put({ ...existing, ...input, id: existing.id });
        return existing.id;
      }
      const id = newId();
      await db.financeAccounts.add({ ...input, id, createdAt: nowIso() });
      return id;
    },

    /** Accounts with movements are archived instead of deleted, so balances never break. */
    async deleteOrArchiveAccount(id: string): Promise<'deleted' | 'archived'> {
      return db.transaction('rw', db.financeAccounts, db.financeTransactions, db.financeSubscriptions, async () => {
        const used =
          (await db.financeTransactions.where('accountId').equals(id).count()) +
          (await db.financeTransactions.where('toAccountId').equals(id).count()) +
          (await db.financeSubscriptions.filter((s) => s.accountId === id).count());
        if (used > 0) {
          await db.financeAccounts.update(id, { archived: true });
          return 'archived';
        }
        await db.financeAccounts.delete(id);
        return 'deleted';
      });
    },

    // ---------- Transactions ----------
    async saveTransaction(draft: TransactionDraft & { id?: string; subscriptionId?: string | null }): Promise<string> {
      const clean = {
        type: draft.type,
        amount: draft.amount,
        date: draft.date,
        accountId: draft.accountId,
        toAccountId: draft.type === 'transfer' ? draft.toAccountId : null,
        category: draft.type === 'transfer' ? null : draft.category,
        note: draft.note.trim(),
      };
      if (draft.id) {
        const existing = await db.financeTransactions.get(draft.id);
        if (!existing) throw new Error('El movimiento ya no existe.');
        await db.financeTransactions.put({ ...existing, ...clean, updatedAt: nowIso() });
        return existing.id;
      }
      const id = newId();
      const now = nowIso();
      await db.financeTransactions.add({
        ...clean,
        id,
        subscriptionId: draft.subscriptionId ?? null,
        createdAt: now,
        updatedAt: now,
      });
      return id;
    },

    async deleteTransaction(id: string): Promise<void> {
      await db.financeTransactions.delete(id);
    },

    // ---------- Subscriptions ----------
    async saveSubscription(input: Omit<Subscription, 'id' | 'createdAt' | 'updatedAt' | 'billingDay'> & { id?: string }): Promise<string> {
      const now = nowIso();
      const withDay = { ...input, billingDay: Number(input.nextCharge.slice(8, 10)) };
      if (input.id) {
        const existing = await db.financeSubscriptions.get(input.id);
        if (!existing) throw new Error('La suscripción ya no existe.');
        await db.financeSubscriptions.put({ ...existing, ...withDay, id: existing.id, updatedAt: now });
        return existing.id;
      }
      const id = newId();
      await db.financeSubscriptions.add({ ...withDay, id, createdAt: now, updatedAt: now });
      return id;
    },

    async deleteSubscription(id: string): Promise<void> {
      await db.financeSubscriptions.delete(id);
    },

    /**
     * Records the charge due on `nextCharge` as an expense and moves the
     * subscription to its following charge, in one transaction.
     */
    async recordCharge(subscriptionId: string, chargedOn?: IsoDay): Promise<string> {
      return db.transaction('rw', db.financeSubscriptions, db.financeTransactions, async () => {
        const sub = await db.financeSubscriptions.get(subscriptionId);
        if (!sub) throw new Error('La suscripción ya no existe.');
        const now = nowIso();
        const txId = newId();
        await db.financeTransactions.add({
          id: txId,
          type: 'expense',
          amount: sub.amount,
          date: chargedOn ?? sub.nextCharge,
          accountId: sub.accountId,
          toAccountId: null,
          category: sub.category,
          note: sub.name,
          subscriptionId: sub.id,
          createdAt: now,
          updatedAt: now,
        });
        await db.financeSubscriptions.update(sub.id, {
          nextCharge: nextChargeAfter(sub.nextCharge, sub.period, billingDayOf(sub)),
          updatedAt: now,
        });
        return txId;
      });
    },

    /** Moves the subscription to the following charge without recording a movement. */
    async skipCharge(subscriptionId: string): Promise<void> {
      const sub = await db.financeSubscriptions.get(subscriptionId);
      if (!sub) return;
      await db.financeSubscriptions.update(sub.id, {
        nextCharge: nextChargeAfter(sub.nextCharge, sub.period, billingDayOf(sub)),
        updatedAt: nowIso(),
      });
    },

    // ---------- Investments ----------
    async saveInvestment(input: Omit<Investment, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<string> {
      const now = nowIso();
      if (input.id) {
        const existing = await db.financeInvestments.get(input.id);
        if (!existing) throw new Error('La inversión ya no existe.');
        await db.financeInvestments.put({ ...existing, ...input, id: existing.id, updatedAt: now });
        return existing.id;
      }
      const id = newId();
      await db.financeInvestments.add({ ...input, id, createdAt: now, updatedAt: now });
      return id;
    },

    async deleteInvestment(id: string): Promise<void> {
      await db.financeInvestments.delete(id);
    },

    // ---------- Apple Pay import ----------
    async merchantRules(): Promise<Map<string, string>> {
      const rules = await db.financeMerchantRules.toArray();
      return new Map(rules.map((r) => [r.merchant, r.category]));
    },

    /** Keys of the given payments that are already in the database. */
    async importedKeys(keys: string[]): Promise<Set<string>> {
      if (keys.length === 0) return new Set();
      const found = await db.financeTransactions.where('importKey').anyOf(keys).toArray();
      return new Set(found.map((t) => t.importKey!).filter(Boolean));
    },

    /**
     * Adds the payments as expenses (skipping any already imported) and remembers
     * each merchant's category for next time. All in one transaction.
     */
    async importApplePay(items: (ApplePayItem & { category: string })[], accountId: string): Promise<number> {
      return db.transaction('rw', db.financeTransactions, db.financeMerchantRules, async () => {
        const already = new Set(
          (await db.financeTransactions.where('importKey').anyOf(items.map((i) => i.key)).toArray()).map((t) => t.importKey),
        );
        const now = nowIso();
        let added = 0;
        for (const item of items) {
          if (already.has(item.key)) continue;
          await db.financeTransactions.add({
            id: newId(),
            type: 'expense',
            amount: item.amount,
            date: item.date,
            accountId,
            toAccountId: null,
            category: item.category,
            note: prettyMerchant(item.merchant),
            subscriptionId: null,
            importKey: item.key,
            createdAt: now,
            updatedAt: now,
          });
          await db.financeMerchantRules.put({ merchant: normalizeMerchant(item.merchant), category: item.category, updatedAt: now });
          added += 1;
        }
        return added;
      });
    },

    // ---------- Import from the old Mis Finanzas app ----------
    /** Adds records whose id is not on this device yet. Never overwrites existing data. */
    async importFinanceTrackerBackup(data: LegacyBackupData): Promise<{ added: number; skipped: number }> {
      return db.transaction('rw', [db.financeAccounts, db.financeTransactions, db.financeSubscriptions, db.financeInvestments, db.financeMerchantRules], async () => {
        let added = 0;
        let skipped = 0;
        const merge = async <T extends { id: string }>(table: { get(id: string): Promise<T | undefined>; add(item: T): Promise<unknown> }, items: T[]) => {
          for (const item of items) {
            if (await table.get(item.id)) skipped += 1;
            else {
              await table.add(item);
              added += 1;
            }
          }
        };
        await merge(db.financeAccounts, data.accounts);
        await merge(db.financeTransactions, data.transactions);
        await merge(db.financeSubscriptions, data.subscriptions);
        await merge(db.financeInvestments, data.investments);
        // Rules are preferences, not records: add missing ones silently, keep this device's choices.
        for (const rule of data.merchantRules) {
          if (!(await db.financeMerchantRules.get(rule.merchant))) await db.financeMerchantRules.add(rule);
        }
        return { added, skipped };
      });
    },
  };
}

export type Repository = ReturnType<typeof createRepository>;
export const repo = createRepository(defaultDb);

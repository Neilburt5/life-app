import Dexie, { type Table } from 'dexie';
import type { Account, Investment, MerchantRule, Subscription, Transaction } from '../modules/finance/domain/types';

export const DB_NAME = 'life-app';

/** Device-local settings and bookkeeping (e.g. last backup date). Not part of the backup. */
export interface MetaEntry {
  key: string;
  value: unknown;
}

/** The single database for every module. Module tables carry the module name as prefix. */
export class LifeDatabase extends Dexie {
  meta!: Table<MetaEntry, string>;
  financeAccounts!: Table<Account, string>;
  financeTransactions!: Table<Transaction, string>;
  financeSubscriptions!: Table<Subscription, string>;
  financeInvestments!: Table<Investment, string>;
  financeMerchantRules!: Table<MerchantRule, string>;

  constructor(name: string = DB_NAME) {
    super(name);
    // Schema changes always add a new version(n) block; never edit an existing one.
    // Every new table or field must also be added to its module's backup tables and Excel sheets.
    this.version(1).stores({
      meta: 'key',
    });
    // v2 (phase 1): Finanzas, migrated from finance-tracker (its v2 indexes).
    this.version(2).stores({
      financeAccounts: 'id, kind',
      financeTransactions: 'id, date, accountId, toAccountId, category, subscriptionId, importKey',
      financeSubscriptions: 'id, nextCharge',
      financeInvestments: 'id',
      financeMerchantRules: 'merchant',
    });
  }
}

export const db = new LifeDatabase();

import { isIsoDay } from '../../../shared/dates';
import type { Account, Investment, MerchantRule, Subscription, Transaction } from './types';

/**
 * Backups made by the old Mis Finanzas app (finance-tracker): { app: 'finance-tracker', schemaVersion 1|2,
 * accounts, transactions, subscriptions, investments, merchantRules (v2) }.
 * The row validators are also used by the life-app backup for the finance tables.
 */
export const LEGACY_SCHEMA_VERSION = 2;
export const LEGACY_APP = 'finance-tracker';

export interface LegacyBackupData {
  accounts: Account[];
  transactions: Transaction[];
  subscriptions: Subscription[];
  investments: Investment[];
  merchantRules: MerchantRule[];
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isInt = (v: unknown): v is number => Number.isInteger(v);
const isStrOrNull = (v: unknown) => v === null || isStr(v);

export function isAccount(v: unknown): v is Account {
  return isObj(v) && isStr(v.id) && isStr(v.name) && isStr(v.kind) && isInt(v.openingBalance) && typeof v.archived === 'boolean';
}
export function isTransaction(v: unknown): v is Transaction {
  return (
    isObj(v) && isStr(v.id) && ['expense', 'income', 'transfer'].includes(v.type as string) &&
    isInt(v.amount) && isIsoDay(v.date) && isStr(v.accountId) && isStrOrNull(v.toAccountId) &&
    isStrOrNull(v.category) && isStr(v.note) && isStrOrNull(v.subscriptionId) && isStr(v.createdAt)
  );
}
export function isSubscription(v: unknown): v is Subscription {
  return (
    isObj(v) && isStr(v.id) && isStr(v.name) && isInt(v.amount) && isStr(v.period) &&
    isIsoDay(v.nextCharge) && isStr(v.category) && isStr(v.accountId) && typeof v.active === 'boolean'
  );
}
export function isMerchantRule(v: unknown): v is MerchantRule {
  return isObj(v) && isStr(v.merchant) && isStr(v.category);
}
export function isInvestment(v: unknown): v is Investment {
  return isObj(v) && isStr(v.id) && isStr(v.name) && isStr(v.kind) && isInt(v.invested) && isInt(v.value);
}

export type LegacyParseResult = { ok: true; data: LegacyBackupData } | { ok: false; error: string };

/** Validates a backup file. Every record must be well formed, or nothing is imported. */
export function parseFinanceTrackerBackup(text: string): LegacyParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'El archivo no es un JSON válido.' };
  }
  if (!isObj(raw) || raw.app !== LEGACY_APP) return { ok: false, error: 'No es una copia de Mis Finanzas.' };
  if (!isInt(raw.schemaVersion) || raw.schemaVersion > LEGACY_SCHEMA_VERSION) {
    return { ok: false, error: 'Esta copia es de una versión de Mis Finanzas que no conozco.' };
  }
  const lists: [keyof LegacyBackupData, (v: unknown) => boolean][] = [
    ['accounts', isAccount],
    ['transactions', isTransaction],
    ['subscriptions', isSubscription],
    ['investments', isInvestment],
  ];
  for (const [key, check] of lists) {
    const list = raw[key];
    if (!Array.isArray(list)) return { ok: false, error: `Falta la sección "${key}".` };
    const bad = list.findIndex((item) => !check(item));
    if (bad >= 0) return { ok: false, error: `Hay un registro dañado en "${key}" (posición ${bad + 1}).` };
  }
  const rules = raw.merchantRules ?? [];
  if (!Array.isArray(rules) || !rules.every(isMerchantRule)) {
    return { ok: false, error: 'Hay un registro dañado en "merchantRules".' };
  }
  return {
    ok: true,
    data: {
      merchantRules: rules as MerchantRule[],
      accounts: raw.accounts as Account[],
      transactions: raw.transactions as Transaction[],
      subscriptions: raw.subscriptions as Subscription[],
      investments: raw.investments as Investment[],
    },
  };
}

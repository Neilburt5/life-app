import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../../data/db';
import { isAccount } from '../domain/validation';
import type { TradeAccount } from '../domain/types';

/** The account shown in Diario and Estadísticas; device-local in `meta` (not backed up). */
const KEY = 'trading.account';

export async function getShownAccount(): Promise<TradeAccount> {
  const value = (await db.meta.get(KEY))?.value;
  return isAccount(value) ? value : 'paper';
}

export async function setShownAccount(account: TradeAccount): Promise<void> {
  await db.meta.put({ key: KEY, value: account });
}

export function useShownAccount(): TradeAccount | undefined {
  return useLiveQuery(getShownAccount, []);
}

import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../../data/db';
import { SYNC_META_KEY, type SyncConfig } from '../data/engine';

export interface SyncStatus {
  /** undefined while loading, null when this device doesn't sync. */
  config: SyncConfig | null | undefined;
  /** Rows changed here and not yet accepted by the Worker. */
  pending: number;
}

export function useSyncStatus(): SyncStatus {
  const config = useLiveQuery(async () => ((await db.meta.get(SYNC_META_KEY))?.value as SyncConfig | undefined) ?? null, []);
  const pending = useLiveQuery(() => db.syncState.where('dirty').equals(1).count(), [], 0);
  return { config, pending };
}

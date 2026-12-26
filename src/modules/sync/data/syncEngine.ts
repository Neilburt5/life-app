import { db } from '../../../data/db';
import { allTableSpecs } from '../../../data/modules';
import { LOCAL_TABLES } from '../../../data/syncTracker';
import { createSyncEngine, type SyncEngine } from './engine';

/** The owner's own Worker (also the widget's); prefilled in Ajustes → Sincronizar. */
export const DEFAULT_SYNC_URL = 'https://life-app-sync.life-app-push.workers.dev';

let shared: SyncEngine | null = null;
/** The app's engine: every backed-up table except device-local ones (progress photos). */
export function syncEngine(): SyncEngine {
  shared ??= createSyncEngine({ db, specs: allTableSpecs().filter((s) => !LOCAL_TABLES.has(s.name)), fetch: (...a) => fetch(...a) });
  return shared;
}

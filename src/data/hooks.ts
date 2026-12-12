import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { allTableSpecs } from './modules';

/** ISO timestamp of the last backup, null if never, undefined while loading. */
export function useLastBackup(): string | null | undefined {
  return useLiveQuery(async () => {
    const entry = await db.meta.get('lastBackup');
    return typeof entry?.value === 'string' ? entry.value : null;
  });
}

/** Rows across every backed-up table. */
export function useRecordCount(): number | undefined {
  return useLiveQuery(async () => {
    let n = 0;
    for (const spec of allTableSpecs()) n += await db.table(spec.name).count();
    return n;
  });
}

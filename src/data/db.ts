import Dexie, { type Table } from 'dexie';

export const DB_NAME = 'life-app';

/** Device-local settings and bookkeeping (e.g. last backup date). Not part of the backup. */
export interface MetaEntry {
  key: string;
  value: unknown;
}

/** The single database for every module. */
export class LifeDatabase extends Dexie {
  meta!: Table<MetaEntry, string>;

  constructor(name: string = DB_NAME) {
    super(name);
    // Schema changes always add a new version(n) block; never edit an existing one.
    // Every new table or field must also be added to its module's backup tables and Excel sheets.
    this.version(1).stores({
      meta: 'key',
    });
  }
}

export const db = new LifeDatabase();

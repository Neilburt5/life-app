import Dexie, { type Table } from 'dexie';
import type { TableSpec } from '../../src/data/backupFormat';

/** A stand-in module so backup logic can be tested before real modules exist. */
export interface Note {
  id: string;
  text: string;
}
export interface Tag {
  name: string;
  color: string;
}

export const noteSpec: TableSpec = {
  name: 'notes',
  key: 'id',
  label: 'Notas',
  isValid: (v) => typeof v === 'object' && v !== null && typeof (v as Note).id === 'string' && typeof (v as Note).text === 'string',
};
export const tagSpec: TableSpec = {
  name: 'tags',
  key: 'name',
  label: 'Etiquetas',
  isValid: (v) => typeof v === 'object' && v !== null && typeof (v as Tag).name === 'string',
};

let counter = 0;
export class TestDb extends Dexie {
  notes!: Table<Note, string>;
  tags!: Table<Tag, string>;
  constructor() {
    super(`test-${++counter}-${Math.random()}`);
    this.version(1).stores({ notes: 'id', tags: 'name' });
  }
}

import { zipSync } from 'fflate';
import initSqlJs, { type SqlJsStatic } from 'sql.js';

let sql: Promise<SqlJsStatic> | null = null;
/** sql.js in Node finds its wasm next to the package. */
export const loadSqlNode = () => (sql ??= initSqlJs());

/** A zstd frame with raw (stored) blocks: enough for fzstd to read, no compressor needed. */
export function zstdRaw(data: Uint8Array): Uint8Array {
  const MAX = 128 * 1024;
  const parts: number[] = [0x28, 0xb5, 0x2f, 0xfd, 0xa0, ...[0, 8, 16, 24].map((s) => (data.length >>> s) & 0xff)];
  for (let off = 0; off < data.length || off === 0; off += MAX) {
    const size = Math.min(MAX, data.length - off);
    const last = off + MAX >= data.length ? 1 : 0;
    const header = last | (0 << 1) | (size << 3);
    parts.push(header & 0xff, (header >>> 8) & 0xff, (header >>> 16) & 0xff);
    for (let i = 0; i < size; i++) parts.push(data[off + i]);
    if (data.length === 0) break;
  }
  return new Uint8Array(parts);
}

export interface FixtureCard { nid: number; did: number; ord: number; type: number; queue: number; due: number; ivl: number; factor?: number; reps?: number; lapses?: number; data?: string; odid?: number }
export interface Fixture {
  crt: number;
  noteTypes: { id: number; name: string; fields: string[] }[];
  decks: { id: number; name: string }[];
  notes: { id: number; mid: number; fields: string[]; tags?: string }[];
  cards: FixtureCard[];
}

function fillCommon(db: InstanceType<SqlJsStatic['Database']>, f: Fixture) {
  db.run('CREATE TABLE notes (id integer primary key, guid text, mid integer, mod integer, usn integer, tags text, flds text, sfld text, csum integer, flags integer, data text)');
  db.run('CREATE TABLE cards (id integer primary key, nid integer, did integer, ord integer, mod integer, usn integer, type integer, queue integer, due integer, ivl integer, factor integer, reps integer, lapses integer, left integer, odue integer, odid integer, flags integer, data text)');
  for (const n of f.notes) db.run('INSERT INTO notes (id, mid, tags, flds) VALUES (?, ?, ?, ?)', [n.id, n.mid, n.tags ?? '', n.fields.join('\x1f')]);
  f.cards.forEach((c, i) => db.run(
    'INSERT INTO cards (id, nid, did, ord, type, queue, due, ivl, factor, reps, lapses, odid, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [1000 + i, c.nid, c.did, c.ord, c.type, c.queue, c.due, c.ivl, c.factor ?? 2500, c.reps ?? 0, c.lapses ?? 0, c.odid ?? 0, c.data ?? ''],
  ));
}

/** Schema 11 SQLite (collection.anki2 / .anki21). */
export async function legacySqlite(f: Fixture): Promise<Uint8Array> {
  const SQL = await loadSqlNode();
  const db = new SQL.Database();
  const models = Object.fromEntries(f.noteTypes.map((t) => [t.id, { id: t.id, name: t.name, flds: t.fields.map((name, ord) => ({ name, ord })).reverse() }]));
  const decks = Object.fromEntries(f.decks.map((d) => [d.id, { id: d.id, name: d.name }]));
  db.run('CREATE TABLE col (id integer primary key, crt integer, models text, decks text)');
  db.run('INSERT INTO col VALUES (1, ?, ?, ?)', [f.crt, JSON.stringify(models), JSON.stringify(decks)]);
  fillCommon(db, f);
  const bytes = db.export();
  db.close();
  return bytes;
}

/** Schema 18 SQLite (collection.anki21b before compression). */
export async function modernSqlite(f: Fixture): Promise<Uint8Array> {
  const SQL = await loadSqlNode();
  const db = new SQL.Database();
  db.run('CREATE TABLE col (id integer primary key, crt integer)');
  db.run('INSERT INTO col VALUES (1, ?)', [f.crt]);
  db.run('CREATE TABLE notetypes (id integer primary key, name text, mtime_secs integer, usn integer, config blob)');
  db.run('CREATE TABLE fields (ntid integer, ord integer, name text, config blob)');
  db.run('CREATE TABLE decks (id integer primary key, name text, mtime_secs integer, usn integer, common blob, kind blob)');
  for (const t of f.noteTypes) {
    db.run('INSERT INTO notetypes (id, name) VALUES (?, ?)', [t.id, t.name]);
    t.fields.forEach((name, ord) => db.run('INSERT INTO fields (ntid, ord, name) VALUES (?, ?, ?)', [t.id, ord, name]));
  }
  for (const d of f.decks) db.run('INSERT INTO decks (id, name) VALUES (?, ?)', [d.id, d.name.split('::').join('\x1f')]);
  fillCommon(db, f);
  const bytes = db.export();
  db.close();
  return bytes;
}

export function apkg(files: Record<string, Uint8Array>): Uint8Array {
  return zipSync({ ...files, media: new TextEncoder().encode('{}'), '0': new Uint8Array([1, 2, 3]) });
}

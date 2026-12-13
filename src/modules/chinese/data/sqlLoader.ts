import type { SqlJsStatic } from 'sql.js';

let sql: Promise<SqlJsStatic> | null = null;

/** sql.js with its wasm served by the app (precached, works offline). Loaded on first use. */
export function loadSqlJs(): Promise<SqlJsStatic> {
  sql ??= Promise.all([import('sql.js'), import('sql.js/dist/sql-wasm-browser.wasm?url')]).then(([mod, wasm]) => mod.default({ locateFile: () => wasm.default }));
  return sql;
}

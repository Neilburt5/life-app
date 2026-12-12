# Architecture

```text
UI          src/modules/<module>/pages, components      src/shell (tab bar, Más, Ajustes, update prompt)
   ↓
Hooks       src/modules/<module>/hooks, src/data/hooks.ts (live Dexie queries via dexie-react-hooks)
   ↓
Domain      src/modules/<module>/domain, src/shared (pure TS, tested)
Data        src/data (db.ts: the single Dexie DB; backupFormat.ts pure; backupStore.ts Dexie; modules.ts registry)
Services    src/services (backup file, Excel, share sheet, storage persistence)
```

## Modules

| Module | Folder | Phase |
|---|---|---|
| Hoy (home) | `src/modules/today` | 0 (empty), filled as modules arrive |
| Finanzas | `src/modules/finance` | 1 |
| Hábitos | `src/modules/habits` | 2 |
| Entreno (+ comidas, progreso) | `src/modules/training` | 3 |
| Chino | `src/modules/chinese` | 4 |
| Avisos push | `server/` + `src/modules/habits` | 5 |
| Inversiones | `src/modules/trading` | 6 |

## Routes (HashRouter)

`/` Hoy · `/habitos` · `/entreno` · `/finanzas` · `/mas` → `/chino`, `/ajustes` (Inversiones: "Próximamente").

## Cross-module backup and Excel

Each module registers a `ModuleData` in `src/data/modules.ts`: its `TableSpec`s (table, primary key, validator) and its Excel sheets.

```json
{ "app": "life-app", "schemaVersion": 1, "exportedAt": "...", "tables": { "<table>": [ ... ] } }
```

- `parseBackup` validates every row; one bad row rejects the file. Missing tables read as empty.
- `importTables` adds only rows whose primary key is missing, all in one transaction.
- Excel: one sheet per record type (from each module) + `INFO`.

## Data model (Dexie `life-app`)

Each `version(n)` is listed here with what it added.

- **v1 (Phase 0):** `meta` (key → value; device-local settings such as `lastBackup`; not backed up).

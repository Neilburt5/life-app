# Architecture

```text
UI          src/modules/<module>/pages, components      src/shell (tab bar, Más, Ajustes)
   ↓
Hooks       src/modules/<module>/hooks (live Dexie queries via dexie-react-hooks)
   ↓
Domain      src/modules/<module>/domain (pure TS, tested)
Data        src/data (db.ts: the single Dexie DB, repositories)
Services    src/services (backup file, Excel, share sheet, storage persistence, PWA)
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

## Cross-module backup and Excel

Each module exports a `BackupSection` (table names, validators, Excel sheets). `src/data/backup.ts` assembles them into one file:

```json
{ "app": "life-app", "schemaVersion": n, "exportedAt": "...", "<table>": [ ... ], ... }
```

Restore validates everything first, then adds only records whose primary key is missing.

## Data model (Dexie)

Filled in per phase. Each `version(n)` is listed here with what it added.

- **v1 (Phase 0):** `meta` (key/value settings, e.g. last backup date).

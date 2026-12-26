# Sync Worker (phases 14 and 19)

Two jobs on one Worker: the widget summary (KV, phase 14, below) and the encrypted change log
that keeps the owner's iPhone and iPad in step (D1, phase 19, "Device sync" further down).

## Widget summary

Publishes the app's Hoy summary at a secret, read-only URL so an iPhone widget can read it.
Cloudflare Workers + KV, free plan. The app keeps working offline without it.

```
PUT    /s/<id>   Authorization: Bearer <write secret>   store the summary (shape-checked, ≤ 8 KB, ≤ 1 write/s)
GET    /s/<id>   no auth                                the summary JSON, Cache-Control: no-store; 404 if none
DELETE /s/<id>   Authorization: Bearer <write secret>   forget it
anything else    405 (unknown paths 404)
```

- `<id>` (43 random URL-safe characters) is the secret *read* address. The write secret is a
  different random value; it travels only in the `Authorization` header, never in a URL.
- The first PUT to a new id sets its secret. KV stores only the secret's SHA-256, so nothing in
  KV or in this repo lets anyone write.
- CORS allows only the app's origin (`ALLOWED_ORIGINS`) for PUT and DELETE. GET sends no CORS
  headers; the widget does not need them.
- What is stored: `docs/widget-brief.md` and `src/protocol.ts`. Habit names and totals only;
  never movements, notes, merchants or accounts.

## Deploy, step by step

You need a free Cloudflare account and Node.js. Run everything from this folder.

1. Install Wrangler:
   ```
   cd sync-worker
   npm install
   ```
2. Log in (opens the browser once):
   ```
   npx wrangler login
   ```
3. Create the KV namespace:
   ```
   npx wrangler kv namespace create SUMMARIES
   ```
   It prints an `id`. Paste it into `wrangler.toml` instead of `PASTE_THE_KV_NAMESPACE_ID_HERE`.
   The id is not a secret: it is useless without your Cloudflare login.
4. Deploy:
   ```
   npx wrangler deploy
   ```
   It prints the Worker's URL, e.g. `https://life-app-sync.<your-subdomain>.workers.dev`.
5. Check it answers (a 404 with `{"error":"not found"}` is right: nothing is stored yet):
   ```
   curl -i https://life-app-sync.<your-subdomain>.workers.dev/s/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
   ```
6. In the app: **Ajustes → Widget**, paste the Worker URL, tap **Activar** and copy the read
   URL it shows: `https://life-app-sync.<your-subdomain>.workers.dev/s/<id>`. That URL is what the
   widget reads. Treat it like a password: anyone with it can read the summary.

The widget itself is the Scriptable script `widget/home-widget.js`; the app copies it and shows the
steps in **Ajustes → Widget → Poner el widget en el iPhone**.

To stop: **Ajustes → Widget → Desactivar y borrar** (deletes the summary from KV too).
Logs while testing: `npx wrangler tail`.

## Free plan limits

KV allows 1 000 writes and 100 000 reads a day. The app writes at most once every 2 s while you
use it (debounced) plus once when it opens and at midnight: a busy day is a few hundred writes.
A widget refreshing every 15 minutes is about 100 reads a day.

## Device sync (phase 19, T92)

```
PUT    /v/<vault>                 Authorization: Bearer <token>   create the vault (201) or check the token (204); 403 if wrong
POST   /v/<vault>/changes         Authorization: Bearer <token>   append {device, data}; data is ciphertext, ≤ 1 MB (413 above)
GET    /v/<vault>/changes?after=N Authorization: Bearer <token>   {items:[{seq, device, data}], more}; ≤ 200 items / 4 MB a page
DELETE /v/<vault>                 Authorization: Bearer <token>   delete the vault and its log
```

- The vault id and token are random; D1 stores only the token's SHA-256.
- `data` is AES-GCM ciphertext made on the device. The key travels only inside the pairing code
  (clipboard or AirDrop); the Worker cannot read any row.
- CORS allows only the app's origins.

Setup (once, already done for the owner's account):

```
npx wrangler d1 create life-app-vault          # paste the database_id into wrangler.toml
npx wrangler d1 migrations apply life-app-vault --remote
npx wrangler deploy
```

In the app: **Ajustes → Sincronizar → Activar en este iPhone**, then **Copiar código para el otro
dispositivo**, and on the iPad (inside the installed app, not Safari) paste it and tap **Unir este
iPad**. D1's free plan (5 GB, 100 000 writes a day) is far above what two devices use.

## Tests

`tests/sync/app.test.ts` (run with `npm test` from the repo root) covers auth, size and shape
checks, the rate limit, CORS and deletes, against an in-memory store. `tests/sync/vault.test.ts`
covers the vault routes; `tests/sync/engine.test.ts` runs two devices against an in-memory vault.

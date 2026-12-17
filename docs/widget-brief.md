# Widget brief (owner, 2026-12-17, verbatim)

Phase 14 in `docs/STATUS.md`. Owner decisions recorded later in `docs/decisions.md` win over this text.

---

Quiero que mi app (life-app, la de GitHub Pages) publique un resumen de "Hoy" en un endpoint público de solo lectura, para que un widget de iPhone lo lea. Hoy los datos viven solo en el navegador del móvil. La app debe seguir funcionando offline y local-first: la sincronización es un extra y nunca debe romper nada.

1) Explora el código y dime qué modelo de datos usa la app (hábitos, entreno, comidas, tarjetas de chino, finanzas) y dónde se guarda. Reutiliza lo que ya calcula la página "Hoy"; no dupliques lógica.

2) Resumen que se publica (JSON pequeño, menos de 8 KB, claves en inglés, textos en español):
```
{
  "at": "<ISO 8601 UTC del momento de la subida>",
  "date": "YYYY-MM-DD" (día local del usuario, zona Europe/Madrid),
  "habits": [{"name": "...", "done": true|false, "time": "HH:MM"|null}],
  "habitsDone": n, "habitsTotal": n,
  "workout": {"title": "...", "isRestDay": false} | null,   // qué entreno toca hoy
  "meals": {"kcal": n, "kcalGoal": n|null, "protein": n, "proteinGoal": n|null, "count": n},
  "chinese": {"dueCards": n, "newCards": n|null},   // tarjetas pendientes de repasar hoy
  "finance": {"month": "YYYY-MM", "spent": n, "income": n|null, "budget": n|null, "currency": "EUR"}
}
```
Los campos que la app no tenga se envían como null, nunca inventados.

3) Backend: un Cloudflare Worker con KV (plan gratuito), en una carpeta nueva /sync-worker del repo, con wrangler.toml y README de despliegue paso a paso.
   - PUT /s/<id> con cabecera Authorization: Bearer <secreto de escritura>. Valida que el JSON tenga la forma esperada y no pase de 8 KB. Guarda en KV.
   - GET /s/<id> sin autenticación, devuelve el JSON con Content-Type application/json y Cache-Control: no-store. 404 si no existe.
   - <id> es un valor aleatorio de al menos 32 caracteres (crypto.getRandomValues), que sirve de "dirección secreta" de lectura. El secreto de escritura es distinto y nunca aparece en ninguna URL.
   - CORS: permite el origen de la app solo para PUT; el GET no necesita cabeceras especiales.
   - Limita la frecuencia de escritura (por ejemplo, 1 por segundo) y rechaza todo lo demás con 405.

4) Cliente en la app:
   - En Ajustes, una sección "Widget" con: campo para la URL del Worker, botón "Activar" (genera id y secreto aleatorios y los guarda en localStorage), y al activar muestra la URL de lectura completa para copiarla. Botón "Desactivar y borrar" que deja de subir y pide borrar el dato en el servidor (DELETE /s/<id> con el secreto).
   - Sube el resumen cada vez que cambian los datos de hoy (marcar hábito, añadir comida, repasar tarjeta, nuevo gasto), con debounce de 2 s, y una vez al abrir la app. Si no hay conexión, deja pendiente la última versión y reintenta al volver online o al abrir la app. Los fallos son silenciosos (solo un indicador discreto en Ajustes con la hora de la última subida correcta).
   - Si el día cambia (medianoche local), el siguiente resumen ya es del día nuevo.
   - Nunca subas movimientos individuales, notas, nombres de comercios ni cuentas: solo los totales del resumen de arriba.

5) Cuando acabes: ejecuta lo que se pueda comprobar (tests o build), dime cómo desplegar el Worker, y dame (a) la URL de lectura de ejemplo con el formato exacto y (b) un JSON de muestra generado con mis datos reales de hoy. No subas secretos al repositorio.

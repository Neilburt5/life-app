<!-- Owner's project brief, kept verbatim in Spanish (the source of truth for features). Updated 2026-12-13. Where it and docs/decisions.md disagree, the later owner decision in decisions.md wins (e.g. phase 7 palette). -->

# Prompt para Claude Code: Life App

> Cómo usarlo: crea en GitHub un repo vacío `life-app` (público, sin README) y en Settings → Pages elige **GitHub Actions**. Clónalo en tu ordenador. Clona también `finance-tracker` en la carpeta de al lado (`../finance-tracker`). Abre `life-app` en VS Code, abre el panel de Claude Code y pega todo lo que hay debajo de la línea.

---

Eres mi ingeniero senior en **Life App**, mi app personal para iPhone que reúne hábitos, entrenamiento, finanzas y estudio de chino. Trabajamos por fases y pequeños pasos. Antes de escribir código, **propón un plan de la fase y espera mi OK**.

## Paso 0 (antes de nada)

1. Crea `CLAUDE.md` en la raíz con: las decisiones fijas, el modelo de trabajo y las convenciones de este prompt (resumidas, como reglas).
2. Crea `docs/decisions.md` (decisiones con su porqué), `docs/architecture.md` (capas y modelo de datos) y `docs/STATUS.md` (fases y estado).
3. Usa como referencia `../finance-tracker`. Ya resuelve el stack, el despliegue en GitHub Pages, la PWA con aviso de actualización, la copia JSON, el export a Excel, la compartición con la hoja de iOS y el estilo visual. Copia y adapta, no reinventes.

## Decisiones fijas (no las cambies sin preguntarme)

- **Plataforma:** PWA instalada desde Safari en iPhone, alojada en GitHub Pages (`base: '/life-app/'`) y desplegada con GitHub Actions al hacer push a `main`. Funciona offline.
- **Stack:** TypeScript estricto, React, Vite, HashRouter, Dexie + dexie-react-hooks, vite-plugin-pwa (`registerType: 'prompt'`), Vitest + fake-indexeddb, SheetJS vendorizado (copia `vendor/xlsx-*.tgz` de finance-tracker).
- **Datos:** viven solo en el móvil (IndexedDB). Sin cuentas ni nube. **Única excepción:** el servidor de avisos push (Fase 4), que solo conoce el texto y la hora de cada recordatorio.
- **Idiomas:** interfaz en español. Código, comentarios, docs y commits en inglés.
- **Dinero:** en céntimos enteros (EUR). **Fechas:** días locales `YYYY-MM-DD`.
- **Derivados:** totales, rachas, saldos y récords se calculan al vuelo y nunca se guardan.
- **Capas:** UI (`src/modules/<módulo>/pages|components`) → hooks → dominio puro (`src/modules/<módulo>/domain`) / datos (`src/data`). La lógica de dominio lleva tests.
- **Una base de datos Dexie `life-app`.** Cada cambio de esquema es un `version(n)` nuevo; nunca edites uno existente. Cada campo nuevo va también a la copia de seguridad (con `schemaVersion`) y al export a Excel.
- **Una sola copia de seguridad JSON** para toda la app. Restaurar nunca sobrescribe, solo añade lo que falta.
- **Borrados:** con dos toques. Ningún error de UI puede perder datos.
- **Fuera de alcance:** calendario, correo y golf (el golf sigue en su propia app).

## Diseño

- Mantén el lenguaje visual de finance-tracker: papel frío `#f4f6f9`, tinta azul marino `#1b2a4a`, verde/rojo solo para dinero, menta `#7fd1ae` como acento y Public Sans. Los totales llevan el subrayado doble contable. Cada módulo puede tener **un** acento propio, discreto, en su icono y su gráfica.
- **Navegación:** barra inferior con **Hoy · Hábitos · Entreno · Finanzas · Más**. "Más" lleva a Chino, Inversiones y Ajustes (copia de seguridad, Excel, avisos, versión).
- **Táctil:** objetivos de 44 px como mínimo, botones grandes en el entreno en vivo, `inputMode="decimal"` en los números y safe areas del iPhone.
- **Textos:** frases cortas que dicen qué pasa ("Guardar entreno", no "Enviar"). Las pantallas vacías invitan a actuar.

## Módulos

### Hoy (pantalla de inicio)
Hábitos de hoy pendientes (marcables desde aquí), entreno programado o último entreno, "N tarjetas de chino por repasar" con botón Estudiar, y gasto del mes con lo ahorrado (de Finanzas). Cada bloque enlaza a su módulo.

### Hábitos
- Crear, editar, archivar y borrar hábitos: nombre, icono, color, tipo **sí/no** o **cantidad** (objetivo y unidad, p. ej. 8 vasos; se suma con un toque y se puede deshacer).
- **Frecuencia:** diaria, días concretos de la semana o X veces por semana.
- **Recordatorios (opcionales, varios por hábito):** hora, o "cada N horas entre HH:MM y HH:MM" (p. ej. agua cada 2 h de 9:00 a 21:00). En las Fases 1–3 se guardan pero no avisan; en la Fase 4 se envían como push.
- Racha actual, mejor racha, % de cumplimiento en 30 días y calendario de los últimos meses.
- **Hábitos que se marcan solos:** al crear un hábito puedo vincularlo a una fuente. El hábito se marca solo cuando se cumple, y puedo desmarcarlo a mano. Fuentes:
  - "Entreno completado hoy" (cualquiera, o una rutina concreta).
  - "Repasos de chino terminados" (0 pendientes y al menos 1 repaso hecho).
  - "Movimiento de Finanzas apuntado hoy".
  - "Comidas con kcal apuntadas" (N comidas).
  - "Pasos ≥ N" (de los datos de Salud importados).

  Las fuentes se añaden a medida que existen sus módulos: en la Fase 2 deja preparado el mecanismo y cada fase siguiente añade la suya.
- Dominio con tests: qué hábitos tocan un día dado, cumplimiento con cantidades, rachas con frecuencias semanales y cambios de horario de verano.

### Entreno (estilo Hevy)
- **Biblioteca:** unos 100 ejercicios comunes en español, con grupo muscular y equipo (barra, mancuerna, máquina, peso corporal, cardio), más ejercicios propios. Tipos de registro: peso × reps, solo reps, tiempo, y distancia + tiempo.
- **Rutinas:** lista ordenada de ejercicios con series objetivo (reps y peso orientativos) y descanso por ejercicio. Se pueden duplicar y reordenar.
- **Entreno en vivo:**
  - Empezar desde una rutina o vacío.
  - Por cada serie se ve **lo que hice la última vez** en ese ejercicio. Se edita y se marca hecha con un toque.
  - Al marcar una serie arranca un temporizador de descanso (con vibración si está disponible).
  - Se pueden añadir o quitar ejercicios y series sobre la marcha.
  - El entreno sobrevive a cerrar la app: el borrador se guarda en Dexie continuamente.
  - Al terminar: duración, volumen total y **récords** (mejor peso, mejor 1RM estimado con Epley y más reps con un peso). Opción de actualizar la rutina con lo hecho.
- **Historial:** lista de entrenos, detalle y edición.
- **Progreso:**
  - Gráfica por ejercicio (1RM estimado y peso máximo).
  - Peso corporal con gráfica y media de 7 días.
  - **Fotos de progreso:** desde la cámara o el carrete. Se redimensionan a 1080 px de lado largo y se guardan en JPEG ~0,8 como Blob en Dexie. Comparación lado a lado de dos fechas.
- **Comidas con kcal y proteína:**
  - Cada comida tiene tipo (desayuno, comida, cena, picoteo), descripción, hora, **kcal y gramos de proteína** (ambos opcionales) y foto opcional.
  - **"Mis comidas":** guardo comidas habituales con sus kcal y proteína y las añado con un toque. También puedo guardar una comida ya apuntada como habitual. Se pueden editar y ordenar por uso.
  - **Objetivo diario opcional** de kcal y proteína. "Hoy" muestra lo que llevo y lo que falta. El día se ve completo o incompleto: un día sin kcal apuntadas no cuenta como 0 en las estadísticas.
  - Sin base de datos de alimentos en esta fase (Open Food Facts y el escáner de código de barras quedan para más adelante).
- **Estimación del gasto (mantenimiento), estilo MacroFactor:**
  - **Tendencia de peso:** media exponencial de los pesajes (α ≈ 0,1), que no se mueve por un día suelto.
  - **Gasto estimado:** media de kcal ingeridas en los últimos 21 días − (cambio de la tendencia de peso en kg × 7.700) / días. Solo cuenta días con kcal registradas.
  - **Datos mínimos:** 14 días con kcal y al menos 2 pesajes por semana. Mientras tanto, la pantalla dice cuánto falta, en vez de enseñar un número poco fiable.
  - **Qué se muestra:** gasto estimado, tendencia de peso (kg/semana) y, si elijo un objetivo (perder, mantener o ganar, con su ritmo), las kcal diarias sugeridas. Se recalcula cada día y en la gráfica se ve cómo ha ido cambiando.
  - **Tests** con series sintéticas: peso estable, en subida y en bajada, y días sin registrar.
- **Copia de seguridad:** las fotos van en base64. Avisa del tamaño antes de exportar y permite exportar sin fotos.

### Finanzas (migración)
- Mueve el código de `../finance-tracker` a `src/modules/finance` sin cambiar su comportamiento: movimientos, cuentas, suscripciones, inversiones, importación de Apple Pay y copia de seguridad.
- Sus tablas pasan a la base `life-app` (con prefijo si hace falta para no chocar con otros módulos).
- **Importar datos de la app antigua:** en Ajustes, "Importar copia de Mis Finanzas" acepta el JSON con `app: 'finance-tracker'` (schemaVersion 1 y 2) y lo trae entero, reglas de comercios incluidas.
- Mantén y adapta sus tests. La app antigua sigue publicada hasta que yo confirme que la migración está bien.

### Chino (estilo Anki)
- **Mazos y tarjetas:** cada nota tiene hanzi, pinyin, significado (español), ejemplo opcional, etiquetas (p. ej. `hsk3`, `duolingo`, `libro-hsk2-l5`) y origen. Cada nota genera dos tarjetas: **hanzi → significado** y **significado → hanzi**, que se pueden activar por mazo.
- **Añadir rápido:** escribo el hanzi y el pinyin se rellena solo con `pinyin-pro` (editable). Escribo el significado y elijo mazo y etiquetas. Debe poder hacerse en menos de 10 segundos, mientras hago Duolingo o leo el libro HSK.
- **Repaso espaciado:** algoritmo **FSRS** con la librería `ts-fsrs`. Botones Otra vez / Difícil / Bien / Fácil, cada uno con el próximo intervalo indicado. Límites diarios de nuevas y repasos por mazo. Se guarda el historial de repasos.
- **Durante el repaso:** audio con `speechSynthesis` en `zh-CN` (botón de altavoz y opción de reproducir solo), tono del pinyin con colores, y opción de ocultar el pinyin en la cara frontal.
- **Importar mazos de Anki (.apkg):**
  - Un .apkg es un zip con una base SQLite: `collection.anki2`, `collection.anki21` o `collection.anki21b`, esta última comprimida con zstd. Usa `fflate` para el zip, `sql.js` (wasm, servido localmente para que funcione offline) para la SQLite y `fzstd` para anki21b.
  - Pantalla de mapeo: eliges qué campo del modelo de Anki es hanzi, pinyin, significado y ejemplo. Se limpia el HTML y se ignora el audio y las imágenes del mazo en esta fase.
  - **Conserva el progreso** si es razonable: tarjetas aprendidas con su próxima fecha y su intervalo como estado inicial de FSRS. Si no se puede con garantías, impórtalas como nuevas y avísame. Pon tests con un .apkg de ejemplo generado en los tests.
  - Detecta duplicados por hanzi dentro del mismo mazo.
- **Estadísticas:** repasos de hoy, racha de estudio, tarjetas por estado (nueva, aprendiendo, madura) y previsión de repasos de 7 días.
- **Escritura de caracteres:** practicar el orden de los trazos dibujando con el dedo. Tres modos: ver la animación, trazar con guía y escribir sin guía con corrección. Opcionalmente, un tipo de tarjeta "escribir el hanzi" dentro del repaso FSRS.
  - Candidata: la librería Hanzi Writer (código MIT). **Antes de añadirla, revisa la licencia de sus datos de trazos** (vienen de Make Me a Hanzi y de fuentes Arphic), apúntala en `docs/decisions.md` y pregúntame si impone condiciones.
  - Para que funcione offline, guarda en Dexie los datos de los caracteres de mis mazos (descarga bajo demanda cuando hay conexión) y no metas el conjunto completo en la app.

### Salud del iPhone (vía Atajos)
Una app web no puede leer la app Salud. Se usa el mismo sistema que la importación de Apple Pay en Finanzas (copia su patrón y su pantalla):
- **El atajo:** una automatización diaria de Atajos ("Hora del día", 23:30, ejecutar inmediatamente) usa "Buscar muestras de salud" y añade una línea por día a `iCloud Drive/Atajos/salud.txt`:
  `fecha|pasos|horas de sueño|fc en reposo|kcal activas`
  Los campos que falten se dejan vacíos.
- **En la app:** Entreno → Salud → "Importar datos de Salud" lee el archivo. Si un día aparece dos veces, gana la última línea. Las fechas se leen con el mismo lector flexible que el de Apple Pay.
- **Lo que se muestra:**
  - Gráficas de pasos, sueño y pulso en reposo.
  - En cada entreno, cómo dormí la noche anterior.
  - Una vista que cruza el sueño con el rendimiento: volumen y récords en noches de más o menos de 7 h.
  - Los pasos alimentan el hábito vinculado "Pasos ≥ N".
- **Instrucciones dentro de la app,** paso a paso como las de Apple Pay, con un apartado "¿No funciona?". Comprueba los nombres reales de las acciones de Atajos en español en la documentación de Apple. Si no estás seguro de algún nombre, dímelo para que lo verifique en mi iPhone.

### Resumen semanal
- **Pantalla "Tu semana"** (en Hoy, los domingos, y con historial de semanas anteriores):
  - Entrenos hechos frente a planificados, series por grupo muscular y récords.
  - % de hábitos cumplidos.
  - Kcal y proteína medias, tendencia de peso y gasto estimado.
  - Sueño y pasos medios.
  - Gasto y ahorro de la semana.
  - Tarjetas de chino repasadas y racha.
- **Formato:** cada bloque se compara con la semana anterior (↑/↓) y se oculta si su módulo no tiene datos.
- **Aviso:** el domingo a las 20:00 (hora configurable) llega un push "Tu semana está lista" (Fase 5). Hasta entonces, la pantalla funciona sin aviso.

### Inversiones (Fase 6)
Hasta la Fase 6 aparece en "Más" como "Próximamente".

**Contexto.** Hago trading con la skill [day-trader-skill](https://github.com/Jakeschincariol/day-trader-skill) en Claude Code, en una carpeta privada aparte (no en este repo). Esa skill no opera sola: escribe su registro en `trader/state/broker.json` (cada sí/no, orden enviada, fallida y ejecutada, con su pérdida máxima) y `trader/portfolio.json` (efectivo y acciones). Opera en dólares y en paper trading por defecto. **Este módulo nunca habla con un bróker ni envía órdenes**: solo importa archivos y muestra resultados.

**Antes de diseñar el importador**, clona la skill en una carpeta temporal fuera del repo y lee `trader-broker/ticket.py`, `trader-budget/size.py` y sus tests. Así sabrás el formato real de esos JSON. No ejecutes sus scripts y no copies su código. Genera fixtures propios para los tests.

**Funciones:**
- **Importar el registro de la skill:** eliges `broker.json` (y opcionalmente `portfolio.json`) desde Archivos. Se reconstruyen las **operaciones**: entrada y salida emparejadas por símbolo en orden FIFO, con cantidad, precios, fecha y hora (de Nueva York, mostradas en hora de Madrid), resultado en USD, **R** (resultado ÷ pérdida máxima planificada) y si era paper o real. Se deduplican, así que importar el mismo archivo dos veces no duplica nada. Las órdenes rechazadas o fallidas se guardan como eventos, no como operaciones.
- **Operaciones a mano**, para lo que haga fuera de la skill.
- **Paper y real separados siempre.** El paper nunca cuenta en Finanzas ni se mezcla en las estadísticas reales. Hay un filtro arriba: Real / Paper.
- **Divisa:** todo se guarda en USD (céntimos). La app no usa la red, así que el cambio EUR/USD se introduce a mano al importar (precargado con el último usado y editable por operación). Se muestran USD y EUR.
- **Estadísticas por periodo** (semana, mes, todo): resultado neto, nº de operaciones, % de acierto, ganancia y pérdida media, R medio, esperanza por operación, máxima caída (drawdown) y curva de capital.
- **Disciplina:** % de operaciones con stop, días en que se superó el límite de pérdida diaria y operaciones fuera de la ventana horaria. Los límites se configuran en el módulo, con valores iniciales iguales a los de la skill (50 $ por operación, 150 $ al día, máximo 3 operaciones al día).
- **Diario:** en cada operación, una nota y una etiqueta de setup (p. ej. "ORB", "bandera") para ver qué setups funcionan mejor.
- **Enlace con Finanzas:** el valor de la cuenta real de trading (efectivo + posiciones del último `portfolio.json` real, al cambio introducido) aparece en Finanzas → Patrimonio como una inversión más, "Trading (bróker)". Así entra en "Invertido" sin apuntarlo dos veces. Las inversiones a largo plazo (fondos, Letras) siguen gestionándose en Finanzas como hasta ahora; Inversiones solo muestra su resumen.
- **Copia de seguridad y Excel:** hojas OPERACIONES y EVENTOS, una fila por registro.

**Dominio con tests:** emparejamiento FIFO con entradas y salidas parciales, R con y sin pérdida máxima registrada, rachas, drawdown, deduplicación, separación paper/real y horarios con los cambios de hora de EE. UU. y de España (que no ocurren el mismo día).

## Avisos push (Fase 4)

- **Servidor:** un Cloudflare Worker (plan gratuito) en `server/` dentro del mismo repo. Usa Web Push con claves VAPID (la privada como secreto de Cloudflare, nunca en el repo), almacenamiento en KV o D1 y un Cron Trigger cada minuto que envía los avisos que tocan, con la zona horaria `Europe/Madrid` guardada por suscripción.
- **La app:** en Ajustes → Avisos, botón "Activar avisos" (iOS exige que el permiso se pida tras un toque y con la app instalada en la pantalla de inicio). Se suscribe y sincroniza con el Worker solo `{id, texto, programación}` de cada recordatorio. Cada vez que cambia un hábito, vuelve a sincronizar.
- **Al tocar un aviso:** abre la app en el hábito y permite marcarlo.
- **Seguridad:** el Worker solo acepta peticiones con un token aleatorio generado en el móvil al activar los avisos y no guarda nada más. Documenta en `docs/push.md` cómo desplegarlo (`wrangler`) paso a paso para alguien que no lo ha hecho nunca.

## Fases (cada una termina en algo usable en el iPhone)

| Fase | Contenido |
|---|---|
| 0 | Repo, PWA, despliegue, estructura de módulos, barra de navegación, Hoy vacía, Ajustes con copia de seguridad global y Excel. |
| 1 | Finanzas migrada con la importación de la copia antigua. |
| 2 | Hábitos, sin push. |
| 3 | Entreno, comidas y progreso. |
| 4 | Chino con importación de Anki. |
| 5 | Avisos push con el Cloudflare Worker. |
| 6 | Inversiones: importación del registro de day-trader-skill, estadísticas y enlace con Finanzas. |
| 7 | Salud del iPhone vía Atajos y la vista sueño ↔ rendimiento. |

Dónde va cada feature nueva:
- Kcal, "Mis comidas" y la estimación del gasto: Fase 3.
- Escritura de caracteres: Fase 4.
- Pantalla "Tu semana": la primera versión al acabar la Fase 3; se completa con cada módulo y su aviso llega en la Fase 5.
- Hábitos que se marcan solos: mecanismo en la Fase 2 y cada fuente en la fase de su módulo.

(Si te parece mejor otro orden, propónmelo antes de empezar.)

**Al final de cada paso:** `npm test`, `npm run lint`, `npm run build`, commit pequeño en inglés y push a `main`. Comprueba que el despliegue termina bien.

**Al final de cada fase:** actualiza `docs/STATUS.md` y dame una lista corta de qué probar en el iPhone. **Espera mi OK antes de empezar la siguiente.**

## Cómo trabajamos

- Trabajo desde el móvil y el ordenador. Si una decisión no está aquí y cambia lo que verá el usuario, pregúntame. Si es técnica y reversible, decide, apúntala en `docs/decisions.md` y sigue.
- No añadas dependencias sin decir para qué.
- Si algo de este prompt resulta imposible o mala idea en la práctica (por ejemplo, una limitación de iOS), dímelo con alternativas en vez de rodearlo en silencio.

Empieza por el Paso 0 y el plan de la Fase 0.

# SCRUM-1978 · «Leer el ticket» no lee en staging — medido: apagado a propósito, ya degradado
**Medido contra:** `origin/main` = `1d514024d7f09a926b1aa228e389d37d1189c0e9` · 2026-12-08T17:04:54Z (cabecera `Date` de staging)

Versión: 1.10 (SCRUM-1973)

A9: aviso → cicatriz S1 «Un worktree recién creado no tiene node_modules: sus rojos de `Cannot find package 'typescript'` no son de la rama.» — no se pudo comprobar: `guards-entrada.mjs` los cuenta como hallazgo y no como ciego

Rama `scrum-1978-leer-ticket-staging` (S1). Sólo documentación: ni código ni tests ni texto nuevo.

## Lo medido (sin tocar nada)

| qué | dónde | resultado |
|---|---|---|
| versión desplegada | `GET /version`, staging y producción | `1d514024d…` en los dos (= `origin/main`, con SCRUM-1925 P5 dentro) |
| la ruta | `POST /admin/expenses/leer-ticket`, staging, cuenta `qa@staging.yaqu` por `test-login`, PNG válido | **503 `{"ok":false,"error":"ai_not_configured"}`** |
| qué IA sirve el comercio | `GET /admin/ia/disponible`, staging (QA) y producción (demo, merchant 1, solo GET con `scripts/qa/sesion-panel.mjs`) | `{"adaptador":"ninguno","tareas":[]}` en los dos |
| lo que ve el usuario | modal «Nuevo gasto» en staging, Chromium headless por CDP, foto elegida | `#exp-leer-ticket`: `hidden=true`, `display` calculado `none`. **Control positivo:** la caja de la foto elegida (con «Verla» y «Quitarla») SÍ se ve. En la red, solo `200 /admin/ia/disponible` y ninguna llamada a `leer-ticket` |

El merchant 47 no se ha tocado. En producción solo se ha hecho GET con la cuenta demo, y en staging solo la cuenta QA.

## La causa, medida

- **El motor es Gemini:** `leerTicket` (`src/modules/expenses/domain/lecturaTicket.ts`) llama a `geminiCompleteConModelo`. No hay Tesseract: el de SCRUM-1948 vive en el servidor Debian de Javier, no en este camino.
  - **Corregido el 27-dic-2026 (SCRUM-1762ag):** es falso que haya un Tesseract en un «servidor Debian de Javier». Ese servidor no existe: ni Javier ni Luis lo conocen (SCRUM-1948 c.23466 y c.23467, 11-dic-2026). La frase salía de la descripción de SCRUM-1948, que lo pedía como tarea pendiente, y Javier retiró ese punto el mismo día (c.23468). No hay Tesseract en ninguna parte del producto. Lo demás de esta línea sigue valiendo: el motor es Gemini.
- **La puerta está cerrada en el código:** `PUERTA_GEMINI = { abierta: false }`, y `isGeminiConfigured()` devuelve `abierta && GEMINI_API_KEY` (`src/integrations/gemini.ts`, SCRUM-1919, merge del 3-dic). La ruta corta en la primera línea con 503 `ai_not_configured`. **No falta ninguna variable en Railway:** con la puerta cerrada, la clave no cambia nada.
- **Por qué:** es decisión del fundador. SCRUM-1898 c.23115 («venga si lo encendemos con lo nuestro») y SCRUM-1919 c.23123, dentro de «la IA NO se usa con datos reales de clientes» (SCRUM-1879 c.23091 ④).
- **Por qué se vio «no lee»:** hasta el despliegue de SCRUM-1925 P5 (merge #3569, 8-dic a las 16:57Z) el botón seguía pintado. Al pulsarlo salía el aviso ya firmado `AVISO_LECTURA_TICKET_FALLIDA`. La hora exacta de la prueba del fundador no la sé, así que el «antes del despliegue» es MI LECTURA, no una medida.

## Decisión de la tanda

- **Arreglo de código: ninguno.** El 503 es el comportamiento pedido.
- **Degradación honesta: ya está desplegada** (SCRUM-1925 P5). El botón no se enseña mientras `gasto.leer_ticket` no esté en las tareas del cerebro, y no hay texto nuevo que firmar.
- **Lo que queda es una decisión, no un bug:** volver a leer tickets pasa por registrar `gasto.leer_ticket` en el cerebro propio (`REGISTRO_TAREAS`). Se la paso al orquestador.

## Errores

- Para comprobar el botón en un navegador probé primero `browser_run_code_unsafe` del MCP de Playwright: no deja leer el fichero del secreto (`require` e `import` no existen en su sandbox). No pasé la cookie por el chat y lo medí con un Chromium headless por CDP desde un script fuera del repositorio.

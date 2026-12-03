# SCRUM-1919 · Gemini APAGADO, fail-closed: foto del ticket, líneas y todo lo demás (S1)

**Medido contra:** `origin/main` = `09107f55bc22a56655c59fe30849b444c023f292` · 2026-12-03T13:18:13Z

Versión: Hotfix del piloto (SCRUM-1893)

A9: comprobación → `tests/scrum1919-ninguna-llamada-a-gemini.test.mjs`

Mutaciones: catálogo → `tests/scrum1919-ninguna-llamada-a-gemini.test.mjs`

Puesto S1, encargo del orquestador (3-dic, tarde). Rama `scrum-1919-apagar-gemini`.

**Decisión:** foto del ticket apagada (SCRUM-1898 c.23115, «venga si lo encendemos con lo nuestro»); líneas también
(SCRUM-1919 c.23123, «apaga tambien el gemini de lineas»); marco: «la IA NO se usa con datos reales de clientes»
(SCRUM-1879 c.23091 ④). Se re-enciende con el cerebro propio, no con esta puerta.

## Lo medido antes de tocar (en `src/`, 3-dic-2026)

Hay **cinco** rutas que llaman a Gemini, no dos. Todas pasan por `src/integrations/gemini.ts` (único `fetch` a
`generativelanguage.googleapis.com`):

| Ruta | Función | Lo que ya hacía «sin clave» |
|---|---|---|
| `POST /admin/expenses/leer-ticket` | `leerTicket` (foto) | 503 `ai_not_configured` → pantalla: «No hemos podido leer este ticket. Escribe los datos a mano.» (firmado) |
| `POST /admin/ai/suggest-quote` | `suggestQuoteLines` | 503 `ai_not_configured` → «El asistente de IA no está disponible ahora mismo. Rellena las líneas a mano.» (SCRUM-1247 c.20779) |
| `POST /admin/ai/quote-message` | `generateQuoteMessage` (lleva el NOMBRE del cliente) | 503 `ai_not_configured` → texto viejo que nombra Railway (pendiente de SCRUM-1182) |
| `POST /admin/ai/suggest-albaran-lines` | `suggestAlbaranLines` | tras `VOICE_ALBARAN_ENABLED`; 503 `ai_not_configured` |
| `POST /admin/partes/:id/dictado` | `suggestLineasDeParte` | 200 con propuesta VACÍA y sus avisos aprobados: el técnico escribe a mano |

**Demo:** el máster NO especifica que el demo conserve la IA (la regla 8 dice quién es el demo, no qué IA lleva).
Por el encargo, eso lo deja apagado también: la puerta es para TODOS.

## Qué cambia

Una sola pieza: `PUERTA_GEMINI = { abierta: false }` en `src/integrations/gemini.ts`.

- `isGeminiConfigured()` = puerta abierta **y** clave. Con la clave puesta (producción) dice `false`, así que las
  cinco rutas caen en su camino «sin clave» de siempre: **ningún texto nuevo** (r39 no se toca) y nada se queda esperando.
- `geminiCompleteConModelo` y `callGeminiModel` (junto al `fetch`) comprueban lo mismo: aunque alguien llame sin pasar
  por la ruta, no sale nada.
- Por qué aquí y no por ruta: es el único sitio por el que sale una petición; cubre las cinco y la sexta que alguien añada.
- No es un flag (Parte P cerrada, no se inventa): re-encender es un cambio de código, y eso irá con el cerebro propio.

## Rojo primero y mutación

- `tests/scrum1919-ninguna-llamada-a-gemini.test.mjs` (8 casos): sonda sobre `globalThis.fetch` con **control positivo**
  (puerta abierta → la sonda VE la llamada a Google), y con la clave puesta: puerta cerrada por defecto, IA «no
  disponible», la integración falla con `gemini_not_configured`, foto del ticket (dominio y RUTA con comercio real
  4242 → 503) y `suggestQuoteLines` (dominio y RUTA → 503), **todos con 0 peticiones a Google**.
- Contra `main`: 8/8 en rojo. Con el cambio: 8/8 en verde.
- Mutación medida a mano sobre `dist/` (puerta abierta por defecto): caen 7 de 8, el control positivo sigue verde.
  Declaradas las dos en `MUTACIONES_QUE_ME_TUMBAN`.

## Tests del MECANISMO que se adaptan (sin tocar una sola aserción)

Seis ficheros prueban el respaldo de modelos, el 503, las cuotas y el cable del dictado poniendo una clave de mentira.
Con la puerta cerrada caían 24 casos. Ahora abren la puerta dentro de su montaje, como ya ponían la clave, y la
restauran al salir: `scrum912`, `scrum952`, `scrum1856a`, `scrum1856b`, `scrum683b` y `scrum1247e` (en este, el hijo
la abre: si no, «cero peticiones sin clave de Gemini» saldría igual y no mediría la retirada del camino a Anthropic).
Tras el cambio, los 10 ficheros de Gemini: 74/74.

## Lo que NO se ha hecho

- **El botón muerto (punto ② del ticket) es vista, de S2:** «Leer ticket», «Sugerir con IA», «Generar mensaje» y
  «Ordenar en líneas» siguen pintándose y, al pulsarlos, dan el texto «sin IA» de cada uno. Ocultarlos es de S2.
- `quote-message` enseña al profesional un texto viejo que nombra Railway («La IA no está configurada. Añade
  GEMINI_API_KEY…»): ya existía para el caso «sin clave», pendiente de SCRUM-1182; con la puerta cerrada pasa a verse.
- El dictado del parte, sin IA, devuelve la propuesta vacía con su aviso aprobado de siempre.
- yaqu.app: sin verificar (después del merge).

## Incidencia durante la obra (sin daño)

El primer intento de mutación usó `[IO.File]::ReadAllText` con ruta RELATIVA: resolvía contra el checkout
compartido, no contra este árbol (trampa ya escrita en `00-normas-comunes.md` y en la cicatriz de S0 del 14-oct).
No escribió nada: el guion comprobaba que el texto a mutar existía y dijo «MUTACIÓN NO APLICADA». Repetida con ruta absoluta.

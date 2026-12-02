# SCRUM-1856 · el dictado no cae entero por un 503 de Google

**Medido contra:** `origin/main` = `e602f08946427f3300970666070182e799f484e3` · 2026-11-28T20:20:08Z

(El tramo (a) se midió contra `92df30d4d9c469d74f842ec596ea0a865ae6cebe` el 2026-11-25T13:12:22Z; el ancla
de arriba es la del tramo SCRUM-1856b, al final.)

A9: sin fallo que generalice — rojo-primero visto, cura y test en el mismo tramo; nada salió mal que pida una norma.

**Skill UI:** no aplica (solo servidor). **Microcopy:** ninguna: cero texto que vea el usuario. El motivo de pantalla es el **tramo (b)**, pendiente de firma, y aquí NO se toca.

## SCRUM-1856a · tramo (a), solo servidor (S1; decisión c.22780)

### Qué pasaba (PASO 0: reproducido)

Lo vio el fundador en la captura de Railway (producción, 25-nov-2026, 09:00–09:07 CET, **ocho pares**):

    [gemini:gemini-2.5-flash] HTTP 503: This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.
    [POST /admin/partes/:id/dictado] ia: gemini_http_error

`geminiCompleteConModelo` (`src/integrations/gemini.ts`) solo saltaba de modelo con 429, 404 o respuesta vacía. Un 503 caía en el `throw e` del bucle: el dictado entero se perdía con los otros dos modelos de la lista libres. Además: el 429 calculaba sus `quotaId` y no los logueaba (solo viajaban dentro del error), y «el modelo contestó y el saneador no sacó líneas» (`ai.service.ts` `suggestLineasDeParte`, los dos `return` del final; `parteDictado.ts` `sanearDictadoDelParte`, el `cuantas === 0`) no dejaba ninguna línea en el log.

### La cura

| pieza | dónde |
|---|---|
| ① 500/502/503/504 (`gemini_http_error` con ese `httpStatus`) saltan al siguiente modelo, como un 429. Al saltar se loguea qué modelo no contestó y por qué. Si fallan todos, el error es **el mismo de antes** (`gemini_http_error`, 503): la pantalla no cambia | `gemini.ts`: `HTTP_TRANSITORIOS`, `esTransitorio`, bucle de `geminiCompleteConModelo` |
| ② el 429 escribe sus `quotaId` en el log (o que el cuerpo no los trae) | `gemini.ts`, rama 429 de `callGeminiModel` |
| ③ el vacío del saneador deja UNA línea `[ai:dictado]` con el modelo, la forma (`sin_json` / `json_invalido` / `lista`), los elementos y la longitud. **Ni el dictado ni la respuesta van al log** | `ai.service.ts` `suggestLineasDeParte` (con `aiCompleteConModelo`, que solo añade el nombre del modelo a `aiComplete`) |

`parteDictado.ts` es una función pura y **no se toca**: el log se pone en quien la llama, que conoce el modelo. Regla 40: `gemini.ts` no es camino de emisión; el dictado escribe partes, pero el resto del camino solo se ha LEÍDO.

### Medición

Test: `tests/scrum1856a-salto-con-503.test.mjs` (12 casos; `fetch` simulado, código real de `dist/`; el 503 lleva el mensaje literal de la captura y el test comprueba que el log sale igual que en Railway).

| | antes de la cura (base = esta rama sin `src/`) | después |
|---|---|---|
| test nuevo | 2 pass / **10 fail** (los 2 que pasan son los CONTROLES: un 400 no salta; un dictado con líneas no loguea el vacío). Los cuatro de salto caen con `Error: gemini_http_error` en el primer modelo | 12 / 12 |
| vecinos: 49 ficheros de `tests/` que nombran `gemini`, `ai.service`, `parteDictado` o `dictado`, + los 5 de árbol entero de SCRUM-1560 + `scrum1185` + `scrum411` = 56 ficheros | — | 467 tests · 466 pass · 0 fail · 1 skip |
| `npm run guards:entrada` | — | 17 guards, salida 0 |

`scrum1185` cazó antes del push una primera versión en la que `aiComplete` pasaba por `geminiCompleteConModelo` y dejaba `geminiComplete` sin consumidor: se arregló el código (`aiComplete` sigue como estaba; sólo el dictado usa la variante con modelo), no el guard.

**No medido:** contra Google de verdad (no hay clave en esta sesión, regla 9); en yaqu.app, hasta el merge.

| aceptación (literal del encargo) | dónde se ve |
|---|---|
| el 503 (y 5xx transitorios) entran en la lista de SALTO DE MODELO | `tests/scrum1856a-salto-con-503.test.mjs` (503 + 500/502/504; control 400) |
| loguear los quotaId del 429 | ídem, caso «el 429 deja en el log su quotaId» |
| loguear el caso hoy SILENCIOSO | ídem, cuatro formas del vacío + control |
| CERO texto de usuario; el motivo de pantalla NO se toca | ídem, «con TODOS en 503 … el error es el MISMO de antes» y `motivo === 'sin_lineas_reconocidas'` |
| fixture con el 503 literal de los logs | ídem, `LOG_503_DE_RAILWAY` |

## SCRUM-1856a-cura · los casos por tabla, con el nombre escrito (27-nov-2026)

**Medido contra:** `origin/main` = `246e5b8eeb33b70de41d009bb5615cd645fe3141` · 2026-11-27T09:12:46Z
A9: comprobación → `tests/scrum1415-nombres-construidos.test.mjs`

El CI del PR #3453 (run 45961180453, cabeza `67200e8e6`) cayó en UN test: `not ok 3659 - SCRUM-1415 · 🔴 EL ÁRBOL: las llamadas de nombre construido son exactamente las de la lista`. El motivo: `tests/scrum1856a-salto-con-503.test.mjs` tenía 2 de nombre construido (líneas 102 y 167) y la lista declara 0. La cura fue desenrollar los dos bucles con `casosEscritos` (`tests/_casos-escritos.mjs`): 3 casos 5xx y 4 casos del saneador, cada uno con su nombre LITERAL, y `todos()` cae si una fila se queda sin caso. La lista de 1415 NO se ha tocado, porque sólo baja. Mismos casos que antes. En local pasan `scrum1856a` + `scrum1415` (18/18), guards:entrada y los 5 de árbol entero. El tropiezo es una trampa ya apuntada en el traspaso de S1 (25-nov): se repitió porque scrum1415 no está en guards:entrada y sólo corre en la tanda completa del CI.

## SCRUM-1856b · tramo (b): la pantalla dice que la IA no contestó (S4, 28-nov-2026)

**Medido contra:** `origin/main` = `e602f08946427f3300970666070182e799f484e3` · 2026-11-28T20:20:08Z

A9: sin fallo que generalice — rojo-primero visto (0/6 → 6/6), 4 mutaciones que tumban su test, nada salió mal que pida una norma.

**Skill UI:** cargada (`yaqu-premium-ui`; `.alert.warning` ya existente = «Aviso» de DESIGN.md, sin tokens nuevos ni `style=` nuevo).

Mutaciones: catálogo → `tests/scrum1856b-aviso-no-contesto.test.mjs`

**Microcopy:** «No se ha podido transcribir ahora. Inténtalo de nuevo en unos segundos.» — ficha
`docs/microcopy/2026-11-26-SCRUM-1856-dictado-no-contesto.md` (SCRUM-1656 comentario 22854, registro nº 11).

### El defecto (PASO 0, leído en el código de `main`)

Tras el tramo (a), si los TRES modelos dan 5xx, `suggestLineasDeParte` lanza el `GeminiError` del último;
el `catch` de `POST /admin/partes/:id/dictado` contesta 200 con la propuesta vacía y
`motivo: 'sin_lineas_reconocidas'`, y la pantalla pinta «No se ha podido sacar ninguna línea — escríbelas
tú»: le pide al técnico que escriba a mano por una caída de Google. Leído en el código, no reproducido
contra Google (sin clave en esta sesión, regla 9); el rojo-primero lo reproduce con `fetch` simulado.

### La cura (diseño conforme del orquestador)

| pieza | dónde |
|---|---|
| ① `esCaidaTransitoria(err)`: sí sólo a un `GeminiError` de verdad con un 5xx de `HTTP_TRANSITORIOS` (el MISMO conjunto del salto de modelo, sin copiarlo) | `src/integrations/gemini.ts` |
| ② el `catch` del dictado añade `noContesto: true` a la respuesta SÓLO con ese error. El `motivo` NO cambia (lo fija 1856a) y no se inventa un motivo nuevo | `src/modules/jobs/app/routes/partes.routes.ts` |
| ③ con `noContesto` la vista pinta `TEXTOS.noContesto` en el sitio del aviso del dictado, `.alert.warning` + `role="status"`; no pinta el «escríbelas tú» y no toca la propuesta que haya. Un intento que contesta lo quita (como los demás avisos) | `public/dashboard/js/parteDetailView.js` (`ordenarElDictado`, `avisarEnElDictado` con tono `'suave'`) |

El literal va en `TEXTOS` de la vista y NO en `AVISOS_DEL_DICTADO`: `scrum683` exige raya larga en todos
los de ahí y el firmado no la lleva.

### Medición

| | base (`main`) | con la cura |
|---|---|---|
| `tests/scrum1856b-aviso-no-contesto.test.mjs` (6) | 0 pasan · **6 caen**, por lo esperado (sin la función, sin la señal, sin el aviso); los suelos del banco (vista montada, botón, POST enviado) en pie | 6 / 6 |
| mutaciones (`docs/master/evidencias/SCRUM-1856/mutar-1856b.mjs`, base sin mutar primero) | — | 4 de 4 tumban el test que nombran; todo restaurado, base final 6/6 |
| vecinos: 157 ficheros de `tests/` que nombran `parteDetailView`, `partes.routes`, `integrations/gemini`, `dictado` o `docs/microcopy` | — | 1.457 tests · 1.449 pasan · 0 caen · 8 saltan (sin `LIBRO_PG_URL` / `SERIE_PG_URL` / `QA_DB_TEST`) |

Controles dentro del test: 400, cuota (429), red, sin clave y un `Error` que imita al de Gemini dicen NO;
una vacía SIN `noContesto` se pinta como siempre.

**No medido:** contra Google de verdad; en yaqu.app, hasta el merge (regla 42). Para verlo en vivo hace
falta que Google dé 5xx en los tres modelos: se puede inyectar la respuesta del POST en el navegador
(método recibo), no provocar la caída.

| aceptación (literal del encargo) | dónde se ve |
|---|---|
| aviso en la pantalla del dictado cuando el 503 agota reintentos | `tests/scrum1856b-aviso-no-contesto.test.mjs` ①②③ · en yaqu.app: NO VISTO AÚN, tras el merge |
| ESTE LITERAL EXACTO, ni una letra distinta | ídem ③, `textContent === FIRMADO` · ficha de microcopy |
| estilo aviso suave de DESIGN.md | ídem ③, `alert warning` y no `error`, `role="status"` |

## SCRUM-1856b · r42-mini: cotejo en vivo tras el merge (S5, 2-dic-2026)

**Medido contra:** `origin/main` = `c21a9f6ef93de380c99b27ceb968d25f52dd5145` · 2026-12-02T16:26:21Z · `/health` de yaqu.app = esa misma punta (el merge #3518 está dentro).

A9: sin fallo que generalice — cotejo de solo lectura con dos controles que la sonda tiene que distinguir, leídos antes de dar el verde.

Método recibo, cuenta +qa, ninguna escritura. Parte P25 (borrador de +qa) a 390 px: se escribe un dictado en «Cuéntalo con tu voz» y se pulsa «Ordenar en líneas». El `POST /admin/partes/25/dictado` se responde DENTRO del navegador con la respuesta de cada caso y no sale a la red; el otro no-GET, `POST /admin/entorno`, igual. 0 peticiones a otros dominios y 0 errores de página. Guion `docs/master/evidencias/SCRUM-1856/r42-mini-1796-1856b.mjs` · medida `r42-mini-medida.json` · fotos `r42-1856b-{no-contesto,control-vacia,control-500}.png`.

| caso (respuesta inyectada) | aviso pintado | clase · rol | marca |
|---|---|---|---|
| 200, propuesta vacía, `noContesto: true` | «No se ha podido transcribir ahora. Inténtalo de nuevo en unos segundos.» (el literal de SCRUM-1656 c.22854, igual carácter a carácter) | `alert warning` · `status` | `data-dictado-no-contesto` |
| control: 200, propuesta vacía, SIN `noContesto` (el no-transitorio) | ninguno | — | — |
| control: 500 | «No se ha podido ordenar el dictado — vuelve a intentarlo o escribe las líneas tú» | `alert error` · `alert` | `data-dictado-no-ordenado` |

Los dos controles NO pintan el aviso suave, y el 500 pinta el de error de siempre: la sonda distingue los tres caminos. **Veredicto: VERDE en producción.**
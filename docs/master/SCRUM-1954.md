# SCRUM-1954 · La ficha del cliente pinta el silencio (J2)
**Medido contra:** `origin/main` = `5e949567ad1b7e22f2a33b858356a06e01872221` · 2026-12-04T16:29:47Z

Versión: El banco de la IA (SCRUM-1946)

Puesto J2 (jv-j2fy), rama `scrum-1954-ficha-silencio`. Hijo de SCRUM-1948 ⑤. Encargo del orquestador
`cobroflash-backend-19`; GO para empujar sin la suite entera por mensaje del 4-dic (17:0xZ, después de
mi medida de contexto).

**Skill UI:** cargada (`yaqu-premium-ui`, ANTES de la primera edición de `customerDetailView.js`; leídos
`DESIGN.md` «Status pills» y las reglas `.badge` de `styles.css`).

A9: aviso → cicatriz J2 «otra vez no me medí entre la lectura de Jira (151k) y el final del test (190k), con el tope del primer empujón del encargo en 175k; lo salvó que tras Jira avisé al orquestador y movió el tope a 220k» — no se pudo comprobar: ningún hook del repositorio lee el contexto a mitad de tanda

Mutaciones: catálogo → `tests/scrum1954-la-ficha-pinta-el-silencio.test.mjs`

## Lo hecho

- `public/dashboard/js/customerDetailView.js`: `SILENCIO_CLIENTE` (los 3 literales y la lectura del
  estado) y `montarSilencioDelCliente(header, id, avisarError)`, llamada desde `renderCustomer360View`
  justo después de montar la cabecera, aparte y sin esperar (si falla, la ficha sale igual).
  - Al cargar: `GET /admin/customers/:id/silencio` con `apiRequest`, la función de red del resto de la ficha.
  - `silenciado: true` → insignia «Silenciado: no se le envía nada» (`span.badge.badge-amber`, clases que
    ya existían en `styles.css`; sin CSS nuevo), inmediatamente después de `.c360-nombre`.
  - Solo con `window.appUserRole === 'admin'`: UN botón `btn-secondary btn-sm` detrás de «✎ Editar»,
    «Silenciar envíos» (→ `POST`) o «Quitar silencio» (→ `DELETE`). Tras la respuesta se vuelve a leer el
    `GET` y se repinta desde él. Sin diálogo: la acción es reversible.
  - Error del `POST`/`DELETE` → `setAlert('error', mensajeParaPersona(err, genérico))`, el patrón de la
    ficha; el genérico es el de `FUSION_CLIENTE` (SCRUM-1124 c.17002), byte a byte. Ningún texto nuevo.
- `scripts/_sin-consumir-declarados.json`: fuera las tres filas `ruta · GET|POST|DELETE
  /admin/customers/:id/silencio` (carril J2, SCRUM-1915). Excepción de carril declarada en la descripción
  de SCRUM-1954 (el fichero es contenedor de S0).
- `docs/microcopy/2026-12-03-SCRUM-1915-silenciar-cliente.md`: la ficha de los 3 literales que S1 dejó
  para «quien los aplique» (`docs/master/SCRUM-1915.md:15-17`). Copiados de Jira, SCRUM-1656 c.23150,
  leídos por un subagente con la salida acotada; casan byte a byte con los del registro de 1915.

## Medido distinto del encargo

El encargo decía que el `GET` devuelve `{ ok: true, silenciado, desde }` o `no_comprobable`. Esa es la
forma de `EstadoDeSilencio` en `src/core/envios/silencio.ts`; **por HTTP** `silencio.routes.ts:20-25`
contesta `{ silenciado, desde }` **sin `ok`** con 200, 404 `not_found` y 503 `silencio_no_comprobable`.
La ficha falla cerrada sobre lo que llega por HTTP: un 200 sin `silenciado` booleano, un 503, un 404 o
un error de red → ni insignia ni botón, y un `console.warn` con el código. El orquestador lo reconoce
como suyo (mensaje del 4-dic).

## Tests

`tests/scrum1954-la-ficha-pinta-el-silencio.test.mjs`, sobre la ficha real en `tests/_banco-vistas.mjs`:
**9 de 9** en local. Silenciado → insignia + «Quitar silencio» · no silenciado → sin insignia +
«Silenciar envíos» · 503 → nada y un aviso · 200 sin `silenciado` → nada y un aviso · técnico → la
insignia sí, el botón no · clic → `GET, POST, GET` y `GET, DELETE, GET` · el repintado obedece al `GET`
aunque contradiga lo pedido · `POST` que falla → el genérico y el repintado desde el `GET`.

Rojo primero: base sin mutar 9 de 9; las 4 mutaciones de `MUTACIONES_QUE_ME_TUMBAN` MUEREN (quitar la
insignia tumba 3 casos; `esJefe = true`, 1; aceptar un 200 sin `silenciado`, 1; repintar con lo pedido
en vez del `GET`, 4). Pasadas con un guion de un solo uso en el temporal de la sesión, que restaura el
fichero en `finally`; `git status` después: solo mis cuatro ficheros.

## AB6

- **Contraste:** `.badge-amber` es `#92400e` sobre `--amber-50` `#fffbeb` (`styles.css:203,676`):
  6,8:1, calculado con la fórmula WCAG sobre los dos hex, no medido en navegador. AA para texto pequeño.
- **Anillo de foco:** el botón es un `<button>`; lo cubre la regla global `:focus-visible { box-shadow:
  var(--ring) }` (`styles.css:266`). Leído en el CSS, no medido en navegador.
- **44 px:** `.c360-cabecera-acciones > .btn-sm { min-height: 44px; }` (`styles.css:6345`), y el botón es
  hijo directo de esa fila. Leído en el CSS, no medido.
- **Estados:** cargando → no se pinta nada hasta que el `GET` contesta (una lectura corta, sin
  skeleton); vacío (no silenciado) → solo el botón al jefe; error de lectura → nada, y un aviso en
  consola; error al pulsar → el genérico arriba de la ficha. Técnico → sin botón.
- Capturas antes/después y matriz de dispositivos: NO hechas; las pide el orquestador en staging tras el
  merge (staging sirve `main`).

## Lo NO hecho

- **La suite entera en local**, antes de empujar: no cabía en contexto ni en RAM con el equipo en marcha.
  La corre el check obligatorio del PR; lo vigila el orquestador (GO del 4-dic).
- **`npm run guards:visuales`**, que el encargo pedía: NO corrido. El 25-nov pasó de 600 s en primer plano
  (cicatriz J2 de SCRUM-1005e) y no cabía antes del empujón. Lo cubre el obligatorio del PR, si los lleva;
  si no, queda sin medir.
- **La fusión no arrastra el silencio** (`src/core/envios/silencio.ts:14`): coste ya aceptado en la firma
  de c.23150. Si se fusiona un cliente silenciado con otro, el que queda NO sale silenciado, y la ficha lo
  pinta así porque lee el `GET`.
- **El bot:** hasta que entre SCRUM-1960, un cliente silenciado que escribe al bot sigue recibiendo
  respuesta, porque el bot no pasa `customerId` a la puerta (medido en SCRUM-1953 c.23202, no por mí). La
  insignia dice la verdad para el resto de envíos desde que #3584 esté en `main`; si ya está, no lo he
  medido.
- **yaqu.app:** sin verificar. Nada contra staging ni producción: a nadie se le ha silenciado de verdad.

## Aceptación → dónde se ve

| aceptación (literal) | dónde se ve |
|---|---|
| test de la vista en el banco de vistas con los tres literales y los tres estados (silenciado / no / no comprobable) | `tests/scrum1954-la-ficha-pinta-el-silencio.test.mjs` |
| quitar las tres filas de `_sin-consumir-declarados.json` que esta ficha consume | `scripts/_sin-consumir-declarados.json` · `tests/scrum1185-trinquete-sin-consumir.test.mjs` |
| `docs/master/SCRUM-<este>.md` con ancla y `A9:` | este fichero |
| capturas en staging si la base lo permite | NO HECHO → el orquestador, tras el merge |

**Obligatorio del primer push (#3586, run 47385213154):** 2 rojos de 15.267 — scrum451:290 (`method` dinámico, arreglado en el segundo commit: literal en cada llamada) y scrum1560:267 (ruta sin contrato en el banco; instrumento de S3 → SCRUM-1965; el PR queda en rojo por ese único motivo hasta que entre en main). El segundo commit (jv-j2gc) mergea `origin/main` = `69327a83897ba07adef8f8687d12dd6c0459ea43` y reescribe la mutación 4 del catálogo de su test a `pintar(!silenciado)`, porque `metodo` deja de existir; las 4 mutaciones, corridas una vez a mano, tumban su caso. Cambio sin nada visual (mismos textos, mismo botón): `yaqu-premium-ui` no se volvió a cargar. Los guards de navegador salieron verdes en ese obligatorio (job 145223624514, dato del orquestador, no leído por mí).

**Remate 11-dic (jv-j2ge, relevo de jv-j2gc):** SCRUM-1965 entró en main (#3642, `8d406a10e`, 13:21Z); fusión de `origin/main` = `8d406a10e90da83640fa4faaf4e8686876e3f51a` en la rama con un solo conflicto (`scripts/_sin-consumir-declarados.json`), resuelto con la versión de main menos las tres filas del silencio: `git diff origin/main` de ese fichero da 3 líneas quitadas y 0 añadidas, y el JSON parsea. Contra main, la fusión solo trae los 6 ficheros de la rama. Build con tipos (`tsc -p .`): salida 0. Tests: lista dirigida (1560, 451*, 1954*, 1915*, 1185*; 6 ficheros) 72 casos · 71 pass · 0 fail · 1 skip (SCRUM-1915 ②, gateado por `QA_DB_TEST`); el caso que caía en CI («en el banco: ninguna vista pide una ruta sin contrato…») corre y pasa. Guards de suite (1294, 267, 854, 237, 976, 700 sin filtro, 824*, 419, 1839, 525d; 12 ficheros) 86 casos · 86 pass · 0 fail · 0 skip. `guards:entrada`: 17 guards, 187 tests, salida 0. Los 5 de árbol entero que pide su salida (195, 414, 694, 710b, 737): 38 · 38 pass · 0 skip. Suite entera: no corrida (el encargo la excluye). Cliente de Prisma: no regenerado por mí (`node_modules` es una junction al compartido); `_prisma-client-guard.mjs` dice que coincide con el esquema.

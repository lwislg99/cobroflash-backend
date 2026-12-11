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

# SCRUM-1954b · recorrido en staging de la ficha con el silencio
**Medido contra:** `origin/main` = `d2b773ed181cab202895b77acb140d81c2f0bbdc` · 2026-12-11T14:18:56Z

A9: comprobación → `docs/master/evidencias/SCRUM-1954/staging-recorrido.mjs`

(La 1.ª pasada esperó el POST con `page.waitForResponse` de puppeteer, que no lo vio aunque la cabecera repintó; la limpieza
decidió con el GET de ANTES del clic y el borrado se llevó al cliente 3967 silenciado. Desde la 2.ª, el guion prueba cada cambio
por el DOM y por un GET por fetch, quita el silencio sin mirar el estado viejo y se niega a borrar un cliente cuyo GET no diga
`silenciado: false`.)

Puesto J2 (jv-j2gg), rama `scrum-1954b-capturas-staging`, árbol nacido de `7623df6bd` (merge de #3586). Encargo del
orquestador `cobroflash-backend-74`. Solo se MIRA un despliegue: ni `src/` ni `public/` ni `tests/`.

## Qué servía staging
- 14:12:33Z (Date de GitHub): staging y yaqu.app servían `/version` = `7623df6bd7ee536d8ff2c47372f24da1609a10ba`; `/health` 200.
- A las 14:15:47Z, al lanzar la 1.ª pasada, staging ya servía `d2b773ed181cab202895b77acb140d81c2f0bbdc` (#3643, SCRUM-2039).
  `git diff --stat 7623df6bd d2b773ed1 -- public/ src/` sale VACÍO: la ficha y las rutas del silencio son las de #3586.
  Las dos pasadas corrieron sobre `d2b773ed1`, y la salida lo dice al principio y al final.

## Lo medido (2.ª pasada, 14:18:01Z–14:18:09Z, cliente nuevo id 3968, `window.appUserRole` = `admin`)
Instrumento: `docs/master/evidencias/SCRUM-1954/staging-recorrido.mjs` (patrón de SCRUM-1833: `POST /auth/test-login` con el
secreto del `.env` leído por código —longitud 64, el valor no se imprime—, `puppeteer-core` con `lanzarNavegador`,
`headless: 'new'`). Salida de las dos pasadas: `docs/master/evidencias/SCRUM-1954/staging-recorrido.txt`.

| estado | capturas 390 · 1280 | insignia | botón | GET `/silencio` por fetch |
|---|---|---|---|---|
| (a) sin silencio | `staging-sin-silencio-390.png` · `staging-sin-silencio-1280.png` | no está | «Silenciar envíos» | 200 `{"silenciado":false,"desde":null}` |
| (b) silenciado | `staging-silenciado-390.png` · `staging-silenciado-1280.png` | «Silenciado: no se le envía nada» (`badge badge-amber`) | «Quitar silencio» | 200 `{"silenciado":true,"desde":"2026-12-11T14:18:06.195Z"}` |
| (c) quitado | `staging-quitado-390.png` · `staging-quitado-1280.png` | no está | «Silenciar envíos» | 200 `{"silenciado":false,"desde":null}` |

- **Literales:** 3 de 3 EXACTOS (`textContent ===`, no subcadena), copiados de la descripción de SCRUM-1954 en Jira (firma
  SCRUM-1656 c.23150, uso nº38) y cotejados con `docs/microcopy/2026-12-03-SCRUM-1915-silenciar-cliente.md`. Cotejo entero:
  30 de 30 filas (insignia, botón, insignia en el texto de la cabecera y UN solo botón de silencio en las 6 capturas;
  `silenciado` y `desde` del GET en los 3 estados).
- **Fila de acciones (1280), en orden:** «✎ Editar» · el botón del silencio · «🔗 Portal» · «📇 Guardar en mis contactos» ·
  «Fusionar con otro cliente» · «+ Nuevo presupuesto».
- **Limpieza:** el cliente 3968 se borró por la UI («Eliminar cliente» → modal → «Eliminar»), con el GET diciendo antes
  `silenciado: false`. Después, `GET /admin/customers/3968` → 404 y `…/silencio` → 404.

## AB6, medido en las 6 capturas
- Desbordamiento: `scrollWidth` = `clientWidth` en todas (390/390 y 1280/1280).
- Objetivos táctiles en la cabecera de la ficha (la zona del silencio): 6 interactivos visibles, **0 por debajo de 44 px**. El
  botón del silencio mide 121×44 («Silenciar envíos») y 113×44 («Quitar silencio») en los dos anchos.
- Nodos de la cabecera que se salen por la derecha: 0.
- Contraste leído del DOM: insignia `rgb(146, 64, 14)` (#92400e) sobre `rgb(255, 251, 235)` (#fffbeb), **6,84:1** (11,5 px,
  peso 600; AA pide 4,5:1), caja 194×24 no interactiva. Botón: `rgb(15, 28, 23)` sobre blanco, 17,52:1.
- Cotejo con `DESIGN.md`: el Aviso es #b45309 (`DESIGN.md:17`, `DESIGN.md:123`) y «Pendiente de aprobación» va sobre #fff7ed
  (`DESIGN.md:205`). La insignia usa `.badge-amber` (`public/dashboard/css/styles.css:676`), una clase que ya existía: #92400e,
  más oscuro que el token, sobre `--amber-50` #fffbeb. No es de 1954, que la reutiliza sin CSS nuevo; queda anotado, sin ticket.
- Ninguna animación en curso en cada captura (`document.getAnimations()`). Cerradura: 0 peticiones a `send-*`, `resend-*`,
  `confirm-bizum` o `/auth/logout`; 0 respuestas >= 400; 0 errores de consola; 0 avisos `[SCRUM-1954]` de «no comprobable».

## Lo NO medido
- **(d) «no comprobable»** (503 `silencio_no_comprobable`): no provocado; exige romper la lista de silenciados del comercio 2.
  Lo cubre el banco de vistas (`tests/scrum1954-la-ficha-pinta-el-silencio.test.mjs`), no esta pasada.
- **Rol no admin** (sin botón): no medido; la cuenta QA es `admin` y no hay otra.
- **Por qué puppeteer no vio el POST ni el DELETE:** el evento `response` de la página solo registró el GET inicial de
  `/silencio`, también en la 2.ª pasada, con la cabecera repintada. SIN MEDIR.
- yaqu.app: solo `GET /version` sin cookie; la ficha no se abrió en producción.

## Mi error, y lo que dejó en staging
La 1.ª pasada (14:15:47Z, cliente id 3967) esperó el POST con `page.waitForResponse`, que no lo vio, con la cabecera ya
repintada con la insignia y «Quitar silencio» (`pasada1-fallo-silenciar.png`), y cortó a los 15 s. La limpieza decidió con el GET
de ANTES del clic y no quitó el silencio. El borrado por la UI sí se hizo, y su espera tampoco lo vio
(`pasada1-fallo-borrar-cliente.png`). Medido después por fetch (14:17:21Z): `GET /admin/customers/3967` → 404 y `…/silencio` → 404.
**Resto probable, SIN MEDIR:** el id 3967 se queda en `merchants.flags.CLIENTES_SILENCIADOS` del comercio 2 de staging. Ninguna
ruta lee esa lista y `DELETE …/silencio` da 404 a un cliente borrado. Leído en el código, no medido en la base: las referencias a
`CLIENTES_SILENCIADOS`/`CLAVE_DE_SILENCIADOS`/`quitarSilencio` en `src/` son solo cuatro (`src/core/envios/puertaDeEnvio.ts`,
`src/core/envios/silencio.ts`, `src/core/flags.ts`, `src/modules/messaging/app/routes/silencio.routes.ts`). Ninguna es el borrado
de clientes, así que **borrar un cliente silenciado deja su id en la lista**, igual que la fusión (`src/core/envios/silencio.ts:14`,
coste firmado). Va al orquestador como hallazgo (él abre el ticket; por su orden de las 14:20Z, la base NO se mide ni se toca):
**Hallazgo: borrar un cliente no limpia su silencio: id 3967, comercio 2, staging, 11-dic.**
Medir sobre `d2b773ed1` y no sobre `7623df6bd` lo aceptó el orquestador en ese mismo mensaje, porque entre los dos solo hay
documentos (el diff de `public/` y `src/` sale vacío, arriba).

## Guards y entrega
- Guards del encargo (1294, 267, 854, 237, 976, 700, 824 + 824b ×2, 419, 1839; 11 ficheros): 78 casos · 78 pass · 0 fail ·
  0 skip. Un rojo propio antes: la línea `A9:` llevaba texto detrás de la ruta y tumbó `scrum1294` y `scrum976` (2 de 78);
  ahora la ruta va sola y la explicación entre paréntesis.
- `guards:entrada`: 17 guards, salida 0. `pre-push`: 39 ficheros, salida 0. `censo:mudez` no cambia (ningún test nuevo).
- NO corridos: la suite entera (solo cambian documentos y evidencias; sin contexto para ella) y los 5 de árbol entero de SCRUM-1560.
- Secreto y cookie: en `staging-recorrido.txt`, `grep -c` del nombre de la cookie da 0 y el de los 8 primeros caracteres del
  secreto da 0 en los 11 ficheros de la carpeta (control positivo: 1 en `.env`). El `.mjs` nombra la cookie una vez: es su
  nombre en el código, no su valor.

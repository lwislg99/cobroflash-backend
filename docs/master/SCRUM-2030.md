# SCRUM-2030 · CLIENTES a 1366 px: la tabla parte nombre, teléfono, email y fecha y deja «Portal» e «Historial» fuera (J2) · 15-dic

## SCRUM-2030 — la medición ANTES y el instrumento; la cura pasa a S2

**Medido contra:** `origin/main` = `ae214b02697cd1f6bd7391e2db38491f6489cdc1` · 2026-12-15T13:29:01Z

Instrumento: `scripts/guard-clientes-1366.mjs` (nuevo). Es el panel real con 5 clientes de ejemplo, en Edge por
puppeteer-core. Cada ancho se pinta dos veces, con las notas y con las notas vacías. Tiene control positivo
sembrado («ancho» y «alto»), y vio los dos. Su salida está en `docs/master/evidencias/SCRUM-2030/antes.txt`.
Sale 1 contra main. NO está registrado en `guards:visuales`: hoy tumbaría todos los PR. Se registra cuando S2 cure.

ANTES, a 1366×860. La fila del cliente #5 mide 171 px y la tabla 1250 px en una caja de 1068. «Portal» empieza
en x=1347 e «Historial» en x=1415, con el borde de la caja en x=1341. Reproduce lo que midió la S6 (1249 / 1068 /
1347 / 1415). Sin ninguna nota, la fila sigue midiendo 171 px y la tabla 1101 > 1068. A 390 px no hay desborde.

Hipótesis descartada: «en una tabla automática `max-width` no acota el `<td>` y la columna crece con la nota
entera». Chrome sí la acota: Notas mide 220 px con nota y 71 sin ella, así que la nota suma 149 px. El desborde
sale de las cabeceras de una línea («Pendiente de cobro» 166, «Última visita» 120, «Etiquetas» 98) más la celda
de acciones (257). Por eso un `span` acotado a 220 no cambia nada. La cura es CSS de `styles.css` (S2): lo decidió
el orquestador de Javier el 15-dic-2026, y las preguntas para el fundador están en SCRUM-2030 c.23650. J2 no tocó
`customersView.js`. No se corrió ninguna tanda: el PR solo trae un script y documentos, y lo juzga CI.

A9: aviso → cicatriz J2 «otra vez no me medí entre la lectura de Jira (134.663) y la primera medición en navegador (180.720), con el tope del encargo en 215k; el encargo no cupo y lo cerró un relevo de alcance» — no se pudo comprobar: ningún hook del repositorio lee el contexto a mitad de tanda

## Relevo jv-j2gx (15-dic-2026)

El meta-guard, parte 1, salía CIEGO solo porque el test ④ de 1392 caía en la pasada limpia: no nombraba este guard.

Los cuatro rojos del CI de `9b5158d3` (run 49552397613, leídos de su log el 15-dic) y su arreglo:

- `SCRUM-262 · todo teléfono sembrado está en el rango imposible` → los teléfonos de `clientesDeEjemplo` salen de `telefonoDePrueba(n)`.
- `SCRUM-1392 · ④ ningún guard de scripts/ lleva una lista de hallazgos en la mano` → `juzgar` apunta en `suyas.hallazgos`, y el control positivo sale del recorrido (patrón de `scripts/guard-ficha-de-factura.mjs`).
- Los dos de SCRUM-711 («NINGÚN guard deja de correr en algún sitio» y «el cero se juzga con la MISMA función») → test del módulo puro, `tests/scrum2030-juzgar-clientes-1366.test.mjs`, que ejecuta `juzgar()` sobre medidas sintéticas, y la entrada del guard en `DECLARADOS` de `tests/scrum711-guards-sin-sitio.test.mjs`.

El guard, corrido en Edge tras el cambio (2026-12-15T14:11Z), da las mismas cifras que `antes.txt`: fila #5 171 px, tabla 1250
en una caja de 1068, «Portal» x=1347-1409 y «Historial» x=1415-1509. El control positivo ve «ancho» y «alto». Sale 1 (11
hallazgos, 0 ciegos).

Poblaciones medidas en local (reporter spec): scrum2030, 7 tests · 7 pass · 0 fail · 0 skipped; scrum711, 10 · 10 · 0 · 0;
scrum719, 37 · 37 · 0 · 0 (no pide ficha en `_veredicto-mudez.json`: el test nuevo no llama al filtro). Las dos mutaciones del
catálogo, aplicadas a mano (`numstat` 1 1 cada una), tumban cada una solo su test, y el guard volvió a ser idéntico a HEAD.

Mutaciones: catálogo → `tests/scrum2030-juzgar-clientes-1366.test.mjs`

A9: comprobación → `tests/scrum2030-juzgar-clientes-1366.test.mjs`

## SCRUM-2030 — la cura de S2, PARCIAL: falta J2 (15-dic-2026)

**Medido contra:** `origin/main` = `f732b4ba0a0dbe628b7d4b698e0d00d4251b1148` · 2026-12-15T16:05:01Z

Encargo del orquestador a S2. Las decisiones de diseño las tomó él (delegación del 17-nov), sobre lo que se iba midiendo, y
no hay texto nuevo. Todo se midió con `scripts/guard-clientes-1366.mjs` en Edge, a 1366×860 y a 390×844. El control
positivo vio «ancho» y «alto» en todas las pasadas.

| Variante (CSS acotado a esta tabla, desde 641 px) | Tabla / caja | Fila #5 con nota / sin nota | Hallazgos |
|---|---|---|---|
| ANTES (`antes.txt`) | 1249 / 1068 | 171 / 171 | 11 |
| ① partir por palabras + ② cabeceras en dos líneas | 1316 / 1068 | 151 / 151 | 16 |
| ② solo | 1138 / 1068 | 171 / 171 | 7 |
| ② + relleno lateral de 10 px | 1068 / 1068 | 171 / 113 | 1 |
| ② + relleno de 10 + acciones con `flex-wrap` | 1068 / 1068 | 169 / 119 | 1 |
| ② + relleno de 10 + acciones en rejilla de 2 columnas (pisando el `display:flex` en línea) | 1068 / 1068 | 130 / 119 | 1 |
| lo anterior + nota a 200 px (cambio temporal en `customersView.js`, deshecho) | 1068 / 1068 | 119 / 119 (botones a 44) · 113 / 113 (a 36, lo que entra) | **0** |

- **① se descartó.** Partir por PALABRAS (el criterio de SCRUM-1636 ②) ENSANCHA lo que no tiene espacios. Email pasó de 67
  a 164, Teléfono de 94 a 122 y Alta de 60 a 96: un correo, un teléfono o una fecha son una sola palabra.
- **Con `flex-wrap`** la columna de acciones se estrecha hasta el botón más ancho y los tres se apilan, uno por fila.
  La rejilla de 2 columnas los deja siempre en dos filas: Editar y Portal arriba, Historial abajo. Son los mismos
  botones, en el mismo orden del DOM y con el mismo foco.
- **Sin `!important`** (decisión del orquestador). `customersView.js:870` pone `display:flex` en línea en la caja de las
  acciones, y mientras esté ahí la rejilla de este CSS no se aplica. La nota (`customersView.js:832`, `max-width:220px`)
  estrecha Nombre y Email, que se parten letra a letra, y la fila con nota sigue más alta. Las dos líneas son del carril
  J2: el orquestador se las ha pedido a Javier (quitar `display:flex` de :870 y bajar la nota a 200 px, la medida más
  alta que deja ① a 0; 180, 160 y 140 también dan 0).

**Lo que entra en ESTE PR** (solo `public/dashboard/css/styles.css`, al final): cabeceras en dos líneas · relleno lateral
de th y td a 10 px, el mismo valor que la tabla ya usa en móvil (`.table th, .table td { padding: 10px 10px }`), no un
valor nuevo · la rejilla de 2 columnas, que hoy no hace nada. El alto de los botones NO cambia: el orquestador pidió 44 px
(SCRUM-962), y `tests/scrum1847-clientes-44.test.mjs` cayó con «un .btn-sm que no es la primaria ha subido a 44 a 1280:
la regla se sale de lo que decidió c.22728». Esa decisión es del fundador (SCRUM-1845 c.22728): «Editar», «Portal» y
«📊 Historial» están EXENTOS, 36 en escritorio y 44 en móvil. Se quitó la regla y no el test (regla 41). Medido otra vez
con 36 px: con las dos líneas de J2 simuladas (cambio temporal, deshecho), fila 113/113, 0 hallazgos. El ancla es `.table:has(th[data-columna])`: la tabla de Clientes es la única que pone
`data-columna` en sus `th`.

**Hoy, con el JS de main** (`evidencias/SCRUM-2030/despues-parcial.txt`): la tabla cabe (1068 de 1068) y «Editar»,
«Portal» y «Historial» quedan dentro de la caja (x=1102-1331, borde en 1341). Antes, «Portal» e «Historial» salían
fuera. Pasa de 11 hallazgos a 1, el ①: la fila con nota mide 171 y sin nota 113. A 390 todo queda igual que en
`antes.txt` (fila 179/179, tabla 364 = caja, página 390/390). No hay regresión.

**Falta, y por eso es parcial:** que entren las dos líneas de J2. Después, un PR pequeño de S2 registra el guard en
`scripts/guards-visuales.mjs` y quita su entrada de `DECLARADOS` en `tests/scrum711-guards-sin-sitio.test.mjs`. Hasta
entonces el guard sigue SIN registrar: hoy sale 1 y tumbaría todos los PR.

**Skill UI:** cargada (`yaqu-premium-ui`, esta sesión): sin tokens nuevos; el relleno ya existía en la tabla. Una tabla y un
componente.

Error propio: subí a 44 px los tres botones de la fila, que la decisión del fundador c.22728 deja exentos en escritorio. El test
lo cazó antes de empujar y se quitó la regla, no el test.

A9: comprobación → `tests/scrum1847-clientes-44.test.mjs`

## SCRUM-2030b · Las dos líneas de J2 · jv-j2gy · 16-dic-2026

**Medido contra:** `origin/main` = `db9c2d9e522021436eb28839edf06387ee6765f9` · 2026-12-16T08:45:42Z

Encargo del orquestador J (c.23697) sobre lo que pidió el orquestador de Luis en c.23688 («las dos líneas de J2 en
customersView.js»), después de su decisión de c.23681 y del CSS de S2 (#3717, merge `699f22454`, ancestro de la base:
comprobado con `git merge-base --is-ancestor`). Dos líneas en `public/dashboard/js/customersView.js`, y solo esas:

- la nota: `max-width:220px` → `max-width:200px`;
- las acciones: fuera `display:flex;` del `cssText` de `actionsDiv` (queda `gap:6px;align-items:center`). Desde 641 px la
  rejilla de dos columnas la pone el bloque de S2 en `public/dashboard/css/styles.css`; por debajo, la regla de
  `.table--stack-mobile` para las acciones ya pone `display:flex`, y el `gap:6px` en línea sigue mandando.

Medido con `scripts/guard-clientes-1366.mjs` (Edge, 1366×860 y 390×844, 5 clientes de ejemplo). El control positivo dijo
«ancho: lo vio · alto: lo vio» en las dos pasadas.

| 1366×860 | base `db9c2d9e5` (CSS de S2, sin estas dos líneas) | después |
|---|---|---|
| fila #5 con nota / sin nota | 171 / 113 px | 113 / 113 px |
| tabla / caja | 1068 / 1068 | 1068 / 1068 |
| botones de la fila #5 (x; tope 1341) | Editar 1102-1163 · Portal 1169-1230 · Historial 1236-1331, en una fila | Editar 1169-1263 · Portal 1269-1331 · Historial 1169-1263, en dos filas |
| veredicto del guard | 1 hallazgo (① la nota cambia la fila) → salida 1 | 0 hallazgos → salida 0 |

A 390×844, el después es idéntico byte a byte a `antes.txt` (2 de 2 líneas): fila 179, tabla 364 = caja 364, Editar 40-101 ·
Portal 107-169 · Historial 175-269. La base a 390 no la comparé.

Salidas íntegras: `docs/master/evidencias/SCRUM-2030/base-2030b.txt` y `docs/master/evidencias/SCRUM-2030/despues.txt`. La
base se midió devolviendo las dos líneas a su valor en el árbol (diff contra HEAD vacío) y volviéndolas a poner;
`despues.txt` es una pasada nueva sobre el fichero final.

Discrepancia sin explicar: la cifra que dio el orquestador de Luis (medida por S2) era «fila con nota 119 = fila sin nota
119»; aquí sale 113 = 113. El criterio del guard se cumple igual. Por qué difiere la altura no lo he medido.

**Skill UI:** cargada (`yaqu-premium-ui`, esta sesión, antes de editar): sin tokens nuevos ni estilos nuevos. Quita un estilo
en línea y baja un valor que ya existía. Un componente (la lista de Clientes) y ningún texto nuevo.

Tests (`node --test`, TAP a un fichero fuera del árbol): los 50 de `grep -l customersView tests/*.test.mjs`, más scrum2030,
scrum1847, scrum1294, scrum267, scrum189 y scrum742: 55 ficheros, 546 de 546 casos, 0 fallos, 0 saltados. Necesitan `dist/`:
`npm run build`, salida 0. El patrón `scrum189*` del encargo casa también con 12 ficheros de `scrum1892` a `scrum1899`; lo
anclé con guion (`scrum189-*`). La suite entera NO la corrí: no cabía en el tope de contexto del encargo.

Error propio: lancé la primera tanda sin `dist/`. Lo había mirado con `ls dist | head` y leí el `$?`, que era el del `head`.
Salieron 51 rojos (42 `MODULE_NOT_FOUND`). Los agrupé por mensaje antes de atribuirlos, compilé y la tanda salió entera en
verde.

A9: aviso → A10 «El código de salida es el del último tramo de la tubería.» — no se pudo comprobar: el comando se teclea en la consola, que ningún guard del repositorio ve

### Relevo jv-j2gz · la declaración en guard:lista-trabajos · 16-dic-2026

**Medido contra:** `origin/main` = `db9c2d9e522021436eb28839edf06387ee6765f9` · 2026-12-16T09:36:01Z (re-leído antes de escribir esto; la base del guard, `merge-base`, es ese mismo sha)

Autorización: GO orquestador J, Jira SCRUM-2030 c.23701, sobre c.23681 y c.23688; y «GO del orquestador L, 16-dic, Entre CEOs», con sus tres condiciones (c.23702). Las dos citas van encima de `PIEZAS_2030b`.

**El rojo del CI** (run `49757409724`, «guards de navegador (fuera de la tanda)», 09:02:45Z): «🔴 Clientes ha cambiado MÁS de lo declarado por SCRUM-979, SCRUM-1032, SCRUM-1135, SCRUM-1043a, SCRUM-1906 y SCRUM-1941 · base sin lo declarado ba251095acac2bbd». En local, sin la declaración, sale el mismo literal y salida 1 (1 hallazgo, 0 ciegos), con otros hash (`f7c503095f7a8bdb ≠ c9ee53c014b7d4fa`): el CI compara contra otra base.

**El literal que compara** es el `innerHTML` de `#view-container` de `/clientes`, con el `style` normalizado por el navegador. Medido en las dos huellas de este banco (2 filas de datos):

- base: `<td class="col-hide-mobile" style="max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--muted);">` y `<td class="cell-actions"><div style="display: flex; gap: 6px; align-items: center;">`
- rama: `<td class="col-hide-mobile" style="max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--muted);">` y `<td class="cell-actions"><div style="gap: 6px; align-items: center;">`
- Ojo: `style="max-width: 220px;"` sale 2 veces más en las dos huellas, en otro elemento que no cambia. Por eso la pieza casa el `style` ENTERO de la nota, y no solo el ancho.

**La declaración:** `PIEZAS_2030b`, dos piezas, una por fila (`filasDeDatos` = 2), deshechas a un neutro en los dos lados. Se añade a `PIEZAS_DECLARADAS` y SCRUM-2030b se añade a las CUATRO cadenas que enumeran los tickets (NO trae, idéntico, MÁS y trae LO DECLARADO), como hizo 1941 en `99865c29c`. El encargo decía dos cadenas y el orquestador lo corrigió por mensaje.

**Con la declaración:** `npm run guard:lista-trabajos` sale 0, con las secciones ⓪ a ⑥ y «✅ Clientes trae LO DECLARADO (…, SCRUM-1941 y SCRUM-2030b) y nada más · sin esas piezas (2 celdas de cada fila), idéntico a la base sin ellas 5bcec339042864b9». La cuenta de cada pieza el guard solo la imprime en rojo. La de las dos nuevas sale en el control positivo de abajo: la nota da 0 de 2 con el atributo de más, y 2 de 2 sin él (la otra variante); las acciones dan 2 de 2. La salida íntegra está en `docs/master/evidencias/SCRUM-2030/guard-lista-trabajos-2030b.txt`.

**Control positivo**, una pieza de más en `customersView.js`, puesta y quitada a mano, con `git status --porcelain` vacío después:

- `notesCell.setAttribute("data-x", "1")` → salida 1, pero por «NO trae lo declarado», con la nota en 0 de 2. Lo que el encargo esperaba era «MÁS». El volcado lo explica: el navegador serializa `data-x` ENTRE `class` y `style` (`<td class="col-hide-mobile" data-x="1" style="…">`), aunque el código lo escribe después del `cssText`, así que la pieza ya no casa.
- `tdActions.setAttribute("data-x", "1")` → salida 1 por «Clientes ha cambiado MÁS de lo declarado … base sin lo declarado 5bcec339042864b9 ≠ hoy sin lo declarado c23bec96dd7e8540»: el hueco no está vacío y la pieza no se deshace.
- No hay guion en git: la mutación no se puede repetir por script, y por la A3 no cuenta como evidencia de catálogo.

Error propio: la primera inyección en `customersView.js` la hice antes de cargar la skill `yaqu-premium-ui`, que el encargo pedía; la cargué antes de deshacerla.

A9: aviso → cicatriz J2 «otra vez toqué `customersView.js` (la inyección temporal del control positivo) antes de cargar la skill `yaqu-premium-ui` que el encargo pedía; es la tercera línea de J2 con lo mismo» — no se pudo comprobar: qué skill se ha cargado antes de un Edit no lo ve ningún hook del repositorio

## SCRUM-2030c · Paso 3 de S2: el guard, registrado · 16-dic-2026

**Medido contra:** `origin/main` = `7a74d999e8ac3ed3e14df7bce1c5aa204700286b` · 2026-12-16T16:25:17Z (cabecera `Date:` de GitHub)

Encargo del orquestador de Luis (16-dic): (a) medir por qué la fila con nota salió de 119 px en la medida de S2 (c.23681) y
de 113 px en la de J2 (c.23698), y (b) con eso cuadrado, registrar `scripts/guard-clientes-1366.mjs` y sacarlo de
`DECLARADOS` en `tests/scrum711-guards-sin-sitio.test.mjs`, visto en rojo sin el arreglo de 2030b y en verde con él.

**(a) 119 frente a 113: la diferencia es el alto de los botones.** Sonda de una vez, en git:
`docs/master/evidencias/SCRUM-2030/sonda-alto-119-113.mjs` (salida en `sonda-alto-119-113.txt`). El mismo panel y los mismos
cinco clientes que el guard, a 1366×860, con nota y sin nota. Hay dos variantes: «main» tal cual y «botones-44», que vuelve a
poner la regla `… td.cell-actions > div > .btn-sm { min-height: 44px }`. Esa regla estaba en el primer commit de S2
(`b05cb3aad`) y se quitó en `aff6505a8`. Por cada celda de la fila #5 da lo que pide su contenido más relleno y bordes
(25 px). Población: 4 medidas de 4.

| 1366×860, fila #5 | botones | fila | celda que manda | acciones |
|---|---|---|---|---|
| main, con nota y sin nota | 36/36/36 | 113 | Teléfono: 88 + 25 = 113 | 78 + 25 = 103 |
| botones-44, con nota y sin nota | 44/44/44 | 119 | acciones: 94 + 25 = 119 | 94 + 25 = 119 |

Las acciones van en dos filas de botones: 2 × 36 + 6 de hueco = 78, y 2 × 44 + 6 = 94. Con 44, la celda de acciones es la más
alta y la fila mide 119. Con 36, que es lo que entró en `main`, esa celda pide 103 y manda el Teléfono (número y botón 💬 en
100 px de ancho), así que la fila mide 113. El 119 de c.23681 era una medida tomada con la regla de 44 puesta. La tabla de
este registro ya lo dejaba escrito en la variante de la nota a 200 px: «119 / 119 (botones a 44) · 113 / 113 (a 36, lo que
entra)». J2 midió bien y S2 también: midieron dos CSS distintos. **No falta ningún arreglo de pantalla:** con nota y sin nota
miden lo mismo en las dos variantes, que es lo que exige ①.

Lo que la sonda ve además, sin ser hallazgo del guard: con la nota, Nombre (112 px) y Email (79 px) siguen partiéndose en
varias líneas (Email pide 84 px de contenido con nota y 63 sin ella). No cambia el alto de la fila, porque manda el Teléfono.
Partir por palabras (①) se descartó en c.23681.

**(b) Registro.** `guard:clientes-1366` entra en `package.json` con su `//` y en `tests/_guards-de-navegador-declarados.mjs`
(SCRUM-970: la lista de los guards de navegador fuera de la tanda), así que `guards:visuales` lo corre en CI.
`fueraDeLaTanda()` lo devuelve: medido con `import('./scripts/guards-visuales.mjs')`, sale `[ 'guard:clientes-1366' ]`. Sale
de `DECLARADOS` en `tests/scrum711-guards-sin-sitio.test.mjs`. La cabecera del guard ya no dice «NO está registrado». Su
entrada en `scripts/_sin-fila-declarados.json` se queda: es de dueño (§3.3 de `dos-equipos.md`, S0), no de registro.

**Rojo y verde** (Edge, 1366×860 y 390×844; el control positivo dice «ancho: lo vio · alto: lo vio» en las dos pasadas):

- **Verde**, el árbol de la rama: salida 0, 0 hallazgos. Fila con nota 113 = sin nota 113, tabla 1068 = caja 1068, Editar
  1170-1263, Portal 1269-1331 e Historial 1170-1263 (tope 1341). En `paso3-guard-verde.txt`.
- **Rojo**, con `public/dashboard/js/customersView.js` devuelto a `2fa717a2d6edc6eee2085ed738b4ebe633043488`, el primer
  padre del merge de #3721: `git diff --numstat HEAD` dio `2 2`. Salida 1, 1 hallazgo: «① la fila del cliente con nota
  mide 171 px y sin la nota 113 px». En `paso3-guard-rojo-sin-2030b.txt`. Restaurado con
  `git restore --source=HEAD --staged --worktree`; después, el diff y `git status --porcelain` salieron vacíos.
- A 390 las dos pasadas dan lo mismo: fila 179/179, tabla 364 = caja 364, página 390/390.

La inyección no tiene guion: es `git checkout 2fa717a2d -- public/dashboard/js/customersView.js` y
`node scripts/guard-clientes-1366.mjs`, y se repite con esas dos órdenes.

La primera vez restauré con `git restore --source=HEAD` sin `--staged`. El `git checkout <sha> -- f` de la inyección también
la había puesto en el índice, y `git status` dio `MM`. Lo vi antes de seguir y lo deshice con `--staged --worktree`.

**Skill UI:** cargada (`yaqu-premium-ui`, esta sesión), pero DESPUÉS de la inyección temporal en `customersView.js` y antes de
deshacerla. Este tramo no cambia ninguna pantalla, ningún estilo ni ningún texto.

A9: aviso → cicatriz S2 «Inyecté el rojo de un guard de pantalla devolviendo customersView.js a su versión vieja antes de cargar yaqu-premium-ui; una inyección temporal en public/ también es tocar UI» — no se pudo comprobar: qué skill se ha cargado antes de un checkout no lo ve ningún hook del repositorio

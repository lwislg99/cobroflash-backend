# SCRUM-1955 · El modal viejo del importador, fuera (J2) — parte 1
**Medido contra:** `origin/main` = `69327a83897ba07adef8f8687d12dd6c0459ea43` · 2026-12-04T17:32:05Z

Versión: El banco de la IA (SCRUM-1946)

Rama `scrum-1955-modal-viejo-fuera`. La empezó jv-j2fz (commit local `3a46936fa`, que no se reescribe) y la termina jv-j2gb.
Decisiones del orquestador J en SCRUM-1955 c.23210; traspaso de jv-j2fz en c.23214.

**Skill UI:** no cargada · esta parte no añade nada visual: en `public/dashboard` solo restaura ficheros de main y cuelga una función de `window` en `customersView.js`.

A9: aviso → cicatriz J2 «restauré doce ficheros con `git show … > "$f"` dentro de un bucle, y `guard-dangerous` no me paró: no ve una ruta metida en una variable» — no se pudo comprobar: el hook no es del carril J2; se lo paso a su dueño en la entrega

## Los cuatro hallazgos de c.23210 y su destino

| hallazgo | destino |
|---|---|
| ① `window.loadCustomers` no existía: vivía en el cierre de `renderCustomersView` y la vista previa no recargaba la lista al importar | arreglado aquí (`customersView.js`, una línea) con `tests/scrum1955-importar-recarga-la-lista.test.mjs`. jv-j2fz lo vio en ROJO antes del arreglo y en VERDE después; jv-j2gb lo ha vuelto a correr en verde |
| ② `/import/preparar` solo la llamaba `csvImport.js` | retirada aquí, junto con `/import`. Sus dos filas pasan a `retiradas` |
| ③ `sw.js` precarga `csvImport.js` (`cache.addAll` es atómico) | **la línea se queda** mientras el `<script>` siga en `index.html` (ver abajo). Pasa a SCRUM-1962 |
| ④ `tests/_banco-vistas.mjs:1168` (S3) lista `csvImport.js` | no se toca (carril S3). Pasa a SCRUM-1962 |

## Por qué dos partes, y qué cambió al medir

El hook de carril no deja a J2 tocar `tests/_banco-vistas.mjs`. Por eso el orquestador partió la retirada en dos (c.23210, SCRUM-1962): en la parte 1, el fichero se quedaba en disco sin cargarse.

**La medición no lo sostiene.** Con `csvImport.js` restaurado en disco y sin su `<script>` en `index.html` siguen cayendo `scrum662` (4 casos) y `dashboard-colision-declaraciones` (1). Los dos comparan los `<script>` de `index.html` con `SCRIPTS_DEL_DASHBOARD` (`tests/_banco-vistas.mjs`, desde :1139), y esa lista sigue nombrando el fichero. `scrum1136` cae 3 veces más («CIEGO: no existe openImportCsvModal»). Lo que obliga a tocar la línea de S3 es quitar el `<script>`, no borrar el fichero.

Opción A (la recomendada al orquestador, 17:36:15Z): el `<script>` y la línea de `sw.js` se quedan como en main. Así medido, la lista dirigida da 194/194.

| se retira en la parte 1 | por qué |
|---|---|
| `POST /admin/customers/import` y `POST /admin/customers/import/preparar` (`customersAdmin.routes.ts`) | solo las llamaba el modal viejo. Las sustituyen `/import/analizar` y `/import/ejecutar` (SCRUM-1905b) |
| ~~`scrum1905-import-viejo-con-numero` (test)~~ | **NO se retira** (tercer commit, guard 810b): adaptado al 404, ver «Tests y su destino» |

| se queda hasta SCRUM-1962 | por qué |
|---|---|
| `csvImport.js`, su `<script>`, su línea de `sw.js` y las 17 reglas `.csv-*` | quitar el `<script>` exige quitar `_banco-vistas.mjs:1168` (S3) |
| la fila `openImportCsvModal` del 1185 | anotada «Hasta SCRUM-1962» |
| `importarClientes.service.ts` entero, sin ruta | sus tests son la única cobertura de lo que el motor nuevo aún no prueba (c.23214). Sus 4 exports sin llamador (`importarClientes`, `proponerMapeo`, `csvDeRechazos`, `xlsxATextoCsv`) se declaran en `scripts/_sin-consumir-declarados.json` y en `tests/_huerfanos-declarados.mjs` (`SUPLANTADO_POR_UNA_COPIA`) |
| `scripts/guard-portal-en-la-ficha.mjs` (carga `csvImport.js`) | refleja `index.html`, que lo sigue cargando |

**`CACHE_NAME`:** no se toca en la parte 1, porque `sw.js` queda como en main. Para la parte 2 queda escrito que no hace falta subirlo: lo dice el comentario de `sw.js:6`, y SCRUM-867 ya quitó una entrada sin subirlo.

## Tests y su destino

| test | destino |
|---|---|
| `scrum1955-importar-recarga-la-lista` | NUEVO (jv-j2fz). Mutaciones: catálogo → `tests/scrum1955-importar-recarga-la-lista.test.mjs` |
| `scrum312`, `scrum884`, `scrum1136` | restaurados de main: prueban el servicio, y el servicio se queda |
| `scrum1756i`, `scrum666b`, `scrum644`, `scrum1022c` | restaurados de main: el fichero y su `<script>` siguen |
| `scrum985` | adaptado: la firma del `.xlsx` se buscaba en las dos rutas retiradas; ahora se busca en `importadorClientes/motor.ts` (1 llamada). Comprobado en ROJO una vez, a mano (`sed` sobre `motor.ts`, revertido): «veo 0». No hay guion en git, así que según A3 no cuenta como evidencia |
| `scrum1022`, `scrum1344`, `scrum1905-import-viejo-con-numero` | adaptados, ninguno retirado (tercer commit, jv-j2gd). `scrum1022` sigue con sus 5 casos: los tres de la ruta van ahora por `/import/analizar` y `/import/ejecutar` con `reqDeSesion` (el .xlsx real no cae en «falta nombre»; el cliente se crea igual que con un CSV, con su merchant y número 1), y `xlsxATextoCsv` se sigue probando mientras exista; sigue fuera de `HEREDADOS_A_MANO` (scrum1344 ⑤ y ⑥ en verde). `scrum1905-import-viejo-con-numero` comprueba por la app real que `POST /import` y `/import/preparar` dan el 404 de «no montada» (referencia sembrada y control `sin_fichero` de `/import/analizar`, patrón de `scrum1250b`), y cita los dos tests que prueban hoy la numeración del importador nuevo. Comprobado en ROJO una vez: con `POST /import` montado de nuevo en `dist/` cae «contesta 200» (mutación a mano, revertida; sin guion en git, así que según A3 no cuenta como evidencia) |

## Hallazgos que pasan

- Para S2 (en SCRUM-1962): ningún test comprueba que el `accept` y la zona de arrastrar de la vista previa (`importadorVistaPrevia.js`) sean los correctos.
- Para S1 (c.23214): la fila `ETIQUETA_CAMPO` del 1185 apunta a :137, y hoy está en :83.

## Errores

- jv-j2fz (lo apunta él en c.23214): se salió del tope de contexto por leer enteros `docs/master/SCRUM-1905.md` y `csvImport.js`, y paró a 214k sin empujar.
- Orquestador J (lo escribe él mismo en su decisión de las 17:37Z, c.23217): «en disco sin cargar basta» fue una SUPOSICIÓN suya, no una medición. Medido por jv-j2gb: `SCRIPTS_DEL_DASHBOARD` (`tests/_banco-vistas.mjs:1139-1168`) se compara con el índice, y quitar el `<script>` tumba scrum662 (4), dashboard-colision (1) y scrum1136 (3), esté el fichero o no. Decisión: la opción A.
- `docs/master/SCRUM-1905.md:37` citaba `tests/scrum1905-import-viejo-con-numero.test.mjs`, retirado aquí, y lo cazó scrum976. Se corrige la entrada en el mismo sitio, sin mover líneas, y se deja el commit donde vive el test. En el tercer commit el test vuelve (adaptado al 404) y la entrada se corrige otra vez para decirlo.
- Comprobación que pidió el orquestador: `grep -rln "customers/import" tests scripts` saca 5 ficheros (scrum1136, scrum312, scrum339, `_huerfanos-declarados.mjs`, `_sin-consumir-declarados.json`). Los tres tests se corren con la lista dirigida.
- jv-j2gb: la línea `A9:` de arriba.

**Obligatorio del primer push (#3588, run 47392055876):** 1 rojo de 15.297 — scrum810b: `tests-declarados` 15172 → 15168. La lista `RETIRADAS_A_PROPOSITO` es de S3 y no hay excepción de carril para J2 (ticket a S0 abierto por el orquestador), así que en la parte 1 ningún test se retira: los cinco vuelven adaptados en el tercer commit. Medido por jv-j2gd: el run es del head `22ef6d46456d6cae85f2d968202d051d0339b103` y salió `failure` (leído con `gh run view`); el «1 rojo de 15.297» es del encargo, no lo he recontado. Tras el tercer commit, `testsDeclaradosEn` (`tests/_poblacion-de-tests.mjs`) da 15173 en este árbol y scrum810b sale verde.

- Orquestador J (lo dice él en el encargo del tercer commit): el encargo original mandaba «retirar los tests de la ruta vieja» sin mirar que declarar la retirada es de S3.
- jv-j2gd: el encargo pedía el 404 de `scrum1905-import-viejo-con-numero` «con el arnés con rol del propio fichero» (`reqDeSesion` sobre el router), y lo hice por la app real (`tests/_banco-camino-real.mjs`, sesión del propietario): sacar un handler de `route.stack` no puede ver una ruta que NO está, y el 404 sólo lo da el final de la cadena. Lo digo aquí porque es una desviación del encargo, no un fallo que generalice.

# SCRUM-1955 · El modal viejo del importador, fuera (J2) — parte 2 · 11-dic
**Medido contra:** `origin/main` = `13994ea77e8b3f1db4c00ea60625aaf39cad21ab` · 2026-12-11T14:42:03Z

Rama `scrum-1955b-modal-viejo-fuera-parte-2`, nacida de `7623df6bd`. La empezó jv-j2gf (commit local `a48cc9a6c40e108755ae3ad894685bf1801dabf5`, que no se reescribe; paró a 209k) y la cierra jv-j2gh, su relevo, con `git merge origin/main` (sin conflictos: los 17 ficheros que trajo main no cruzan con los 11 de la rama). **Sin empujar**: ver «Dependencia por guard de otro equipo».

**Skill UI:** cargada · jv-j2gf abrió `yaqu-premium-ui` a las 14:14:39Z, y el subagente que tocó `public/` arrancó a las 14:17:52Z (leído en su transcript). AB6: ningún píxel cambia — las 17 reglas que salen no las pinta nada (0 de 17 con `git grep -lw` en `public/`; control: `csv-oculto` sale en 2 ficheros) y las 10 vivas quedan intactas.

Mutaciones: catálogo → `tests/scrum1756i-panel-j2-sin-style-en-linea.test.mjs`

A9: aviso → cicatriz J2 «leer cinco tests sin medirse: 121k→192k (jv-j2gf, 11-dic; quinta vez)» — no se pudo comprobar: ningún hook del repositorio lee el contexto a mitad de tanda

## Qué sale

- `public/dashboard/js/csvImport.js` (280 líneas). No lo cargaba nadie desde SCRUM-1962, que quitó el `<script>` de `index.html` y la línea de `sw.js` el 10-dic.
- 17 reglas `.csv-*` de `public/dashboard/css/styles.css`, dentro del bloque «J2: SCRUM-1756i», que sólo pintaba ese fichero.
- `xlsxATextoCsv` de `src/modules/system/domain/importarClientes.service.ts`, con `celdaXlsxATexto` y el import de `readSheet`. El CONTROL de `tests/scrum1022-importa-xlsx-real.test.mjs` pasa a medir `leerFichero` del motor. Build con tipos (`tsc -p .`): salida 0, y `dist/…/importarClientes.service.js` ya no lo nombra.

| | reglas |
|---|---|
| **salen (17)** | `.modal-overlay .modal.csv-modal` · `.csv-boton-12` · `.csv-titulo-6` · `.csv-titulo-12` · `.csv-titulo-rechazos` · `.csv-muestra` · `.csv-botonera` · `.csv-flex1` · `.csv-columna` · `.csv-columna-fila` · `.csv-columna-nombre` · `.csv-flecha` · `.csv-columna-aviso` · `.csv-resumen` · `.csv-rechazo` · `.csv-guia-10` · `.csv-rechazos-lista` |
| **se quedan (10)**, las pinta `importadorVistaPrevia.js` (S2) | `.csv-boton-14` · `.csv-boton-8` · `.csv-campo-select` · `.csv-dropzone` · `.csv-dropzone-enlace` · `.csv-dropzone-texto` · `.csv-guia` · `.csv-oculto` · `.csv-pegar` · `.csv-separador` (las 10 aparecen en ese fichero, de 1 a 11 veces cada una) |

## Qué se queda, y por qué

`importarClientes`, `proponerMapeo` y `csvDeRechazos` siguen en el servicio viejo: los usan los 27 `test(` de `tests/scrum312-importador-clientes.test.mjs` (16, 7 y 2 menciones) y los 10 de `tests/scrum884-importador-normaliza-telefono.test.mjs` (3 de `importarClientes`). Que el motor no tiene equivalente lo midió jv-j2gf; yo no lo he vuelto a medir. Retirar un test es de S3 (SCRUM-1967, abierto). El motivo está reescrito en `scripts/_sin-consumir-declarados.json` y `tests/_huerfanos-declarados.mjs`.

## Tests adaptados (ninguno se retira)

`test(` antes → después: scrum1022 5 → 5 · scrum1756i 5 → 5 (hereda `importadorVistaPrevia.js`; su mutación [0] va a ese fichero, verificada por jv-j2gf en una copia, porque el hook de carril no deja editar el fichero de S2) · scrum644 14 → 14 · scrum666b 9 → 9 (fuera `csv-campo`) · scrum985 5 → 5 (fuera las 3 entradas de `csvImport.js`). Además, `scripts/guard-portal-en-la-ficha.mjs` ya no carga `csvImport.js`. `tests-declarados`: 15.646, igual que la base (jv-j2gf, sobre `7623df6bd`).

**scrum644:** la tabla `CENSO_HEREDADO` pasa de 46 a 44 (sale `'csvImport.js': 2`), y el tope baja de 49 a 44. El encargo daba la suma por 49 y mandaba bajarlo; era 46. La holgura de 3 la dejó SCRUM-1828b/c, que llevó settingsView de 3 a 0 sin bajar el tope (está en el comentario del test). Primero el orquestador aprobó dejar el tope en 49. Después corrigió esa decisión (su acuse de la entrega `8b73d7363`, 11-dic): el propio test escribe «El tope es la suma de la tabla, no un número con holgura», y su historial va 57 → 53 → 49. El tope se recalcula a 44, con su línea en ese historial. Antes de dejarlo en 44 lo vi caer con 43: 14 casos, 13 pass y 1 fail, el del tope, que dice «ha subido a 44».

## Dependencia por guard de otro equipo

Hasta que estas dos líneas estén en `main`, la rama no se empuja. El orquestador se las pide a Luis.

1. `scripts/_suelo-contra-main.mjs` (S3), una fila en `RETIRADAS_A_PROPOSITO`: `{ guard: 'ficheros-js-de-public', motivo: 'SCRUM-1955: se retiró csvImport.js, el modal viejo del importador (112 → 111)', fecha: '2026-12-11', antes: 112, ahora: 111 }`. Sin ella, el CONTROL de scrum810b sale rojo.
2. `docs/equipo/dos-equipos.md:154` (S0): quitar `csvImport.js` de la fila J2. Sin ella salen rojos los 2 casos de scrum1480e, y además `node scripts/carriles.mjs de <ruta>` contesta `NO-PUDE-MIRAR` para CUALQUIER ruta (medido en este árbol con `docs/equipo/cicatrices/J2.md`). Si la rama entrara antes en `main`, la tabla de carriles se quedaría ciega para los dos equipos.

## Errores

- Orquestador J (su encargo a jv-j2gf): la suma del 644, «49», era 46. Y su primera decisión, «el tope no se baja», la corrigió él mismo en el acuse: un número derivado se recalcula.
- jv-j2gf: la línea `A9:` de arriba (de 121.743 tras Jira a 191.826 al acabar de leer los tests, sin medirse en medio).
- jv-j2gh: el encargo pedía un `## Parte 2` y uso un `#` con su propia ancla, como la parte 1, porque scrum267 y 1294 parten el registro por el ancla. Es una desviación de forma, no un fallo.
- jv-j2gk: para el control de abajo intenté reponer la línea 154 vieja con `git show HEAD:… > docs/equipo/dos-equipos.md`; lo paró `.claude/hooks/guard-dangerous.sh` antes de correr nada, y lo hice con dos ediciones.

## Cierre de la parte 2 (jv-j2gk, 11-dic)

Las dos líneas de «Dependencia por guard de otro equipo» van en ESTE PR, con las dos excepciones de S0 en §3.4 de `docs/equipo/dos-equipos.md` (PR #3654, en main desde `ed9392ae4`). Antes, `git merge origin/main` con `origin/main` = `bc3aa187e63552ba924e1fa1c0cf6113d659e7a2` (2026-12-11T17:37:04Z, hora de GitHub), sin conflictos; build con tipos, salida 0.

1. `scripts/_suelo-contra-main.mjs`: una fila al final de `RETIRADAS_A_PROPOSITO`, `ficheros-js-de-public`, **113 → 112**, no 112 → 111. Las cifras las dio scrum810b antes de escribirla («HA PERDIDO CONTRA LA BASE DE FUSIÓN: 113 → 112»), y `git ls-tree` da lo mismo: 113 `.js` bajo `public/` en main y 112 en la rama. Main ganó `public/consultoria/particulas.js` después de que se escribiera la excepción.
2. `docs/equipo/dos-equipos.md:154`: fuera `csvImport.js` de la fila J2, y `node scripts/carriles.mjs generar` (3 escritos: `.claude/carriles.json` y `.claude/rules/carril-j2.md` y `carril-s2.md`, que sólo pierden esa ruta). Efecto: `node scripts/carriles.mjs de public/dashboard/js/customersView.js` contesta J2, salida 0. Control: con la línea vieja repuesta, `NO-PUDE-MIRAR` («`csvImport.js` → no existe en el repo»), salida 2.
## Apéndice S0 · 11-dic-2026 · las dos excepciones de carril de la parte 2

**Medido contra:** `origin/main` = `ea872fcf29577aa62269bca014d3f0599e1d3777` · 2026-12-11T16:36:01Z
A9: sin fallo que generalice — tres filas de tabla y el mapa regenerado, comprobados con la sonda de abajo

**Carril:** S0 (la tabla de `docs/equipo/dos-equipos.md`) · **Rama:** `scrum-1955-excepcion-carril` · **Gate:**
commit LOCAL; empuja el orquestador de Luis. Mismo PR que el registro de SCRUM-1967 (las dos piezas tocan las
mismas líneas de §3.4).

**La orden.** Encargo del orquestador de Luis a la S0, 11-dic-2026 (tarde). El equipo de Javier lo pidió por
Entre CEOs a las 16:31:50Z (c.23434, decisión de Javier en el Puente a las 16:19:04Z); el orquestador lo aceptó
por la delegación del fundador (SCRUM-1656 c.21978). Sustituye a lo que pedía c.23422: en vez de un PR de S0/S3
con las dos líneas, J2 las lleva en SU PR de la parte 2.

**Lo que cambia.**

| fichero | qué |
|---|---|
| `docs/equipo/dos-equipos.md` | §3.4: dos filas para J2 (SCRUM-1955) y una para J4 (SCRUM-1967, en su registro) |
| `.claude/carriles.json` | REGENERADO con `node scripts/carriles.mjs generar`: 21 → 24 excepciones; ninguna regla cambia (240) |
| `docs/master/evidencias/SCRUM-1955/sonda-excepcion-carril.mjs` | NUEVO: le da al hook la edición de cada puesto y mira su salida |
| `docs/master/evidencias/SCRUM-1955/sonda-orden-del-pr.mjs` | NUEVO: el motivo de c.23423, reproducido en memoria |

Las dos de J2, tal como quedan: `scripts/_suelo-contra-main.mjs`, sólo AÑADIR en `RETIRADAS_A_PROPOSITO` la
fila de `csvImport.js` (guard `ficheros-js-de-public`, 112 → 111, la de c.23422); y `docs/equipo/dos-equipos.md`,
sólo QUITAR `csvImport.js` de la fila J2 de §3.2 (hoy la línea 154). Las dos se agotan con ese PR. Ni
`csvImport.js` ni la fila de `RETIRADAS_A_PROPOSITO` las toca la S0: son del PR de J2.

**Medido.**

- `node scripts/carriles.mjs comprobar` → «IGUAL a la tabla» antes (21 excepciones) y después (24), salida 0.
- `sonda-excepcion-carril.mjs`, 9 casos. **Antes** de la tabla nueva: 5 casan, 4 no (los tres positivos y el
  límite salen 2: el hook los para). **Después:** 9 de 9. Positivos que pasan (salida 0): J2 sobre
  `_suelo-contra-main.mjs`, J2 sobre `dos-equipos.md`, J4 sobre `dos-equipos.md`. Negativos que paran (salida
  2): J2 sobre `scripts/_suelo-de-la-tanda.mjs` (otro fichero de S3), J1 y J4 sobre `_suelo-contra-main.mjs`,
  J3 sobre `dos-equipos.md`. Control del instrumento: S3 sobre su propio fichero, salida 0.
- 🔴 **El límite, medido y no supuesto:** «J2 sobre OTRA fila de `_suelo-contra-main.mjs`» **pasa** (salida 0).
  La cerradura es por FICHERO: `excepcionPara` (`scripts/_carriles.mjs:202`) compara ruta y puesto, nunca la
  línea, y el hook (`.claude/hooks/carril.mjs:88`) no lee `old_string`. El «sólo una fila» de las dos
  excepciones lo sostiene la revisión del PR, igual que el de todas las demás filas de §3.4. Hacerlo por línea
  es cambiar el hook (J6) y `_carriles.mjs` (S0): no entra en este encargo.
- `sonda-orden-del-pr.mjs`, 3 casos, 3 casan: hoy, 0 errores; con `csvImport.js` fuera de la lista de ficheros
  y la fila 154 intacta, 1 error (`dos-equipos.md:154 · csvImport.js → no existe en el repo`), que es lo que
  deja `carriles.mjs de` en NO-PUDE-MIRAR; con el fichero fuera y la fila editada a la vez, 0 errores.

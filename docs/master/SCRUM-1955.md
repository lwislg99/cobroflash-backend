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

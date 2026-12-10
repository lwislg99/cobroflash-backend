# SCRUM-1962 · el banco de vistas y la carga de `csvImport.js` (S3)

**Medido contra:** `origin/main` = `b47621efcb772615fd55ac5e27d91c1cc408e602` · 2026-12-10T22:24:01Z (hora de GitHub).

A9: sin fallo que generalice — una tanda corrió con una inyección cuyo `Edit` no se había aplicado (fichero sin leer en esa vuelta); lo cantó la propia herramienta, se repitió con `git diff --stat` al lado y la cifra buena es la segunda. Es la casilla 8 de A23, que ya lo pide.

10-dic-2026 · medido sobre origin/main `b47621efc` · worktree `C:/yaqu-wt/s3-10dic-1962` · rama `scrum-1962-banco-sin-csvimport` · sesión S3.

## Lo que pedía el ticket, y por qué NO se quita la línea en este PR

El encargo: quitar `'csvImport.js',` de `SCRIPTS_DEL_DASHBOARD` (`tests/_banco-vistas.mjs`, hoy la línea 1184)
para que J2 pueda borrar el fichero en SCRUM-1955 parte 2.

PASO 0, corriendo (no leyendo). Población: `scrum662`, `dashboard-colision-declaraciones`, `scrum1136` (20 casos).

| variante | resultado |
|---|---|
| base (main) | 20/20 verdes |
| sin la línea del banco, con el `<script>` de `public/dashboard/index.html:389` | **4 rojos**: `scrum662` ×3 (lista ≠ índice) y `dashboard-colision` ×1 |

Ese rojo es el guard haciendo su trabajo (SCRUM-662: el banco tiene que cargar TODO lo que carga el panel, o
mira a ciegas). Quitar la línea sola sería aflojarlo (regla 41). La línea sólo puede salir en el MISMO commit
que el `<script>` de `index.html:389` y la entrada de `public/sw.js:137`, y **esas dos son de S2**
(`.claude/carriles.json`: `public/dashboard/index.html` y `public/sw.js` → S2), no de J2 como suponía el
comentario 23218. La parte 2 de SCRUM-1955 cruza tres carriles: S3 (banco), S2 (índice y `sw.js`) y J2 (el
fichero, sus reglas `.csv-*`, el trinquete y `scrum1756i`).

## Censo: quién se queda CIEGO o cae cuando se retire la carga

Medido por un subagente sobre los 401 ficheros de test que nombran `csvImport`, `SCRIPTS_DEL_DASHBOARD`,
`scriptsDeLaPagina`, `_banco-vistas`, `sw.js` o los declarados (3.256 casos; ninguna tanda ciega; base 0 rojos):

| variante | rojos nuevos |
|---|---|
| B · fuera las TRES líneas de carga (banco + `index.html` + `sw.js`) | 3, todos de `scrum1136` |
| C · B + el fichero borrado | + `scrum1022c` ×1, `scrum985` ×2, `scrum1185` ×1, `scrum1756i` ×2 |

`scrum1136`, `scrum985` y `scrum1022c` medían el **modal viejo**, que desde SCRUM-1955 parte 1 no tiene quien
lo abra (`openImportCsvModal` sin llamador; sus rutas `/import` y `/import/preparar` ya no existen). La pantalla
que ve el profesional —la vista previa, `importadorVistaPrevia.js`— tenía su `accept`, su párrafo y su zona de
arrastrar **sin ningún test** (el hallazgo de J2 en este ticket), y el viaje columna → cliente creado tampoco.

## Lo que SÍ entra (carril S3: tests)

Los tres reapuntados a la vista previa, misma pregunta y misma vara (regla 41: cambia el fichero, no la exigencia):

- `tests/scrum1136-columnas-reconocidas-llegan.test.mjs` — el viaje CSV → motor real de `dist`
  (`leerFichero`/`analizar`/`planConMapeo`/`ejecutarImportacion`) → pantalla real → `/import/ejecutar` →
  cliente creado. Población: `ROLES` del motor (antes `CAMPOS_CLIENTE` del servicio viejo). Cinco casos:
  NIF + móvil + fijo llegan; cada rol llega a su campo; lo mismo tras releer los desplegables (`leerMapeo`);
  cada desplegable ofrece TODOS los roles con rótulo firmado; control negativo de rótulos.
- `tests/scrum985-el-aviso-de-importar-no-promete-excel.test.mjs` — el `accept` que se mide es el de la vista previa.
- `tests/scrum1022c-selector-ofrece-xlsx.test.mjs` — el párrafo y la zona de arrastrar, los de la vista previa.

Rojo/verde (`node docs/master/evidencias/SCRUM-1962/mutar.mjs [--main]`, BASE verde antes de mutar,
centinela al arrancar, restauración byte a byte):

| mutación en `importadorVistaPrevia.js` | tests de esta rama | tests de main |
|---|---|---|
| la propuesta guarda el NIF como «dejar fuera» | MUERE | VIVE |
| `leerMapeo` deja fuera las notas | MUERE | VIVE |
| el desplegable no ofrece «provincia» | MUERE | VIVE |
| `accept` sin `.xlsx` | MUERE | VIVE |
| la zona de arrastrar con un texto no firmado | MUERE | VIVE |

Mutaciones: catálogo → `tests/scrum1136-columnas-reconocidas-llegan.test.mjs`
Mutaciones: catálogo → `tests/scrum985-el-aviso-de-importar-no-promete-excel.test.mjs`
Mutaciones: catálogo → `tests/scrum1022c-selector-ofrece-xlsx.test.mjs`

El guion no lleva lista propia (SCRUM-1387): lee esas tres con `mutacionesDeclaradas` del meta-guard y sólo
añade la columna «tests de main».

Y la comprobación de que ya no dependen de la carga: con la línea del banco quitada (sólo en el árbol,
restaurada después), `scrum1136` + `scrum985` + `scrum1022c` + `scrum1905b` + `scrum1955` dan **28/28 verdes**.
Tras este PR, la retirada de las tres líneas de carga (variante B) deja de tumbar nada fuera de `scrum662` y
`dashboard-colision`, que son justamente los que exigen que vayan juntas.

## Lo que queda, y de quién

- **La línea del banco** (S3) + **`index.html:389` y `sw.js:137`** (S2): un solo commit. Hace falta una fila en
  `docs/equipo/dos-equipos.md` §3.4 para quien lo haga (S0/orquestador la escribe). Lo decide el orquestador.
- **J2, parte 2 de SCRUM-1955:** el fichero, sus reglas `.csv-*`, la fila del trinquete 1185, las filas de
  `scrum1756i` y las tres filas `csvImport.js` de `EXCEL_PERMITIDO` en `scrum985` (hoy son ciertas; caen al
  borrar el fichero, por su suelo).

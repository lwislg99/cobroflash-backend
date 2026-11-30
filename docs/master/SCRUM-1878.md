# SCRUM-1878
**Medido contra:** `origin/main` = `c5590aec1fe05a9171737ab31a482eecf28157a9` · 2026-11-30T08:02:31Z
Versión: 1.2 (SCRUM-1836)

**El hijo QA de la tanda gateada vuelve a caber en la línea de órdenes de Windows, y un hijo que no arranca lo
dice.** Carril J6 (`scripts/staging-gated.mjs`, `scripts/_evidencia-tanda.mjs`). Puesto: jv-j6gv. Enunciado
SCRUM-1878; medición de partida SCRUM-1876 c.22998; decisión del fundador c.23002. 🔴 **La tanda real NO se ha
corrido en este tramo** (abajo, «Lo que no está medido»).

## El defecto, medido hoy

Sonda fuera del árbol, sobre el sha de la cabecera, Windows y node v24.18.0. La lista de `ficherosQa` pasada a
`spawnSync` con `node -e 0`:

| ficheros | caracteres | `status` | `pid` | `error` |
|---|---|---|---|---|
| 1.853 | 87.427 | null | 0 | `ENAMETOOLONG` |
| 200 (control) | 9.320 | 0 | > 0 | ninguno |

El 28-nov eran 1.843 ficheros y jv-j6gu contó unos 90.668 caracteres: sólo comparo el orden de magnitud, no sé
con qué separadores contó. El tope de Windows es 32.767.

## La vía: un patrón que expande node (a), no tramos (b)

El hijo QA recibe `tests/!(a55-window-quote|bot-suite|scrum180-fixtures-nunca-a-meta).test.mjs`, derivado de
`AISLADOS` (`patronSinAislados`). Por qué (a): repartir en tramos serían varios procesos pesados seguidos, y el que
corre detrás de uno pesado crashea con 0xC0000142 (el invariante de `pesadoEsElUltimo`).

- **Línea de órdenes, antes y después:** hijo `qa` 87.427 caracteres sólo de ficheros, y **416 la línea entera**
  ahora. Los otros: `a55` 373, `bot` 366, `scrum180` 392 (medidos con la ruta de este árbol y el temporal de esta
  máquina).
- **Población idéntica, por CONJUNTOS:** el patrón casa 1.853 ficheros y el directorio menos los aislados da 1.853:
  faltan 0, sobran 0. De los 1.856 de `tests/`, los 3 aislados existen y el patrón no los casa.
- **`node --test` de verdad** (no sólo `fs.globSync`): sobre un árbol fabricado con los 3 aislados y tres vecinos de
  nombre parecido, con el patrón corren los tres vecinos y ningún aislado; sin excluir, los seis.
- `_evidencia-tanda.mjs` sigue sin imports. `argsDeHijo` es la única forma de armar los argumentos.

Además, el runner comprueba dos cosas **antes** del turno y de la base, y sale 2 si fallan: que cada línea cabe
(con las banderas reales) y que el patrón casa lo mismo que el directorio.

## Un hijo que no arranca lo dice

- `errorDeArranque(res)`: hay `error` y `pid` 0 (medido con ENAMETOOLONG y ENOENT). ETIMEDOUT y ENOBUFS traen
  `error` y también pid, así que no son esto (medido).
- El runner imprime código y mensaje de todo `res.error`. Si no arrancó dice «NO ARRANCÓ (…)», ya no
  «NO EJECUTÓ · 0 tests», y el recibo lleva `hijos.<clave>.error`.
- `node scripts/verificar-evidencia-tanda.mjs` (la lógica está en `validarEvidencia`; el fichero no se ha tocado):
  «un hijo no arrancó: «qa» → ENAMETOOLONG: …», con la clave `hijo`, o sea el remedio «la tanda NO ES VÁLIDA».
  El mismo recibo sin `error` sigue diciendo «recibo viejo o corrupto»: es el antes, y está en el test.

## Rojo primero, guard y mutaciones

`tests/scrum1878-la-linea-de-ordenes-cabe.test.mjs`, 7 casos. Con la función ya extraída y el comportamiento viejo
(la lista suelta): 6 pasan y 1 cae, «🔴 la línea de órdenes de CADA hijo cabe», nombrando `qa: 88414 caracteres`
(la línea entera, con las banderas al máximo). Con el arreglo: 7/7. Techo: 32.767 menos 4.096 de holgura. Positivo
sembrado: 1.843 rutas largas caen y 200 no, y el borde sale de la constante.

Mutaciones: catálogo → `tests/scrum1878-la-linea-de-ordenes-cabe.test.mjs`

Cinco, con `aplicarUna` de la casa y la base limpia (7 pasan): las cinco mueren por el caso que declaran. Las dos
primeras son «volver a pasar las rutas sueltas», desde la hoja y desde el runner.

## Guards corridos, con población

27 ficheros (161, 182, 188, 197, 199, 237, 239, 249, 258, 265, 267, 268, 419, 702, 711, 824, 850, 854, 976, 1245,
1294, 1599, 1839), 246 casos: 245 pasan y 1 caía, SCRUM-854, porque faltaba este registro. `npm run build`
(con tipos): salida 0. Lo corrido después de escribirlo va en el comentario de entrega de SCRUM-1878.

## Hallazgo, sin arreglar: el límite de 45 minutos del hijo QA

`HEAVY_MS` (`scripts/_timeouts-tanda.mjs`) vale 45 min. Se fijó con el bloque QA en 1.769,7–1.825,4 s (unos 29,5
min, recibos del 2-ago-2026) y «~337 ficheros», según los comentarios del propio código. El hijo corre con
`--test-concurrency=1` y hoy son **1.853 ficheros**, unas 5,5 veces más. Es probable, y **no está medido**, que el
hijo QA arranque y muera por tiempo. No lo he subido ni he usado `GATED_CHILD_TIMEOUT_MS` (orden del orquestador J,
30-nov): el número se decide con una tanda medida.

## Lo que no está medido

- **La tanda real, entera.** La corre otra sesión con el árbol libre (orden del orquestador J, 30-nov): había 2.371
  MB libres, por debajo de los 2.700 que pedía el encargo, y está el límite de 45 min de arriba. Por tanto la
  aceptación «la tanda corre en Windows, recibo válido» **queda abierta**, y los rojos de los gateados siguen sin
  conocerse desde el 2-sep.
- El runner entero no se ha ejecutado con el cambio: necesita el turno de la base. Lo que sí se ha ejecutado son sus
  funciones y `node --test` con el patrón.
- Linux: lo que corra CI. El patrón se expande igual en `fs.globSync`; el tope de 32.767 es de Windows y aquí se
  exige en todas partes.
- `esAbortadoPorTiempo` (`scripts/_margen-tanda.mjs`) toma un ENOBUFS por «abortado por tiempo» (status null y
  SIGTERM, medido en la sonda). No lo he tocado; ahora al menos se imprime el código.

A9: comprobación → `tests/scrum1878-la-linea-de-ordenes-cabe.test.mjs`

## Relevo (jv-j6gx): los cuatro censos del obligatorio de #3526

Medido el 2026-11-30 entre las 08:25:11Z y las 08:31:07Z (cabecera `Date` de GitHub), sobre la rama en `2d26ecc84` y,
después, con `origin/main` = `1f1d3f0e047340d0c6edb6444aeb2645fa89cbd1` fusionado (sin conflictos; el diff de `main` desde
la base son 5 ficheros, y el único que esta rama también toca es `docs/equipo/cicatrices/J6.md`: 50 líneas en main, 52 en el
merge, 0 repetidas). «build + tests (con banco desechable)» del head `2d26ecc84` salió con 4 fallos (c.23054). Rojo primero en
local, sin `dist/`: los tres ficheros, 68 casos, 64 pasan y caen los mismos 4:

| caso | literal (recortado) | qué se ha hecho |
|---|---|---|
| ① scrum719, SCRUM-1395b | «scrum1878-la-linea-de-ordenes-cabe.test.mjs · sin ficha» | `npm run censo:mudez -- --escribir`: 1 medido de 152, VIVO; el diff es una línea, la de este test |
| ② scrum775, SCRUM-1179-B | «NUEVO suelo que el censo NO SABE LEER: scripts/staging-gated.mjs · hijosQueNoCaben · noCaben.length (1 vistos, 0 declarados)» | el suelo se escribe legible: `hijosQueNoCaben` llena un array en vez de encadenar `map` y `filter`. Mismo resultado. NO SÉ LEER 21 → 20, CONECTADOS 240 → 241, NO CONECTADOS 0 → 0 |
| ③ scrum808, SCRUM-1179-B, trinquete | «NUEVO fichero que lee un fichero y lo reescribe con un finally, sobre una ruta que el censo NO sabe resolver: tests/scrum1878-…» | mirado a mano: todo lo que escribe cuelga de `fs.mkdtempSync(os.tmpdir())` y el `finally` sólo borra. Declarado en «opacos» |
| ④ scrum808, SCRUM-1179-B, control positivo y negativo | el mismo fichero, colado en la lista del positivo sembrado | lo cura ③ |

La ② toca `scripts/_evidencia-tanda.mjs` (J6): el encargo prefería esa salida a declararlo, y prohibía a la vez tocar el
arreglo salvo por ③ y ④. He leído la ② como el permiso, porque nombra ese cambio; si no lo era, se deshace y se declara en
«ciegos». No se ha bajado ningún tope ni se ha tocado ningún guard, ni `tests/scrum1878-…`, ni `scripts/staging-gated.mjs`.

**Verdes, con población.** Tras el merge, 20 ficheros (719, 775, 808, 1878, 199, 1245b, 1294, 267, 854, 237, 976, 700 sin
filtro, 824 y los dos 824b, 419, 1839, 702, 745, 1881): 185 casos, 183 pasan, 0 caen, 2 saltos (los dos de 1881, sin
`LIBRO_PG_URL`). `npm run build`, con tipos: salida 0. Las cinco mutaciones del catálogo, con `aplicarUna` y la base limpia
(7 pasan, 0 caen): las cinco mueren, también la primera, que es la que pasa por la función reescrita. `guards:entrada` y la
suite entera por tramos van en el comentario de entrega de SCRUM-1878.

**Lo que no está medido:** la tanda gateada (la corre otra sesión) y el límite de 45 minutos de arriba, que siguen como
estaban; y el meta-guard de mutaciones entero, del que sólo se han corrido las cinco de este test.

A9: comprobación → `tests/scrum808-el-arbol-que-queda-mutado.test.mjs`

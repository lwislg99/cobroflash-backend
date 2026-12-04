# SCRUM-1923 · Dos flakies que tumbaban el obligatorio de otros: scrum1405c ④ y scrum50 (S3)

**Medido contra:** `origin/main` = `8169a3d9bbcdff9a5cda00c90900cbc7da73a8e5` · 2026-12-03T18:28:10Z (Date de GitHub)

A9: sin fallo que generalice — el guard nuevo se cazó a sí mismo en su control positivo: compuse la forma prohibida DENTRO de una plantilla y el patrón la vio (es la trampa de autorreferencia de SCRUM-233/176/168, ya escrita en A23 ②). Lo cazó su propio rojo: dio 24 hallados donde el censo previo decía 21. Rehecho con concatenación y comillas simples.

Mutaciones: catálogo → `tests/scrum1405c-tuberia-bloqueante.test.mjs`
Mutaciones: catálogo → `tests/scrum1923-telefono-de-reloj.test.mjs`

Puesto S3, encargo del orquestador (caza de flakies del 3-dic). Rama `scrum-1923-flakies-1405c-scrum50`. Evidencias en `docs/master/evidencias/SCRUM-1923/`.

## ① scrum1405c ④ — la sonda medía contra un número de otra máquina

**Qué caía.** `tests/scrum1405c-tuberia-bloqueante.test.mjs:245`, en el obligatorio de dos PR de otros:

| PR | job | sin el módulo | con el módulo | motivo del rojo |
|---|---|---|---|---|
| #3545 (scrum-1907b) | `144114367155` | 12, 3, 27, 35 (77) | 0, 2, 9, 9 (20) | pierden 3 pasadas de 4 (medido: como mucho 2) |
| #3552 (scrum-1918) | `144295762202` | 43, 22, 0, 22 (87) | 5, 4, 2, 3 (14) | pierden 4 pasadas de 4 (medido: como mucho 2) |

En los dos, el módulo perdía **4 y 6 veces menos** que la misma máquina sin él, y ninguna pasada llegaba al tope físico de 15. Lo que caía era el tope absoluto de «pasadas que pierden» (2 de 4), el ritmo del 21-oct (3,4 % de pasadas, SCRUM-1405d). Ese ritmo es de la carga del runner, no del módulo:

**Censo** (el instrumento de SCRUM-1405f, `censo-f.mjs`, sin cambios, con sus 7 controles en su sitio): 307 runs de `ci.yml` del 26-nov 10:22Z al 3-dic 16:33Z · 42 sin obligatorio · 29 cancelados · **236 con veredicto**, logs bajados todos (también los verdes) · 234 «④ corrió y pasó», 1 «corrió y cayó» (#3545), 1 CIEGO · **235 traen las dos listas**. El job de #3552 no está: su run se relanzó y el censo lee el último intento. Junto con los de octubre, **977 obligatorios** con las dos listas (`analiza.mjs`, salida en `analiza-salida.txt`):

| censo | jobs | pasadas CON que pierden | máx. CON por pasada | CON/SIN peor | CON < SIN |
|---|---|---|---|---|---|
| 1405d (14-20 oct) | 302 | 41 de 1.208 (3,4 %) | 15 | 0,241 | 302 de 302 |
| 1405f (21-27 oct) | 440 | 137 de 1.760 (7,8 %) | 15 | 0,338 | 440 de 440 |
| dic. (26-nov a 3-dic) | 235 | 80 de 940 (8,5 %) | 15 | 0,293 | 235 de 235 |

El ritmo se ha multiplicado por 2,5 sin una línea de código; el tope por pasada no se ha movido en 3.908 pasadas, y el brazo CON pierde siempre menos que el SIN de su misma corrida.

**La cura.** `juzgarConModulo(sin, con)`: se queda el tope **físico** por pasada (15) y el tope absoluto de pasadas se sustituye por el **control del propio runner**: el módulo tiene que dejar, como mucho, la mitad de lo que pierde la misma corrida sin él (`SIN_ENTRE_CON_MINIMO = 2`). Lo peor medido es un tercio (0,338), así que el margen es de 1,5×. Un módulo roto da CON ≈ SIN (cociente ~1) y cae. No se tocan ni la cobaya, ni las pasadas, ni `decidirCuarto`, ni el orden de los brazos: el juez nuevo se validó sobre corridas medidas así.

**El juez nuevo contra los 977** (`analiza.mjs`): tumba **0** corridas reales (el viejo tumbó 1 del censo, #3545, más #3552). Como «módulo roto» se usó el brazo SIN del job siguiente como si fuera el CON de éste: el nuevo caza **970 de 974**, el viejo 973. Esa simulación es pesimista para el nuevo —empareja dos instantes distintos del runner—; con el módulo roto de verdad, los dos brazos se miden uno detrás de otro en la misma corrida. Las 4 que se le escapan, en `analiza-salida.txt`.

**Rojo primero, simulando runner lento.** Linux no hay en esta máquina (ni distro de WSL ni Docker, medido): ④ se salta aquí con su «NO MEDIDO», como siempre en Windows. El runner lento entra por sus filas reales: el caso «④ el juez» lleva ahora las dos corridas cargadas del 3-dic como verdes, y la mutación #5 del catálogo **vuelve al tope absoluto de 2 pasadas**: con ella el juez cae por esas dos filas (banco `mutar.mjs`, salida en `mutar-1405c.txt`). Ése es el rojo del juez viejo sobre el runner lento, repetible por el meta-guard en cada PR.

**Mutaciones** (BASE sin mutar: 10 tests, 9 pass, 0 fail, 1 saltado): las 9 del catálogo caen, el fichero queda igual byte a byte. Nuevas: sin la comparación con el SIN · `SIN_ENTRE_CON_MINIMO = 1` · vuelta al tope absoluto. Las anclas salen a 2× (código + su propia declaración), como las que ya había.

## ② scrum50 — un teléfono que, una vez de cada 10.000, salía con 7 cifras

**Qué cayó.** Run de main `47118891305` (job `144297284172`), `scrum50-bot-albaranes.test.mjs:114`, «mensaje clásico sin albarán», a las **13:53:20Z**. El siguiente main pasó sin tocar la zona.

**La causa, medida por aritmética y por el log, no deducida:** el teléfono del cliente era `` `34600${stamp % 1000000}` ``, sin rellenar. 13:53:20Z es el segundo de época **1.796.306.000**, múltiplo de 1000: el resto salió < 100 y el número quedó en 6-7 cifras. `normalizePhone` (8-15) devuelve `''`, y entonces:

- paso 1 («Recibido»): `handleTemplateButtonReply` no encuentra al cliente y el acuse sale **«envío SIN merchantId»** (`[WA-0b]` en el log del rojo, ausente en el verde de las 16:25Z);
- paso 2 (texto): `routeIncoming` sale en su `if (!phone) return` **antes** de su `[WA in]`, que no aparece en el log. Nada sale; el test espera sus 6 s y cae.

El mismo patrón estaba en **21 líneas de 20 ficheros** de `tests/`, además en el rango de móvil español ordinario (`+34 600…`), que SCRUM-262 prohíbe y su guard no veía porque sólo mira literales entre comillas.

**La cura.** `tests/_telefono-por-reloj.mjs`: `telefonoPorReloj(carril, stamp)` = `telefonoDePrueba(90.000.000 + carril·10⁶ + stamp % 10⁶)` → 11 cifras SIEMPRE, en el rango imposible de SCRUM-262 (`340 9X XXX XXX`). El carril conserva la separación que daban `34600`, `34601`… Los 21 sitios migrados con `migrar-telefonos.mjs` (cada cadena tenía que aparecer exactamente una vez). Los fijos de otros tests (`telefonoDePrueba(1003)`, `(20000002)`…) quedan por debajo de 90.000.000.

**`tests/scrum1923-telefono-de-reloj.test.mjs`:**
- ① control: con el instante del rojo, la fórmula vieja da `3460042` y `normalizePhone` lo tira; la nueva da `34090000042`. Y para el millón de restos del carril 0, y los bordes de los otros nueve: 11 cifras, rango de prueba, `normalizePhone` no lo toca, sin repetidos.
- ② el guard: ninguna plantilla de `tests/` que empiece por cifras mete un resto (`%`) en un hueco. Lee sin comentarios, declara población (2.047 ficheros) y suelo, y tiene control positivo y negativo compuestos sin plantilla.
- **Rojo antes de migrar** (commit `d0a671f2e`): «② … hallados 21», los 21 del censo. **Verde después** (`6666f47c4`): hallados 0.

**No lo he corrido contra Postgres en local:** en esta máquina no hay ninguno levantado (medido: nada escucha entre 5432 y 56000). Los 20 ficheros cambian una expresión y una línea de import, pasan `node --check`, y el obligatorio los corre con el banco desechable.

## Corrido en local (Windows, node v26.13.1)

- **La tanda completa NO terminó:** Claude Code la paró por falta de memoria en la máquina (2,5 GB libres de 16 GB al mirarlo). Llegó hasta los `scrum18xx`: 6.523 ✔ y 7 ficheros ✖, todos de navegador «44px» (`scrum1841`, `1843`, `1844`, `1847`, `1848`, `1849`, `1850`), que esta rama no toca (ni `public/` ni `src/`). No he medido por qué cayeron; no lo cuento como verde ni como rojo de esta rama.
- **Dirigida, en serie:** los 22 ficheros de test de esta rama más `scrum262*`, `scrum1387*`, `scrum456*` y `scrum113*`: **33 ficheros · 140 tests · 117 pass · 0 fail · 23 saltados** (22 gateados «sin QA_DB_TEST=1 ni LIBRO_PG_URL» y ④ con su «NO MEDIDO» de Windows).
- **Mutaciones:** `mutar-1405c.txt` (9 de 9 caen, BASE 10/9/0/1) y `mutar-1923.txt` (2 de 2 caen, BASE 4/4/0/0).

## Lo que NO sé

- **Por qué el ritmo de pérdida CON sube** (3,4 → 7,8 → 8,5 %). Encaja con runners más cargados; no está medido.
- **Si el tope por pasada (15) es la tubería de 64 KiB:** hipótesis de SCRUM-1405d, sin medir.
- Que scrum50 no tenga OTRA causa además de ésta: el rojo de hoy se explica entero por la del teléfono (los dos síntomas del log), pero sólo hay un rojo.

## Reproducir

`E=docs/master/evidencias/SCRUM-1923` · el censo: `node docs/master/evidencias/SCRUM-1405/j3bw-1405f/censo-f.mjs 2026-11-26T00:00:00Z <dir de logs FUERA del árbol> censo-dic.tsv` · el análisis: `node $E/analiza.mjs . $E/censo-dic.tsv` · las mutaciones: `node $E/mutar.mjs . tests/scrum1405c-tuberia-bloqueante.test.mjs` (y con `tests/scrum1923-telefono-de-reloj.test.mjs`).

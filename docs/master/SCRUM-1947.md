# SCRUM-1947 · 1.8·P1 — El banco de exámenes de la IA: primer lote del banco J (J2)

**Medido contra:** `origin/main` = `908a9bffb8671d5fa935997f095bb61aaa870cde` · 2026-12-11T17:03:48Z (hora de GitHub; 0 commits por detrás).

Versión: El banco de la IA (SCRUM-1946). Sesión: jv-j2gj, carril J2. Decisión de Javier: c.23437 (papeles SINTÉTICOS, los fabrica una sesión J). Orden de Luis: c.23447 (subcarpeta `j/`, el instrumento de S se lee y no se modifica).

## Qué entra

- Cuatro holdouts 100 % sintéticos en `tests/fixtures/banco-ia-importador/j/`, con la forma de `holdout5d.mjs` (`H_CSV` + `H_ESPERADO` con los 8 campos de `CAMPOS`; móviles `+34 6xx/7xx`, fijos en `phone`, `@example.*`, NIF/NIE/CIF con el control calculado con `nifConControl` y comprobado con `nifEsValido`):
  - `holdout-j0.mjs` — **control positivo**: cabeceras canónicas, tres filas limpias.
  - `holdout-j1.mjs` — cabeceras abreviadas y en mayúsculas mezcladas (`TELF.`, `Dir.`, `C.P.`, `Población`, `D.N.I.`), separador coma, teléfonos `(+34) 612.47.10.01`, un fijo con puntos y un nombre en «APELLIDOS, Nombre».
  - `holdout-j2.mjs` — exportación de gestoría: fila de título y fila vacía antes de la cabecera, columnas vacías intercaladas, CP sin el cero (`8014`, `3001`), columna de saldo con «€» que sobra, una fila repetida en mayúsculas.
  - `holdout-j3.mjs` — cabecera genérica `Columna1…Columna6`, separador tabulador, nombre y teléfono en la misma celda, correos con mayúsculas y espacio final, un NIE X, un NIE Y y un CIF.
- El lector `tests/scrum1947-banco-j.test.mjs`: importa del instrumento SOLO lo que exporta (`medirJuego`, `CAMPOS`, `nifEsValido`, `VARIANTES`, `sha256`) y mide cada caso con `medirJuego` y una cinta VACÍA `{ columnas: [] }`. No hizo falta replicar el camino de 0 ediciones: `medirJuego` acepta la cinta vacía (medido con una sonda antes de escribir el lector). Las cifras de la cinta no significan nada aquí y no se anclan.
- La ancla `tests/fixtures/banco-ia-importador/j/ancla-j.json`: por caso, su sha256 y, por variante, `puntos0`, `total`, `sobrantes0` y `perdidasEnSilencio0`. ROJO si un caso baja (menos puntos, más sobrantes, más perdidas en silencio), si cambia el total o el sha256, o si hay un caso medido sin ancla. Un caso que SUBE sale en el TAP para re-anclarlo con su línea en `historial`; no es rojo (el trinquete de S, que pone rojo también la subida, no se ha copiado: el encargo pedía solo la bajada).

## Lo medido (población: 4 casos, 14 filas esperadas, 112 puntos por variante; banco J: puntos0 144 de 224)

| caso | forma | talCual puntos0 | nifValido puntos0 | sobrantes0 | perdidas en silencio | causa de lo perdido (`desglosa`) |
|---|---|---|---|---|---|---|
| J0 | control positivo | 24/24 (100 %) | 24/24 | 0 | 0 | — |
| J1 | abreviaturas, coma, «APELLIDOS, Nombre» | 24/32 (75 %) | 24/32 | 1 | 0 | `fila:importada_sin_emparejar` 8 |
| J2 | gestoría (título, huecos, CP sin cero, €, repetida) | 24/24 (100 %) | 24/24 | 0 | 1 | — |
| J3 | cabecera genérica, tabulador, nombre+teléfono | 0/32 (0 %) | 0/32 | 0 | 0 | `fila:rechazada:sin_nombre` 32 |

Las dos variantes dan lo mismo porque los NIF de estos casos ya llevan el control bien.

- **J1:** el motor lee bien las cabeceras abreviadas, la coma, los teléfonos con puntos y paréntesis y el fijo. Lo único que pierde es la fila «GARCÍA LÓPEZ, Marta»: la importa con el nombre tal cual, el corrector no la empareja con «Marta García López» (8 puntos) y cuenta como sobrante. **No es un fallo claro**: dar la vuelta a «APELLIDOS, Nombre» es una decisión de producto. Pregunta para S, no ticket.
- **J2:** la gestoría la acierta entera: salta el título, ignora las columnas vacías y el saldo, repone el cero del CP y descarta la repetida. La «perdida en silencio» es esa fila repetida, que el motor ignora con razón: `perdidasEnSilencio` del instrumento no distingue una repetida de una fila perdida. Observación para S (el instrumento es suyo).
- **J3: fallo claro.** Con la cabecera genérica, la primera columna (nombre y teléfono juntos) sale `ignorar`, igual que la dirección y la ciudad; las cuatro filas se rechazan `sin_nombre` y se importa 0 de 32. Se ve en la vista previa (rechazadas, no ignoradas), así que no es silencioso. Con UNA edición (el oráculo `puntos1` del instrumento, no anclado) llega a 16/32. **Propuesta de ticket al carril S** con `j/holdout-j3.mjs` como prueba: «con cabecera genérica, una columna "nombre + teléfono" no se reconoce como nombre y el fichero entero se rechaza».

## Rojo-primero

- Con la ancla escrita con 1 punto más de lo medido en cada caso y variante, el test de la ancla cayó con 8 regresiones (4 casos × 2 variantes), salida 1. Después se escribió la ancla real: 4/4 en verde.
- Queda como caso permanente del propio test («rojo-primero permanente»): contra una ancla exacta construida con lo medido da 0 regresiones; con +1 punto, una por caso y variante; con un sha256 cambiado, una; con un caso sin ancla, una.
- Control positivo: J0 tiene que dar `puntos0 === total` y 0 sobrantes en las dos variantes; si falta el fichero, el test dice CIEGO y cae. **No lo he comprobado quitando el fichero**: está leído en el código del test, no ejecutado.

## Lo que NO se ha hecho

- Partes ② (presupuestos) y ③ (fotos de tickets `gasto-*`): no hay motor que las lea (c.23447). El ticket sigue En curso.
- No se ha tocado `tests/_banco-ia-importador.mjs`, `holdout5d.mjs`, `cintas-qwen.json`, `ancla.json` ni `motor.ts`.
- **Pregunta para Luis:** los holdouts `holdout5a.mjs`…`holdout5d.mjs` siguen sin registrar en `JUEGOS` del instrumento (medido en `origin/main` 908a9bffb: `JUEGOS` lleva H, H2, H3a, H3b, H4a y H4b). La cabecera de `holdout5d.mjs` dice que registrarlos «es del carril J/1947»; la orden de Luis de hoy (no modificar el instrumento) manda. ¿Los registra S, o autoriza a J a hacerlo?

Error propio: mi primera versión del caso «rojo-primero» medía contra el `ancla-j.json` del disco, y con la ancla inventada caía también él; ahora construye su propia ancla exacta con lo medido y no depende del fichero.

A9: comprobación → `tests/scrum1947-banco-j.test.mjs`

# SCRUM-1947b · Segundo lote del banco J: catalán, portugués e inglés con duplicados (J2) · 11-dic

**Medido contra:** `origin/main` = `826cab9f730659afc4b84ddad713f303ed074510` · 2026-12-11T18:11:25Z (hora de GitHub; 0 commits por detrás al arrancar).

Re-medido después de `git merge origin/main` sobre `5f2f72e0d403b14dd98880758a76c363313ad4a9` (2026-12-11T18:15:52Z, hora de GitHub): entre medias entró SCRUM-1956p (#3660, `dee0fc185`, toca `motor.ts`: un «;» suelto en una celda no manda sobre el separador). Las cifras salen IGUALES caso a caso con los dos `main`.

Sesión: jv-j2gm, carril J2. Decisión de Javier: c.23458 (tarjeta ⑬, «Lanza el 2.º lote ahora»). Visto bueno del orquestador de Luis: c.23460 (sólo en `j/`, medido contra el main del día).

## Qué entra

- Tres holdouts 100 % sintéticos en `tests/fixtures/banco-ia-importador/j/`, con la forma de `holdout-j1.mjs` (NIF/NIE/CIF calculados con `nifConControl` del instrumento y comprobados con `nifEsValido`; escritos SIN leer `motor.ts` ni los tests de SCRUM-1956n, para que la medida de idiomas siga ciega):
  - `holdout-j4.mjs` — **catalán** (`Nom`, `Telèfon`, `Correu electrònic`, `Adreça`, `Codi postal`, `Població`, `NIF`), separador `;`, dirección con coma dentro, un fijo de Girona, un CIF, un NIE X, el CP `"08036"` entre comillas y «Sra.» delante del nombre de la fila 1 (respuesta correcta: el nombre sin tratamiento).
  - `holdout-j5.mjs` — **portugués** (`Nome`, `Telemóvel`, `E-mail`, `Morada`, `Código postal`, `Localidade`, `Contribuinte`), separador `,`, clientes españoles, teléfonos `612 34 56 78`, `+34 655 482 002`, `00 34 91 548 20 03` (fijo en la columna del móvil) y nueve cifras seguidas, un NIE Y y el CP `06006` sin comillas.
  - `holdout-j6.mjs` — **inglés** (`Name`, `Phone`, `Email`, `Address`, `Postcode`, `City`, `Tax ID`), 6 filas de las que las dos últimas repiten a las personas 1 y 2 con el teléfono escrito de otra forma (`0034622483001`, `(+34) 655-483-002`) y el correo en MAYÚSCULAS; `H_ESPERADO` lleva 4 personas.
- `tests/scrum1947-banco-j.test.mjs`: sólo tres entradas más en `CASOS`. Ni un assert ni la lógica de `regresiones()`.
- `j/ancla-j.json`: J4, J5 y J6 con su sha256 y lo medido. **J2 re-anclado** en `perdidasEnSilencio0` de 1 a 0 (las dos variantes): con SCRUM-1956o su fila repetida es una duplicada cubierta y deja de contar. Así una vuelta a 1 sale en rojo. Va con su línea en `historial`.

## Lo medido (población: 7 casos, 26 filas esperadas, 208 puntos por variante; banco J: puntos0 334 de 416)

| caso | forma | talCual puntos0 | nifValido puntos0 | sobrantes0 | perdidas en silencio | silencio por motivo (`silencio0`) | causa de lo perdido (`desglosa`) |
|---|---|---|---|---|---|---|---|
| J0 | control positivo | 24/24 (100 %) | 24/24 | 0 | 0 | — | — |
| J1 | abreviaturas, coma, «APELLIDOS, Nombre» | 24/32 (75 %) | 24/32 | 1 | 0 | — | `fila:importada_sin_emparejar` 8 |
| J2 | gestoría (título, huecos, CP sin cero, €, repetida) | 24/24 (100 %) | 24/24 | 0 | **0** (era 1) | no cuenta: `duplicada_en_el_fichero:cubierta` 1 | — |
| J3 | cabecera genérica, tabulador, nombre+teléfono | 0/32 (0 %) | 0/32 | 0 | 0 | — | `fila:rechazada:sin_nombre` 32 |
| **J4** | **catalán**, `;`, «Sra.», CP `"08036"` | **31/32 (97 %)** | 31/32 | 0 | 0 | — | `campo:valor_distinto` 1 |
| **J5** | **portugués**, `,`, fijo en «Telemóvel» | **32/32 (100 %)** | 32/32 | 0 | 0 | — | — |
| **J6** | **inglés**, 2 duplicados | **32/32 (100 %)** | 32/32 | 0 | 0 | no cuentan: `duplicada_en_el_fichero:cubierta` 2 | — |

Segundo lote: **95 de 96** puntos por variante. Las dos variantes dan lo mismo porque los NIF ya llevan el control bien.

- **J4:** el motor reconoce las siete cabeceras en catalán, el `;` con la coma dentro de la dirección, el fijo, el CIF, el NIE y el CP con su cero. El único punto perdido es el nombre: importa «Sra. Montserrat Vidal Puig» y la respuesta del banco es «Montserrat Vidal Puig». La fila se empareja (no es sobrante). **No es un fallo claro:** quitar el tratamiento es una decisión de producto, como la vuelta de «APELLIDOS, Nombre» de J1. Es una pregunta para S, no un ticket.
- **J5:** entero, también el fijo que llega en la columna del móvil y el `00 34` con espacios.
- **J6:** entero. El motor ignora las dos repetidas como `duplicada_en_el_fichero` aunque el teléfono venga escrito de otra forma y el correo en mayúsculas, y sus contactos entran por la fila original: `silencioPorMotivo` las da como `cubierta` (2) y no cuentan como pérdida. Ninguna sobra.
- **El instrumento hoy** (`git log -1 origin/main -- tests/_banco-ia-importador.mjs` = `4a963bf51 SCRUM-1956o (S5)`): `perdidasEnSilencio` es la suma de `silencioPorMotivo(tabla, plan).cuentan`; una duplicada cuyos contactos entran todos por una fila importada va a `noCuentan` como `duplicada_en_el_fichero:cubierta`. La columna «silencio por motivo» de la tabla sale de `detalle.silencio0` de `medirJuego`, que el lector **no imprime** (solo puedo añadir casos); la saqué con una sonda de un solo uso, fuera del árbol y sin comitear. Para repetirla: `medirJuego(juego, v, { columnas: [] }).detalle.silencio0`.

## Rojo-primero y control positivo

- Con los tres casos en `CASOS` y la ancla todavía sin tocar, el lector cayó (salida 1) con exactamente tres regresiones: «J4/J5/J6: medido y sin ancla». Con la ancla escrita, 4/4 en verde. Lo mismo después del merge.
- **Control positivo, ejecutado esta vez** (el primer lote lo dejó «leído en el código»): con `holdout-j0.mjs` fuera de `j/`, el lector salió con código 1 (1 de 4 en verde), y el caso del control dijo «CIEGO: falta el control positivo holdout-j0.mjs». El fichero volvió byte a byte (`cmp`) y `git status` no cambió. Lo hice una vez a mano, sin guion en git, así que según la A3 no cuenta como evidencia de mutación.

## Lo que NO se ha hecho

- Euskera y gallego: fuera de este lote (c.23458). No los he añadido.
- No se ha tocado `tests/_banco-ia-importador.mjs`, `holdout5d.mjs`, `cintas-qwen.json`, `ancla.json`, `motor.ts` ni nada de `src/`. Los holdouts 5a-5d los registra S (c.23460).
- 1956q y 1956r no estaban en `main` al medir: si entran, la ancla se re-mide entonces (c.23460).
- La suite entera en local no se ha corrido. Lo corrido está en la entrega de Jira.

## Para el carril S

- No hay ningún fallo claro en este lote. Hay una pregunta de producto: ¿el importador debe quitar «Sr./Sra.» del nombre? (J4, 1 punto).
- J6 es la primera medida ciega de duplicados con grafías distintas: el motor las detecta, y el instrumento de 1956o las cuenta bien. Si en el futuro un cambio las importa o las pierde, el lector sale en rojo.

Error propio: el encargo me pedía el `Medido contra:` del main del que arranqué, y lo escribí así. Pero entre medir y escribir el registro entró en `main` un cambio del motor (1956p). Lo vi porque volví a hacer `fetch` antes de escribir, no porque nada me obligara. Sin el merge y la re-medición, la ancla habría quedado comprobada contra un motor que ya no era el de `main`. Ahora está medida contra los dos.

A9: comprobación → `tests/scrum1947-banco-j.test.mjs`

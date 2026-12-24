# SCRUM-1956 · el banco del importador, desglosado POR CAUSA (S3, instrumento)

**Medido contra:** `origin/main` = `b47621efcb772615fd55ac5e27d91c1cc408e602` · 2026-12-10T22:37:22Z (hora de GitHub).

A9: sin fallo que generalice — un arreglo mío del clasificador (saltar filas ya emparejadas) pasó un caso de `importada_sin_emparejar` a `no_esta_en_el_fichero`, que era FALSO (su fila sí está); lo cazó abrir ese cliente concreto antes de fiarme del cuadre, que seguía cuadrando. Es el «un caso conocido encima de la mesa» de la ficha de S3; el caso quedó como test (`fila:su_fila_la_tomo_otro`).

10-dic-2026 · worktree `C:/yaqu-wt/s3-10dic-1956` · rama `scrum-1956-banco-por-causa` · sesión S3.

SCRUM-1956 es de S1 (curar el motor: ① un NIF inválido invalida el campo, no la fila; ② la pista de la
columna del nombre). Esta entrada es SÓLO el instrumento que lo mide, encargado por el orquestador el
10-dic (plan de la S3 anterior, aprobado tal cual): datos sintéticos, motor real de `dist/`, sin Gemini
ni red, sin dinero, sin flags, nada del merchant 47. No toca `src/` ni el ancla de SCRUM-1949.

## Qué hay

- `tests/_banco-ia-importador.mjs` (S3) · `desglosa(esperado, tabla, plan)`: reparte cada punto perdido en
  UNA causa. Empareja como `corrige` y además sabe de qué fila del plan salió cada cliente, para mirar la
  fila cruda y el rol de cada columna. `medirJuego` lo deja en `detalle.causas0` y `detalle.causasCinta`
  (no en `cifras`: lo anclado siguen siendo los puntos).
- `tests/scrum1956-banco-por-causa.test.mjs` · ① el cuadre sobre la población entera; ② un caso por causa.

Causas (las de fila valen los 8 puntos del cliente; las de campo, 1):

| causa | qué quiere decir |
|---|---|
| `fila:<estado>:<motivo>` | la fila está y el motor no la importa (`rechazada:nif_no_valido`, `rechazada:sin_nombre`, `rechazada:solo_nombre`, `ignorada:duplicada_en_el_fichero`…) |
| `fila:importada_sin_emparejar` | la fila se importa con un nombre que no casa con el esperado |
| `fila:su_fila_la_tomo_otro` | su fila se importó, pero el corrector se la dio a OTRO esperado |
| `fila:no_esta_en_el_fichero` | ninguna fila trae el nombre ni un dato del cliente |
| `campo:columna_<rol>` | el dato está en la fila, en una columna con ese rol, y el campo sale vacío |
| `campo:no_esta_en_la_fila` | el campo sale vacío y el dato no está en la fila |
| `campo:en_otro_campo` | el campo trae el valor esperado en otro campo |
| `campo:valor_distinto` | el campo trae otro valor |
| `campo:sobrante` | el campo trae valor donde se esperaba vacío |

## La tabla: causa → puntos

Población: 6 holdouts (H, H2, H3a, H3b, H4a, H4b) × 2 variantes × 2 medidas = **24 desgloses**, 520 puntos
posibles por variante y medida. «0» = lo que propone el motor sin que nadie toque nada; «cinta» = aceptando
las sugerencias grabadas de Qwen. En los 24, Σ causas = total − ok, y `ok` es el del corrector y el del ancla
(lo exige ①).

| causa | talCual · 0 | talCual · cinta | nifValido · 0 | nifValido · cinta |
|---|---:|---:|---:|---:|
| `fila:rechazada:nif_no_valido` | 256 | 288 | 0 | 0 |
| `fila:rechazada:sin_nombre` | 88 | 48 | 88 | 40 |
| `fila:rechazada:solo_nombre` | 80 | 8 | 24 | 0 |
| `campo:columna_ignorar` | 14 | 32 | 53 | 25 |
| `campo:valor_distinto` | 1 | 3 | 3 | 9 |
| `campo:no_esta_en_la_fila` | 0 | 1 | 1 | 4 |
| `campo:columna_notas` | 0 | 1 | 0 | 1 |
| `fila:su_fila_la_tomo_otro` | 0 | 0 | 0 | 8 |
| `campo:sobrante` | 0 | 0 | 0 | 4 |
| **perdidos (= 520 − ok)** | **439** | **381** | **169** | **91** |
| ok (ancla de 1949) | 81 | 139 | 351 | 429 |

Lo que dice, para S1 (MI LECTURA, sobre estos números):

- **H4 aceptando la cinta, la cifra del registro (16/176):** los 160 puntos perdidos son `fila:rechazada:nif_no_valido`
  (80 en H4a, 80 en H4b). Toda la pérdida es la causa ① de SCRUM-1956.
- **El NIF con la letra mal** es la mayor causa del banco: 256 de 439 sin tocar nada; 288 de 381 con la cinta.
- **La columna del nombre** (②): `sin_nombre` son 88 puntos en H4b sin cinta (los 88 de H4b), en las dos
  variantes; con la cinta bajan a 48/40, todos de H.
- **Columnas en «ignorar»** con datos dentro: de 14 a 53 puntos según variante y medida; con los NIF bien
  calculados es la segunda causa (53 de 169).
- **8 puntos son del CORRECTOR, no del motor** (`nifValido · cinta`, juego H): empareja por subcadena y
  «Comunidad de Propie*tarios*» se queda la fila de «Ríos» (`propietarios` contiene `rios`), así que Juan
  Pablo Ríos sale como ausente teniendo su fila importada. Es un defecto del instrumento de SCRUM-1949
  (S3); no lo arreglo aquí porque movería las cifras ancladas y el registro del cerebro (re-anclar es otra
  tanda, con su línea fechada). Lo dejo nombrado con su propia causa para que nadie lo cuente como fallo
  del motor.

## Un rojo por causa

`tests/scrum1956-banco-por-causa.test.mjs` ②: un fichero sintético por causa, por el motor real, con el
desglose exacto que tiene que salir (`deepEqual` sobre las causas, no un «contiene»), más un control
negativo (el esperado que el motor importa no pierde nada). Nueve casos: `fila:rechazada:<motivo>`,
`fila:ignorada:<motivo>`, `fila:importada_sin_emparejar`, `fila:su_fila_la_tomo_otro`,
`fila:no_esta_en_el_fichero`, `campo:columna_<rol>`, `campo:no_esta_en_la_fila`, `campo:en_otro_campo`,
`campo:valor_distinto`, `campo:sobrante` (el de `<estado>:<motivo>` va con un caso de cada estado).

Mutaciones sobre el clasificador (`node docs/master/evidencias/SCRUM-1956/mutar.mjs`: BASE verde antes de
mutar, centinela al arrancar, restauración byte a byte): **4 de 4 mueren** en el caso que declaran.

Mutaciones: catálogo → `tests/scrum1956-banco-por-causa.test.mjs`

## Medido

- `scrum1956` 12/12 + `scrum1949` 8/8 (20/20, 0 saltos), sobre `dist` construido en este worktree.
- Peso: el desglose va dentro de `medirBanco`, que ya corría en `scrum1949`; no añade una pasada del motor.

---

# SCRUM-1956b · la cura del motor (S1, apéndice)

**Medido contra:** `origin/main` = `b47621efcb772615fd55ac5e27d91c1cc408e602` · 2026-12-10T22:56:07Z (0 commits por detrás).

A9: sin fallo que generalice — el control de «la ley del diccionario sigue en pie» salió ROJO en la base: con una sola cabecera del diccionario el motor no detecta la fila de cabecera y el caso medía otra cosa. Lo cazó correr la base ANTES de curar; el caso lleva ahora su control (`filaCabecera === 1`).

10-dic-2026 · worktree `C:/yaqu-wt/s1-10dic-1956` · rama `scrum-1956-motor-nif-y-nombre`, partida de la de S3 (`scrum-1956-banco-por-causa` @6c4ca0606) · sesión S1. Encargo del orquestador; LOCAL, sin empujar (espera el GO del fundador y una firma de texto, abajo). Sin esquema, sin dinero, sin flags, sin red; nada del merchant 47.

## La cura (`src/modules/system/domain/importadorClientes/motor.ts`)

- **① Un NIF que no vale invalida EL CAMPO, no la fila.** Se descarta y se dice con una duda `{ motivo: 'nif_no_valido', columna, valor }`: lo MISMO que el motor ya hacía con el CP raro (`cp_no_valido`). Ni estado nuevo ni motivo nuevo (el código `nif_no_valido` ya existía, ahora como duda). Un NIF que no vale no es llave de idempotencia; si era la única llave de la fila, la fila sale `solo_nombre`, el motivo que ya existía.
- **② «NOMBRE PARTICULAR» entra al diccionario cerrado** como forma EXACTA (`nombreparticular`). La ley ① del motor (SCRUM-1905: «nada de se parece a») sigue en pie: «NOMBRE COMUNIDAD», «NOMBRE PARTICULARES» o «TELEFONO PORTERO» siguen en `ignorar` (lo ata un control).

## Antes → después (banco de SCRUM-1949, motor real de `dist/`, 12 medidas)

| juego (/88; H /80) | tal cual · 0 ed | tal cual · cinta | NIF válido · 0 ed | NIF válido · cinta |
|---|---|---|---|---|
| H | 8 → 69 | 7 → 19 | 78 = | 21 = |
| H2 | 39 → 64 | 47 → 82 | 69 = | 87 = |
| H3a | 23 → 72 | 23 → 72 | 87 = | 87 = |
| H3b | 3 = | 46 = | 29 = | 61 = |
| **H4a** | **8 → 78** | **8 → 78** | 88 = | 88 = |
| **H4b** | **0 → 77** | **8 → 75** | **0 → 87** | 85 = |
| **H4 → registro** | **8 → 155 /176** | **16 → 153 /176** (0,091 → 0,869) | 88 → 175 /176 | |
| total /520 | 81 → 363 | | 351 → 438 | |

Ninguna cifra baja. Sobrantes 0 y perdidas en silencio 0 en las 12. `edicionesCinta` de H4b baja de 3 a 2: la sugerencia del nombre ya no hace falta, el código lo decide.

Causas (desglose de S3), tal cual · 0 ed: `fila:rechazada:nif_no_valido` 256 → **0**; `fila:rechazada:sin_nombre` 88 → **0**. Lo que queda: `solo_nombre` 88 (80 → 88: ocho puntos de un cliente cuya única llave era el NIF malo), `campo:columna_nif` 41 (el NIF de relleno malo que el esperado «tal cual» todavía espera y el motor ya no guarda: es lo correcto), `campo:columna_ignorar` 24, `valor_distinto` 3, `sobrante` 1 (H4b; ya salía con 1 edición antes: estaba tapado por el 0).

MI LECTURA: H4b dejó de ser ciego hace días; su subida en ② sale de UNA forma de diccionario y no predice otros ficheros. Los ciegos H5 no se han tocado ni medido. El 8 del corrector (`fila:su_fila_la_tomo_otro`, de S3) sigue donde estaba: no es del motor y no lo he tocado.

## Re-anclado (subidas; ningún guard bajado)

- `tests/fixtures/banco-ia-importador/ancla.json`: 16 cifras nuevas (las de arriba) + línea `2026-12-10 · SCRUM-1956 · …` en su historial.
- Registro del cerebro: `node scripts/cerebro/medir-tarea.mjs … --fuente "SCRUM-1956 c.23372"` (el comentario con la medida), prompt comprobado en `v4.mjs` (sha256 6bb2367e…, el mismo del acta anterior), `pruebaReal` intacta. Regenera el acta y `medidas.generado.ts`: 153/176 = 0,869, **bajo el umbral 0,98**: el modelo sigue solo sugiriendo.
- Las fotos de esa medida en `scrum1924` y `scrum1950`: `{2026-12-04, SCRUM-1950 c.23205, 16/176}` → `{2026-12-10, SCRUM-1956 c.23372, 153/176}`; con 1 edición 86 → 155.
- `scrum1956-banco-por-causa` (de S3): su ejemplo de `fila:rechazada:<motivo>` era el NIF malo, que ya no tumba filas. Pasa a una fila con solo el nombre (`solo_nombre`), y el NIF malo queda como caso propio de `campo:columna_nif`. Sus 4 mutaciones siguen muriendo (re-corrido su `mutar.mjs`).

## Rojo primero y mutaciones

`tests/scrum1956b-motor-nif-y-nombre.test.mjs`, 6 casos. Contra el `dist/` de la base: 5 rojos y el control de la ley del diccionario en verde (como debe un control). Con la cura: 6/6.

Mutaciones: catálogo → `tests/scrum1956b-motor-nif-y-nombre.test.mjs`
Mutaciones: una vez → `docs/master/evidencias/SCRUM-1956/mutar-motor.mjs`

BASE verde; **3 de 3 mueren** en su caso: el NIF malo vuelve a tumbar la fila; el NIF se descarta sin la duda; «nombreparticular» sale del diccionario. 0 ciegas; `dist` restaurado byte a byte.

## Medido

- `npm run build` salida 0 sobre el último cambio de `src/`.
- 17 ficheros vecinos (importador, cerebro, banco: 1905, 1905b, 1924, 1925, 1927, 1941, 1941b, 1949, 1950, 1951, 1955, 1956, 1956b, 1975, 1987, 1996, 985): **140/140, 0 saltados**.
- `npm run pre-push`: 39 ficheros (17 guards:entrada + 22 que tumban), salida 0. La primera pasada cayó en `scrum1294` porque el guion de mutaciones aún no estaba en git; verde tras el commit.
- La tanda completa NO la he corrido (sin turno, A6.2): la corre el CI sobre el merge.

## 🔴 Lo que NO está hecho: un texto que firmar (regla 39)

La vista previa (`public/dashboard/js/importadorVistaPrevia.js`, `textoDuda`) **no pinta una duda que no conoce**. Con el motor curado y sin texto, el NIF que no vale se descarta SIN que la persona lo vea. No lo he escrito: es texto que ve el usuario. Literal propuesto, calcado de sus vecinos (`cp_no_valido`, `valor_de_mas`):

    if (d.motivo === 'nif_no_valido') return 'Revisa: NIF/CIF no válido, se importa sin él (' + (d.valor || '') + ')';

**Esta rama no debe empujarse sin ese texto firmado (en la misma rama o antes).** La entrada `nif_no_valido: 'El NIF/CIF no es válido'` del mapa de motivos de FILA queda sin uso (el motor ya no rechaza filas por eso); no la toco.

## Aceptación → dónde se ve

| aceptación (literal, SCRUM-1956) | dónde se ve |
|---|---|
| ① un NIF inválido invalida el campo, no la fila | `tests/scrum1956b-motor-nif-y-nombre.test.mjs` casos ① |
| ② mejorar la pista de la columna nombre | mismo test, casos ② (y su control de la ley del diccionario) |
| ③ … que H4/H4b suban y se re-ancle el trinquete con línea fechada (nunca bajar el guard) | caso ③ del mismo test; `ancla.json` (historial 2026-12-10); `docs/cerebro/medidas/importador.mapeo_columnas.v1.json` |
| (encargo) que la persona vea el NIF descartado | NO HECHO → firma del texto de arriba (fundador u orquestador por delegación), carril S2 para pintarlo |

# SCRUM-1956c · la vista previa dice el NIF descartado (S2, apéndice)

**Medido contra:** `origin/main` = `b47621efcb772615fd55ac5e27d91c1cc408e602` · 2026-12-10T23:05:04Z (hora de GitHub; 0 commits por detrás).

A9: sin fallo que generalice — scrum514 salió verde con la tilde del texto cambiada en el código: exime las plantillas con `{…}` y deja ese cruce al test de la pantalla. Lo cazó probar el guard en rojo antes de citarlo como prueba; el cruce ficha ↔ pantalla lo hace ahora `scrum1956c` (② ficha = constante, ① constante = DOM).

**Skill UI:** no cargada · una línea de texto firmado en una función que ya existe (`textoDuda`); sin CSS, sin marcado nuevo, sin componente.

10/11-dic-2026 · worktree `C:/yaqu-wt/s2-11dic-1956` · rama `scrum-1956-motor-nif-y-nombre-s2`, partida de la de S1 (`scrum-1956-motor-nif-y-nombre` @abfa93701d780782fbeabe69b6a30fdfd8baef17) · sesión S2. Encargo del orquestador (lo llamó «1956b»; esta sección es «c» porque la «b» ya es de S1). LOCAL, sin empujar. Cierra la fila «NO HECHO» de la tabla de S1 de arriba.

## Lo hecho

- `public/dashboard/js/importadorVistaPrevia.js`, `textoDuda`: una línea detrás de la de `cp_no_valido`, letra intacta:
  `if (d.motivo === 'nif_no_valido') return 'Revisa: NIF/CIF no válido, se importa sin él (' + (d.valor || '') + ')';`
- Ficha `docs/microcopy/2026-12-10-SCRUM-1956-duda-nif-importador.md`: **firma del orquestador por delegación del fundador**, SCRUM-1656 c.23373 (no es firma del fundador).
- `tests/scrum1956c-vista-previa-duda-nif.test.mjs`, 2 casos: ① el CSV pasa por el motor REAL de `dist/` y la pantalla REAL (banco de vistas): la fila 2 se marca `imp-fila--duda` y dice «Revisa: NIF/CIF no válido, se importa sin él (12345678A)», con controles de que el motor es el curado; ② el literal consta en SU ficha y la ficha cuenta como firmada.

## Rojo primero y controles

- Sin la línea: ① ROJO («la fila con el NIF descartado NO se marca para revisar»), con sus controles del motor en verde; ② verde.
- Con la línea: 2/2. Con «sin él» → «sin el» en el código: ① ROJO (lo dice con el texto pintado). scrum514 con la cita retirada de la ficha: ROJO (lee la ficha); con la tilde cambiada en el código: verde (plantilla exenta, ver A9).

Mutaciones: catálogo → `tests/scrum1956c-vista-previa-duda-nif.test.mjs`

## Medido

- 12 ficheros vecinos (1949, 1956, 1956b, 1956c, 1924, 1950, 1955, 1905 ×2, 1905b, 514 ×2): **126/126, 0 saltados**, salida 0.
- `npm run pre-push` sobre `af87331ec`: 39 ficheros (17 guards:entrada + 22 que tumban, 170/170), «0 hallazgos · 0 ciegos», salida 0.
- La tanda completa NO la he corrido: la corre el CI sobre el merge.

## Aceptación → dónde se ve

| aceptación (literal, encargo) | dónde se ve |
|---|---|
| una duda nif_no_valido pinta ese texto | `tests/scrum1956c-vista-previa-duda-nif.test.mjs` caso ① |
| y FALLA si se quita la línea | rojo medido arriba; `MUTACIONES_QUE_ME_TUMBAN` del mismo test |
| la ficha y el texto aplicado casan | caso ② del mismo test + caso ① (scrum514 no cruza plantillas) |
| que la persona lo vea en yaqu.app | NO HECHO → tras el GO del fundador y el merge (rama local, sin empujar) |

---

# SCRUM-1956d · el corrector empareja por palabras, no por subcadena (S3, apéndice)

**Medido contra:** `origin/main` = `b47621efcb772615fd55ac5e27d91c1cc408e602` · 2026-12-10T23:33Z (cabecera `Date` de GitHub; 11-dic en Madrid) · 0 commits por detrás.

A9: sin fallo que generalice — la primera regla que escribí casaba las palabras en CUALQUIER orden, y eso empareja pares que la subcadena de antes no emparejaba: habría podido subir una cifra aflojando el corrector por otro lado. Lo cazó escribir el caso ⑤ antes de la cura y preguntarle si la regla nueva era un subconjunto de la vieja; ahora lo es (palabras enteras y SEGUIDAS), y el caso ⑤ lo ata.

11-dic-2026 · worktree `C:/yaqu-wt/s3-11dic-1956d` · rama `scrum-1956d-corrector-exacto`, partida de la de S2 (`scrum-1956-motor-nif-y-nombre-s2` @234756101ed31c38ffc2b1ff565a11e334b9922e) · sesión S3. Encargo del orquestador; LOCAL, sin empujar. No toca el motor. Sin esquema, dinero, flags ni red; nada del merchant 47. Datos 100 % sintéticos.

## El defecto (PASO 0, corrido hoy)

`corrige` emparejaba esperado a esperado: nombre igual y, si no, una SUBCADENA del otro. En H con la cinta, la fila de Juan Pablo Ríos llega con el nombre «Ríos», y «Comunidad De Propietarios…», que va antes en el esperado, se la quedaba (`propietarios` contiene `rios`). Medido hoy en `talCual·H·cinta` y `nifValido·H·cinta`. El fallo era del instrumento, no del motor.

## La regla nueva (`empareja`, en `tests/_banco-ia-importador.mjs`; la usan `corrige` y `desglosa`)

1. Nombre IGUAL (normalizado) para TODOS los esperados antes que nada: lo aproximado que va antes en la lista ya no le quita la fila a lo exacto.
2. Para los que quedan, las palabras de un nombre salen ENTERAS y SEGUIDAS en el otro.

Por qué esta y no el exacto: en los 232 pares del banco (6 juegos × 2 variantes × {0, cinta}), 6 son legítimos y no exactos: «Molina Vidal», «Serra Puig» y «Nuñez Campos» (H con la cinta, en las dos variantes), que llegan solo con los apellidos. El exacto los dejaría ciegos y bajaría el ancla por un defecto del instrumento. La regla elegida es un SUBCONJUNTO de la subcadena (unas palabras seguidas son también una subcadena), así que no empareja nada que antes no emparejara. Censo de pares, viejo contra nuevo: cambian 4, que son los dos de «Propietarios/Ríos» en cada variante.

`desglosa` toma como «ocupadas» todas las filas emparejadas, no solo las de los esperados anteriores. Con dos pasadas, el orden de la lista deja de definir qué fila está ocupada.

## Antes → después (banco entero, 108 cifras, motor real de `dist/`)

El corrector viejo (copia de HEAD) reproduce el ancla en **108/108**. Ese es el control. Con el nuevo cambian **2**, y las dos suben:

| cifra | antes | después |
|---|---:|---:|
| H · tal cual · `puntosCinta` | 19 | **25** |
| H · NIF válido · `puntosCinta` | 21 | **28** |
| las otras 106 | = | = |
| registro (H4 tal cual, aceptando la cinta) | 153/176 | 153/176 |

Desglose de H con la cinta: `fila:su_fila_la_tomo_otro` 8 → **0** en cada variante. La comunidad pasa a su causa real, `fila:rechazada:sin_nombre` (40 → 48). Juan Pablo empareja y solo falla su nombre (`valor_distinto`). En los 24 desgloses, `su_fila_la_tomo_otro` = 0.

## Re-anclado (solo subidas; ningún guard bajado)

- `ancla.json`: 2 cifras y la línea `2026-12-11 · SCRUM-1956d · …` en su historial.
- Re-sellado con `node scripts/cerebro/medir-tarea.mjs --tarea importador.mapeo_columnas --prompt-en …/banco-cerebro/hibrido/v4.mjs` (sha256 6bb2367e…, el del acta anterior) `--fuente "SCRUM-1956 c.23375"` (el comentario con esta medida) `--prueba-real "SCRUM-1879 c.23151:0/192:192"` (intacta). El acta conserva 153/176 y la fecha. Cambian la fuente, la nota, el sha256 del banco y el sello. Así se regenera `src/core/cerebro/medidas.generado.ts`, un fichero GENERADO, no el motor.
- `scrum1924`: la foto de la medida pasa de `c.23372` a `c.23375` (misma fecha, mismo 153/176).
- `scrum1956`: su ejemplo de `fila:su_fila_la_tomo_otro` ERA el defecto. Pasa a dos esperados que casan de verdad, por palabras, con la misma fila («Ana Ríos» y «Juan Ríos» con la fila «Ríos»). La causa sigue existiendo y sigue teniendo su rojo.
- `docs/master/evidencias/SCRUM-1956/mutar.mjs`: el test es ahora un argumento (por defecto, el de 1956).

## Rojo primero y mutaciones

`tests/scrum1956d-corrector-exacto.test.mjs`, 5 casos. Contra el corrector viejo: **4 rojos** (① ese caso, ② los 24 desgloses, ④ lo exacto gana, ⑤ palabras enteras) y el control ③ (los apellidos siguen emparejando) en verde, como debe salir un control. Con la cura: 5/5.

Mutaciones: catálogo → `tests/scrum1956d-corrector-exacto.test.mjs`
Mutaciones: una vez → `docs/master/evidencias/SCRUM-1956/mutar.mjs`

`node docs/master/evidencias/SCRUM-1956/mutar.mjs tests/scrum1956d-corrector-exacto.test.mjs`: BASE verde, **2 de 2 mueren**. Volver a la subcadena tumba ①; quitar la pasada de exactos tumba ④. El de 1956, re-corrido: BASE verde, **4 de 4 mueren**. Árbol restaurado byte a byte (`git status` limpio).

## Medido

- Vecinos (1949, 1956, 1956b, 1956c, 1956d, 1924, 1950): **52/52, 0 saltados**, salida 0, con `dist` reconstruido tras el re-sellado.
- `npm run pre-push` sobre `9a11a074e6e71ada018f59c7d517a5360616b8f4`: 39 ficheros (17 guards:entrada + 22 que tumban, 170/170), «0 hallazgos · 0 ciegos», salida 0.
- La tanda completa NO la he corrido: la corre el CI sobre el merge.

## Aceptación → dónde se ve

| aceptación (literal, encargo) | dónde se ve |
|---|---|
| TEST EN ROJO con ese caso | `tests/scrum1956d-corrector-exacto.test.mjs` ① (rojo en la base, medido arriba) |
| emparejamiento exacto (o la regla más estricta que no deje ciega ninguna fila; justifícala) | `empareja` en `tests/_banco-ia-importador.mjs`; la justificación, arriba; casos ③ y ⑤ |
| volver a la subcadena tiene que tumbar el test | `MUTACIONES_QUE_ME_TUMBAN` del mismo test; corrida arriba |
| vuelve a medir el banco entero; si baja algo, PARA | tabla de arriba: 2 suben, 0 bajan |
| re-ancla con línea fechada y re-sella con medir-tarea | `ancla.json` (historial 2026-12-11); `docs/cerebro/medidas/importador.mapeo_columnas.v1.json` (fuente c.23375) |

---

# SCRUM-1956e · columnas con cabecera fuera del diccionario, decididas por contenido (S1, apéndice)

**Medido contra:** `origin/main` = `b47621efcb772615fd55ac5e27d91c1cc408e602` · 2026-12-10T23:47Z (cabecera `Date` de GitHub; 11-dic 00:47 en Madrid) · 0 commits por detrás.

A9: sin fallo que generalice — la primera simulación del techo, sin regla de competencia, BAJABA dos juegos que la cura no buscaba: «EXPEDIENTE» (H3a, números que pasan por CP) y «TELEFONO PORTERO» (H4b). Lo cazó simular la cura sobre los 6 juegos ANTES de tocar el motor, no solo sobre los dos que tenían que subir; la regla «gana la cabecera reconocida» es la que las deja en `ignorar`, y el caso ④a del test lo ata.

11-dic-2026 · worktree `C:/yaqu-wt/s1-11dic-1956e` · rama `scrum-1956e-columnas-por-contenido`, partida de la punta LOCAL de S3 (`scrum-1956d-corrector-exacto` @5fb6651e7e5a5f347379d7839ed888d29cc8a508, la cadena entera de 1956) · sesión S1. Encargo del orquestador (plan aprobado por él; MI LECTURA, sin firma del fundador). LOCAL, sin empujar. Sin esquema, dinero, flags ni red; nada del merchant 47. Datos 100 % sintéticos. H5 solo se ha medido en cifras (ni cabeceras ni contenido); H6 no se ha visto.

## ① El techo, medido antes de tocar el motor

Sobre los 126 puntos del encargo (NIF válido, 0 ediciones: H3b 58, H5b 32, H2 19, H5c 9, H5d 8), **49 son de columnas validables por contenido**: H2 «Tfnos» 11; H3b 38 («Mov», «Tlfno.», «E-mial», «C.Post» y las 3 filas `solo_nombre` cuya única llave estaba en esas columnas). Los otros 77 no lo son y quedan fuera: dirección y población abreviadas (H2 «Poblac.» 8; H3b «Domic.»/«Pob» 20), H5b 32 y H5d 8 (nombre: `sin_nombre`) y H5c 9 (una columna que no valida como nada).

## La cura (`proponerColumnas`, `src/modules/system/domain/importadorClientes/motor.ts`)

- Una columna con cabecera que NO está en el diccionario cerrado (origen `ninguno`) toma teléfono, correo, NIF o CP si la **MAYORÍA estricta** de sus celdas no vacías valida con UNO solo de los comprobadores que ya existían (`COMPROBADORES`). La mitad justa no basta. Origen `contenido`, el que ya existía; sin estado, motivo, duda ni texto nuevos (la vista previa no pinta nota para `contenido` sin corrección).
- **Competencia**, por CAMPO del cliente (`mobile`, `phone`, `email`, `taxId`, `billingPostalCode`): si otra columna llena ese campo, gana la de cabecera reconocida y, si no la hay, ninguna (la candidata se queda en `ignorar`, para la persona). Las columnas que ya estaban decididas no se tocan.
- MI LECTURA de «el mismo campo»: móvil y fijo son dos campos. Una cabecera RECONOCIDA de teléfono (o de contacto) los reclama los dos, porque el motor reparte cada número en uno u otro sea cual sea la columna. Una columna decidida por contenido reclama lo que dice su contenido: móvil si la mayoría de sus celdas trae un móvil, fijo si la trae de fijo, los dos si no hay mayoría. Así «Mov» (móviles) y «Tlfno.» (fijos) no compiten, y «TELEFONO PORTERO» sigue en `ignorar` en H4b y en el control de 1956b (lo reclama «TELEFONO»/«MOVIL»). Con la lectura «mismo rol», «Mov» y «Tlfno.» se anularían entre sí (H3b subiría mucho menos).
- Sin listas de abreviaturas: la cabecera no se lee. Nombre, dirección y población abreviados, fuera.
- **De paso (lo cazó `scrum1905` · H3a, ya arreglado en esta rama):** una DIRECCIÓN reconocida también llena el CP cuando lo trae dentro (`extraerCliente` lo saca de ahí), así que reclama `billingPostalCode`. Sin eso, «EXPEDIENTE» (48211…) pasaba por CP y pisaba el 48001 de la dirección. Caso ④a2 del test. Las 108 cifras no se mueven con este arreglo.

## Antes → después (banco entero, 108 cifras, motor real de `dist/`)

| cifra | antes | después |
|---|---:|---:|
| H2 · tal cual · `puntos0` / `puntos1` | 64 / 75 | **75 / 82** |
| H2 · NIF válido · `puntos0` / `puntos1` | 69 / 80 | **80 / 87** |
| H3b · tal cual · `puntos0` / `puntos1` | 3 / 33 | **44 / 54** |
| H3b · NIF válido · `puntos0` / `puntos1` | 29 / 48 | **59 / 69** |
| `edicionesCinta` (sentido 0 en el trinquete) | H2 3 · H3b 3 | H2 2 · H3b 4 |
| las otras 96 | = | = |
| registro (H4 tal cual, aceptando la cinta) | 153/176 | **153/176** |

Empeoran: **0**. Sobrantes y perdidas en silencio, 0 en todas. Ley ① intacta (mismo plan con y sin la cinta). H5a-d, solo cifras: sin cambios en ninguna variante.

Logrado **41 de los 49** del techo (NIF válido · 0). Los 8 que faltan son «E-mial» (H3b): compite por el correo con «Teléfono», cabecera reconocida a la que el contenido ya corregía a correo (trae un correo). Gana esa, como dice la regla; para que «E-mial» entre haría falta decidir si una columna CORREGIDA cuenta como «reconocida» para el campo nuevo, y eso no es de este encargo.

`edicionesCinta` de H3b 3 → 4: la cinta de Qwen contestó `ignorar` para «Mov» y «C.Post». Ahora que el código las decide, esa respuesta sale como sugerencia que DISCREPA; `puntosCinta` no cambia. En H2 baja de 3 a 2: la sugerencia de «Tfnos» ya no hace falta.

Desglose (NIF válido · 0): H2 `campo:columna_ignorar` 19 → 8 (solo «Poblac.»). H3b `fila:rechazada:solo_nombre` 24 → **0**; `campo:columna_ignorar` 34 → 28 («E-mial» 8 + «Domic.»/«Pob» 20). Tal cual, H3b `solo_nombre` 80 → 8 (la fila que solo tiene el DNI de relleno malo).

## Re-anclado (solo subidas; ningún guard bajado)

- `ancla.json`: 12 cifras y la línea `2026-12-11 · SCRUM-1956e · …` en su historial (comprobado: ancla = medida en las 108).
- Re-sellado con `node scripts/cerebro/medir-tarea.mjs --tarea importador.mapeo_columnas --prompt-en …/banco-cerebro/hibrido/v4.mjs` (sha256 6bb2367e…, el del acta anterior) `--fuente "SCRUM-1956 c.23377"` `--prueba-real "SCRUM-1879 c.23151:0/192:192"` (intacta). c.23376 es mi primera medida (la tabla de arriba); c.23377, la segunda, tras el arreglo de H3a, con las mismas 108 cifras. El acta conserva 153/176 y la fecha; cambian la fuente, la nota y el sha256 de `motor.ts`. Regenera `src/core/cerebro/medidas.generado.ts`.
- `scrum1924`: la foto pasa de `c.23375` a `c.23377` (misma fecha, mismo 153/176).
- `docs/master/evidencias/SCRUM-1956/mutar-motor.mjs`: el test es ahora un argumento (por defecto, el de 1956b).

## Rojo primero y mutaciones

`tests/scrum1956e-columnas-por-contenido.test.mjs`, 6 casos. Contra el `dist/` de la base: **5 rojos** (① ×2, ③ y ④ por sus controles positivos, ⑤) y el control ② en verde, como debe un control. Con la cura: 6/6. Controles: «Observ.» (fuera del diccionario) con UN número entre textos no pasa a teléfono, y «Notas» (del diccionario) con mayoría de teléfonos sigue siendo notas; una columna mixta (2 teléfonos de 4, la mitad justa) se queda en `ignorar`, y con 3 de 4 sí pasa (control positivo); «Expediente» contra «CP» y «Tel. portería» contra «Teléfono» pierden; dos columnas de correo sin cabecera reconocida, ninguna; móviles y fijos en dos columnas no compiten; dos de móviles sí.

Mutaciones: catálogo → `tests/scrum1956e-columnas-por-contenido.test.mjs`
Mutaciones: una vez → `docs/master/evidencias/SCRUM-1956/mutar-motor.mjs`

`node docs/master/evidencias/SCRUM-1956/mutar-motor.mjs tests/scrum1956e-columnas-por-contenido.test.mjs`: BASE verde, **2 de 2 mueren** (quitar la mayoría tumba ②; quitar el control de competencia tumba ④). El de 1956b, re-corrido sobre el motor curado: BASE verde, **3 de 3 mueren**. `dist` restaurado byte a byte.

## Medido

- `npm run build` salida 0 sobre el último cambio de `src/` (incluido `medidas.generado.ts`).
- Vecinos y `npm run pre-push`: en la sección de resultado de abajo.
- La tanda completa NO la he corrido (sin turno, A6.2): la corre el CI sobre el merge.

## Aceptación → dónde se ve

| aceptación (literal, encargo) | dónde se ve |
|---|---|
| ① MIDE PRIMERO … esa cifra es el techo de esta cura | sección ① de arriba (49 de 126); SCRUM-1956 c.23376 |
| ② TEST EN ROJO y la cura en el MOTOR … SOLO si la MAYORÍA de sus celdas no vacías valida | `tests/scrum1956e-columnas-por-contenido.test.mjs` ①; `proponerColumnas` |
| un CONTROL con una columna «Notas» con teléfonos dentro que NO pase a teléfono | mismo test, caso ② |
| otro con una columna mixta que tampoco | mismo test, caso ③ |
| si dos columnas compiten … gana la cabecera reconocida o, si no hay, ninguna | mismo test, caso ④ |
| ③ 108 cifras antes y después: NINGUNA puede bajar; registro no baja de 153/176 | tabla de arriba (0 empeoran; 153/176) |
| columna_ignorar y solo_nombre de esas columnas, hacia 0 | desglose de arriba: a 0 salvo «E-mial» (8, por la regla de competencia) |
| re-ancla al alza con línea fechada y re-sella con medir-tarea, con un comentario tuyo como fuente | `ancla.json` (historial 2026-12-11); acta con fuente `SCRUM-1956 c.23376` |
| ④ mutaciones (quitar la mayoría, quitar el control) tienen que morir | `MUTACIONES_QUE_ME_TUMBAN`; corrida arriba, 2/2 |
| vecinos y `npm run pre-push` | sección de resultado de abajo |
| (encargo) commit LOCAL listo para empujar | HECHO tras la decisión del orquestador (SCRUM-1656 c.23378): sección «Cierre de la parada» al final |

## 🔴 PARADA: dos aserciones de SCRUM-1905 exigen lo que este encargo cambia

Vecinos (24 ficheros, 207 casos) sobre `aebddaa44`: 204 verdes, 3 rojos, los tres en `tests/scrum1905-importador-motor.test.mjs`. El de H3a era un defecto real de la cura y está arreglado (arriba). Los otros dos NO los toco: piden literalmente el comportamiento que el encargo cambia, y cambiar lo que exige un test no me toca a mí (regla 41). Dejo la pregunta en SCRUM-1956 c.23377:

- «H3b: la cabecera desconocida NO se adivina» exige `ignorar/ninguno` para «Tfno» y «C.Post». Con la cura salen `telefono/contenido` y `cp/contenido`. La cabecera sigue sin leerse: decide el contenido. «E-mial», «Domic.» y «Pob» siguen en `ignorar`.
- «cerebro: si discrepa en una columna que el código YA decidió…» exige una sugerencia `telefono` en «Tfno». Ahora el código ya la decide teléfono y no queda nada que sugerir.

Propuesta: en el primero, el bucle pasa a `[2, 3, 4]` y se añaden `col[1]` = `telefono/contenido` y `col[5]` = `cp/contenido`. En el segundo, la sugerencia se mira en la columna 3 («Domic.», sin decidir) = `direccion`. **Sin esa decisión, la rama no se empuja:** el CI caería en 1905. `npm run pre-push` sale verde (39 ficheros, «0 hallazgos · 0 ciegos»), pero 1905 no está entre ellos.

## Resultado sobre `f48a05ae3bb5704660190eaf361037c673a77291`

- Vecinos, 24 ficheros (1905 ×2, 1905b, 1924, 1925, 1925b, 1927, 1941, 1941b, 1949, 1950, 1951, 1955, 1956, 1956b, 1956c, 1956d, 1956e, 1975, 1987, 1996, 514 ×2, 985): **205/207, 0 saltados**. Los 2 rojos son los de la parada de arriba, y solo esos.
- Mutaciones re-corridas sobre el motor final: 1956e **2 de 2 mueren**; 1956b **3 de 3 mueren**. `dist` restaurado.
- `npm run pre-push`: 39 ficheros (17 guards:entrada, 187/187 · 22 que tumban, 170/170), «0 hallazgos · 0 ciegos», salida 0.

## Cierre de la parada (11-dic-2026, S1, sesión de relevo)

**Decisión:** el orquestador APRUEBA reescribir las dos aserciones de la propuesta de arriba (SCRUM-1656 c.23378, por delegación; NO es firma del fundador), con una condición: por cada aserción cambiada, un CONTROL NEGATIVO equivalente. El nombre solo no decide nunca.

**Hecho, en un commit aparte (`23e39a15c`), solo en `tests/scrum1905-importador-motor.test.mjs`:**
- «H3b: la cabecera desconocida NO se adivina»: el bucle de `ignorar/ninguno` pasa a `[2, 3, 4]` (E-mial, Domic., Pob) y se exigen `Tfno` = `telefono/contenido` y `C.Post` = `cp/contenido`. Control negativo, caso nuevo «H3b CONTROL»: `H3B_SIN_VALIDAR`, la MISMA cabecera y las mismas filas, con «Tfno» y «C.Post» llenas de texto que no valida → las dos siguen `ignorar/ninguno`, y ninguno de los 3 clientes sale con móvil, fijo ni CP.
- «cerebro: si discrepa…»: «Tfno» ya es `telefono/contenido` y no lleva sugerencia; la sugerencia se mira en «Domic.» (`direccion`, `discrepa: false`). Control negativo en el mismo caso: con el mismo modelo falso sobre `H3B_SIN_VALIDAR`, «Tfno» y «C.Post» siguen en `ignorar` y SIN sugerencia (el contenido desmiente al modelo), con «Domic.» = `direccion` como control positivo de que el modelo sí se consultó.

Mutaciones: catálogo → `tests/scrum1905-importador-motor.test.mjs`
Mutaciones: una vez → `docs/master/evidencias/SCRUM-1956/mutar-motor.mjs`

`node docs/master/evidencias/SCRUM-1956/mutar-motor.mjs tests/scrum1905-importador-motor.test.mjs`: BASE verde, **3 de 3 mueren**. Decidir por el NOMBRE («Tfno» → teléfono, «C.Post» → CP, valide o no) tumba los dos controles negativos, y solo esos dos (el caso positivo de H3b sigue verde con esa mutación: los controles discriminan). Quitar la comprobación de la sugerencia contra el contenido tumba el del cerebro. `dist` restaurado. `meta-guard-mutaciones --solo-censo`: salida 0, sin ciegos.

**Resultado sobre `23e39a15c85c61916f5f44148ae4e92bb9b13c90`:**
- 1905 (motor): 23/23.
- Vecinos, los mismos 24 ficheros: **208/208, 0 saltados, 0 todo** (207 de antes + el caso de control nuevo).
- `npm run pre-push`: 39 ficheros (17 guards:entrada · 22 que tumban, 170/170), «0 hallazgos · 0 ciegos», salida 0.
- LOCAL, sin empujar. Empujar la cadena 1956 → 1956e sigue esperando el GO nominal del fundador.

## SCRUM-1956f (H6 ciego) · S5, 10-dic-2026 23:49Z (hora de GitHub)

**Medido contra:** `origin/main` = `b47621efcb772615fd55ac5e27d91c1cc408e602` · 2026-12-10T23:49:25Z
A9: comprobación → `tests/scrum1294-a9-leccion-en-a10.test.mjs`

> Lo que salió mal, contado por mí: la primera versión de este registro decía «Mutaciones: una vez»
> de cinco controles corridos A MANO en copias, sin guion en git. El pre-push lo tumbó (scrum1294:
> «el guion no está en git: la mutación no se puede repetir»), y con razón: es la regla de A3. El
> guard no se ha tocado; los cinco controles pasaron a `--autoprueba`, dentro del mismo script.

**Encargo (orquestador, una línea):** construir un examen CIEGO, H6, para la IA del importador de
contactos, con la forma del banco y formatos que H1–H5 no tienen; guardarlo fuera del repo; meter en
el repo solo un ejecutor que imprima cifras agregadas y la huella; pasarlo una vez contra `origin/main`
y una vez contra la punta local de S3 `5fb6651e7e5a5f347379d7839ed888d29cc8a508`. Para qué: que una
subida en H1–H5 no se lea como generalización cuando solo es ajuste a exámenes ya vistos.

### Qué hay y dónde

- **El examen, FUERA del repo:** `D:/MILLONARIO/cobroFlash/banco-ciego-h6/` (6 juegos, 41 clientes,
  328 puntos; `LEEME.md` dentro). Datos inventados del todo: nombres ficticios, `@ejemplo.test`,
  teléfonos ficticios, NIF/NIE/CIF con el control calculado (40/40 válidos para `nifEsValido`). Nada
  del PILOTO-1 ni de nadie real. No se ha enseñado a S1, S3 ni al orquestador, ni a ninguna IA externa.
- **Lo que tiene que H1–H5 no tienen** (dicho en general; el detalle es el examen): cabeceras en otros
  idiomas (inglés de agenda de correo, catalán, euskera, portugués), separadores que el banco no usa
  (coma con comillas, barra vertical), una cabecera partida en dos filas, un fichero sin cabecera en
  ningún sitio, celdas numéricas en un XLSX y filas basura de otros tipos.
- **El ejecutor, en el repo:** `scripts/banco-ciego-h6.mjs` (fila S5 en `docs/equipo/dos-equipos.md`
  §3.3). Usa el motor COMPILADO (`dist/`) y el corrector del banco (`tests/_banco-ia-importador.mjs`)
  del árbol que se le pase con `--arbol`. Imprime solo cifras por juego y la huella del conjunto.
  Corta la red antes de cargar el motor.
- **La huella congelada del conjunto:** `cf7e56247804a4b8bbebff442b357125daa7df209d627fceef97d4f4acfeba1f`.

### Controles del instrumento (corridos, no leídos)

Antes de medir, el ejecutor exige que la respuesta perfecta saque 328/328 y la vacía 0/328, que los
NIF sean 40/40 válidos, y que su réplica dé las mismas cifras que `medirJuego` del banco sobre los
juegos del propio banco (segunda sonda). En los dos árboles salió **6/6**. Y sale CIEGO (código 2,
«esto NO es un 0») en estos cinco casos, que el propio script provoca con `--autoprueba` (base sin
mutar primero; la copia de H6, en un temporal del sistema que se borra al acabar):

| caso | salida |
|---|---|
| base sin mutar | EXIT=0 |
| `--dir` que no existe | EXIT=2 · «no encuentro el directorio de H6» |
| `--arbol` sin `dist/` | EXIT=2 · «el árbol … no tiene motor» |
| un byte añadido a un juego (en la copia) | EXIT=2 · «la huella de H6 no coincide» |
| un juego quitado (en la copia) | EXIT=2 · «faltan 1 y sobran 0» |
| réplica mutada (puntos1 = puntos0) | EXIT=2 · «la réplica no coincide» |

`node scripts/banco-ciego-h6.mjs --autoprueba` → «6/6 casos como se esperaba» · EXIT=0, con el
`dist/` de `origin/main`.

Mutaciones: una vez → `scripts/banco-ciego-h6.mjs`

### La medida (una pasada en cada árbol)

`dist/` compilado en cada árbol con `tsc` (EXIT=0 y 0 `error TS` en los dos). La punta, en un árbol
APARTE (`C:/yaqu-wt/s5-11dic-h6-punta`, desligado en `5fb6651e7`), sin tocar el de S3.

| juego | clientes | `origin/main` b47621efc · puntos0 | puntos1 (1 edición) | punta 5fb6651e7 · puntos0 | puntos1 (1 edición) |
|---|---|---|---|---|---|
| H6a | 7 | 0/56 | 0/56 | 0/56 | 0/56 |
| H6b | 7 | 0/56 | 0/56 | 0/56 | 0/56 |
| H6c | 6 | 0/48 | 0/48 | 0/48 | 0/48 |
| H6d | 7 | 0/56 | 42/56 | 0/56 | 42/56 |
| H6e | 7 | 40/56 | 47/56 | 40/56 | 47/56 |
| H6f | 7 | 0/56 | 26/56 | 0/56 | 26/56 |
| **TOTAL** | **41** | **40/328 (12,2 %)** | **115/328 (35,1 %)** | **40/328 (12,2 %)** | **115/328 (35,1 %)** |

En los dos árboles: sobrantes 0 y 0, pérdidas en silencio 0, intentos de red 0, 41 de 41 clientes
medidos y 0 juegos con error. `motor.js` distinto en cada árbol (sha256 `961200aa…450d` en main,
`b307ef90…e7b3` en la punta) y el mismo resultado.

**Lectura (MI LECTURA, no un diagnóstico del motor, que no he leído):** el cambio de la punta no mueve
H6 ni un punto. Con 0 ediciones, el motor solo saca puntos en uno de los seis formatos nuevos. Los
ceros sin sobrantes y sin pérdidas en silencio dicen que en esos juegos no se importa ninguna fila y
que tampoco se enseña ninguna como perdida con datos de contacto. Por qué, no lo sé: para saberlo
habría que mirar el motor o enseñar el examen, y ninguna de las dos cosas le toca a este puesto.

### Cómo se vuelve a pasar

    node scripts/banco-ciego-h6.mjs --arbol <árbol con dist/ compilado>

Lo pasa quien NO toca el motor. Si una subida de H1–H5 no se ve aquí, es ajuste a lo visto.

### Aceptación → dónde se ve

| aceptación (del encargo) | dónde se ve |
|---|---|
| H6 con 4–6 ficheros, datos inventados y la forma del banco | `D:/MILLONARIO/cobroFlash/banco-ciego-h6/` (fuera del repo a propósito; `LEEME.md`) |
| en el repo, solo el ejecutor con cifras agregadas y la huella | `scripts/banco-ciego-h6.mjs` |
| falla CERRADO si no encuentra lo que necesita | la tabla de controles de arriba (cinco casos, EXIT=2) |
| una pasada contra `origin/main` y otra contra `5fb6651e7` | la tabla de la medida de arriba |

### Re-medida tras 1956e en main (ad1c59d51, 11-dic-2026) · medido por S2

**Medido contra:** el merge `ad1c59d517c820a74ed29e4e7585010ae528d565` de esta rama, que trae `origin/main` =
`d2de7ed450154d5cc8dbc37592e16337cffc7585` con SCRUM-1956e (#3631) dentro · 11-dic-2026.
`node scripts/banco-ciego-h6.mjs` con sus argumentos por defecto, `dist/` compilado en ese árbol (`npm run build`, EXIT=0).
`motor.js` sha256 `32b31dd9ef80fffb920538adbd5cf21bb9340ead2204c25300b94c46a896889d`; huella de H6 «✔ coincide con la congelada».
Control del instrumento: respuesta perfecta 328/328, respuesta vacía 0/328, réplica igual a `medirJuego` en 6/6.

| juego | clientes | puntos0 | puntos1 (1 edición) |
|---|---|---|---|
| H6a | 7 | 25/56 | 36/56 |
| H6b | 7 | 0/56 | 0/56 |
| H6c | 6 | 0/48 | 0/48 |
| H6d | 7 | 0/56 | 42/56 |
| H6e | 7 | 49/56 | 56/56 |
| H6f | 7 | 0/56 | 40/56 |
| **TOTAL** | **41** | **74/328 (22,6 %)** | **174/328 (53,0 %)** |

Sobrantes 0, pérdidas en silencio 0, intentos de red 0, 41 de 41 clientes medidos, 0 juegos con error.

La tabla de arriba sigue siendo verdad para sus dos árboles (`b47621efc` y `5fb6651e7`). Lo que ya no describe
`main` desde el 11-dic-2026 es su lectura («el cambio de la punta no mueve H6 ni un punto»): con 1956e
dentro, H6 pasa de 40/328 a 74/328 sin editar y de 115/328 a 174/328 con una edición. Suben H6a, H6e y H6f;
H6b, H6c y H6d no se mueven.
---

# SCRUM-1956g · la pista del modelo no discute lo que el código ya decidió (S1, apéndice)

**Medido contra:** `origin/main` = `b47621efcb772615fd55ac5e27d91c1cc408e602` · 2026-12-11T00:17Z (cabecera `Date` de GitHub) · 0 commits por detrás.

A9: sin fallo que generalice — el control negativo de (ii) salió rojo con la regla puesta: «NOM.» con nombres junto a una columna «Nombre» reconocida perdía su pista por la COMPETENCIA, no por (ii). Era la regla funcionando; el fixture no aislaba lo que decía medir. Se cambió el fixture (sin «Nombre» reconocida), no la regla.

11-dic-2026 · worktree `C:/yaqu-wt/s1-11dic-1956g` · rama `scrum-1956g-pista-que-contradice`, partida de la punta LOCAL `725425ca6ac7fa0098e509d4e9cccaac7a615ecf` (cadena 1956 → 1956e) · sesión S1. Plan de S3 aprobado por el orquestador; las dos decisiones de abajo son suyas, por delegación (MI LECTURA: ninguna es firma del fundador). LOCAL, sin empujar. Sin esquema, dinero, flags ni red; nada del merchant 47; datos 100 % sintéticos. Ni el prompt del modelo, ni H5/H6, ni las cintas de S3.

## El defecto (PASO 0, corrido hoy, el de S3)

Con la cinta de Qwen, aceptar la pista RESTABA: NIF válido, H 78 → 28 («Nombre» → ignorar y «Apellidos» → nombre, los roles corridos una columna); H3b 59 → 61 aceptando todas y 77 sin las que discrepan («ignorar» sobre «Mov» y «C.Post», decididas por contenido); H4b 87 → 85 incluso sin discrepa («teléfono» sobre «TELEFONO PORTERO», que pisaba el fijo de «TELEFONO»).

## Decisiones del orquestador sobre esta rama

- **B, no A** (respuesta a mi pregunta; 11-dic): en una columna decidida por el DICCIONARIO solo se tiran «ignorar» y el rol que reclama un campo que ya llena otra cabecera reconocida. El resto se queda con `discrepa: true` («se marca para preguntar», diseño de SCRUM-1905): `tests/scrum1905-importador-motor.test.mjs:369` NO se toca.
- **La competencia, en CUALQUIER columna** (añadido de S3, 1956h): una pista que reclama un campo que ya llena otra cabecera reconocida se tira, sea cual sea la columna. Es la de 1956e: gana la cabecera reconocida.

## La regla (`laPistaSeTira`, `src/modules/system/domain/importadorClientes/motor.ts`)

Se tira la pista si:
1. es un rol comprobable que el contenido desmiente (ya existía, SCRUM-1905);
2. **(ii)** es un rol de TEXTO (nombre, apellidos, dirección, ciudad, provincia) y la mayoría estricta de las celdas valida con ALGUNO de los comprobadores (teléfono, correo, NIF, CP). «notas» y «contacto» fuera: llevan teléfonos y correos;
3. **(i)** la columna la decidió el CONTENIDO: origen `contenido`, o la que el contenido dejó en `ignorar` porque una cabecera reconocida ya llena su campo (`decididasEnIgnorar`, que calcula `proponerColumnas`). Las que perdieron sin reconocida delante («ninguna gana») NO cuentan: son de la persona, y ahí la pista ayuda («E-mial»);
4. es «ignorar» sobre una cabecera reconocida;
5. reclama un campo que ya llena OTRA columna de cabecera reconocida (`camposQueLlena`, que ahora también da `name` para nombre/apellidos, `billingCity` y `billingProvince`; en la competencia de 1956e no cambian nada, porque una candidata por contenido solo reclama correo, teléfonos, NIF o CP).

MI LECTURA: una dirección SUGERIDA reclama solo la dirección, no el CP (la reconocida sigue reclamando los dos). Si no, «Domic.» = dirección se tiraría al lado de una columna «CP» reconocida. Lo ata el caso «competencia» del test.

Sin listas de cabeceras, sin «se parece a», sin cambiar la ley ①: el plan con y sin cerebro sigue siendo el mismo (`mismoPlanConCinta` en las 12 medidas).

## Antes → después (banco entero, motor real de `dist/`, métrica DOBLE)

0 ed / 1 ed / cinta (todas) / cinta (sin `discrepa`):

| juego | tal cual antes | tal cual después | NIF válido antes | NIF válido después |
|---|---|---|---|---|
| H | 69 / 69 / 25 / 69 | **69 / 69 / 69 / 69** | 78 / 78 / 28 / 78 | **78 / 78 / 78 / 78** |
| H2 | 75 / 82 / 82 / 82 | = | 80 / 87 / 87 / 87 | = |
| H3a | 72 / 77 / 72 / 72 | = | 87 / 87 / 87 / 87 | = |
| H3b | 44 / 54 / 46 / 62 | **44 / 54 / 62 / 62** | 59 / 69 / 61 / 77 | **59 / 69 / 77 / 77** |
| H4a | 78 / 78 / 78 / 78 | = | 88 / 88 / 88 / 88 | = |
| H4b | 77 / 77 / 75 / 75 | **77 / 77 / 77 / 77** | 87 / 87 / 85 / 85 | **87 / 87 / 87 / 87** |

Las cifras de 0 y 1 edición: **ninguna cambia**. Aceptando la pista ya no se pierde nada respecto de 0 ediciones en ninguno de los 12 (control (a) de S3). Sobrantes 0. Las pistas que quedan: «Poblac.» = ciudad (H2), «FECHA» = notas (H3a), «E-mial» = correo y «Domic.» = dirección (H3b); ninguna con `discrepa`. Las que se van además de las del defecto: «Comercial», «TECNICO ASIGNADO» y «HORARIO PREFERIDO» = contacto (reclaman correo/teléfono ya llenos); no movían ningún punto.

H5 (cintas nuevas de S3, rama 1956h): NO medido aquí; no he copiado sus ficheros.

## Re-anclado (solo subidas; ningún guard bajado)

- `ancla.json`: 108 cifras, cambian 16 (6 `puntosCinta` suben; 10 `edicionesCinta`, sentido 0), **0 empeoran**; línea `2026-12-11 · SCRUM-1956g · …` en el historial.
- Registro (H4 tal cual, aceptando la cinta): **153 → 155/176**. Re-sellado con `node scripts/cerebro/medir-tarea.mjs --tarea importador.mapeo_columnas --prompt-en …/banco-cerebro/hibrido/v4.mjs --fuente "SCRUM-1956 c.23379" --prueba-real "SCRUM-1879 c.23151:0/192:192"`. c.23379 = mi texto, pegado por el orquestador (esta sesión no tiene Rovo). Regenera `src/core/cerebro/medidas.generado.ts`.
- Las dos fotos del registro: `scrum1924` (fecha 2026-12-11, c.23379, 155/176) y `scrum1950` (155/176).
- Instrumento: `tests/_banco-ia-importador.mjs` añade a `detalle` (no se ancla) `puntosCintaSinDiscrepa` y `sugerenciasCinta`.

## Rojo primero y mutaciones

`tests/scrum1956g-pista-que-contradice.test.mjs`, 5 casos. Contra el `dist/` de la base: **5 rojos**, cada uno en su aserción objetivo (los controles de delante, en verde). El fixture de (ii) se cambió DESPUÉS de esa corrida (lo del A9 de arriba) y no se ha re-corrido contra la base; que mide (ii) lo prueba la mutación que la quita. Con la regla: 5/5. Controles: la pista sobre una columna SIN decidir se conserva («Domic.» = dirección); dos columnas de correo que pierden entre sí conservan la suya; las mismas cabeceras «NOM.»/«DOMIC.»/«POBL.» con texto conservan nombre/dirección/ciudad; «Nombre» → notas sigue con `discrepa: true`; sin cabecera reconocida de teléfono, la pista «teléfono» sobre «Avisos» se queda; en el banco, «Poblac.» = ciudad (H2), «Domic.» y «E-mial» (H3b) se conservan en las dos variantes.

Mutaciones: catálogo → `tests/scrum1956g-pista-que-contradice.test.mjs`
Mutaciones: una vez → `docs/master/evidencias/SCRUM-1956/mutar-motor.mjs`

`node docs/master/evidencias/SCRUM-1956/mutar-motor.mjs tests/scrum1956g-pista-que-contradice.test.mjs`: BASE verde, **4 de 4 mueren**. Quitar (ii) tumba SOLO el caso del fixture «NOM.»/«DOMIC.»/«POBL.» (control (c) de S3). Quitar (i), «ignorar» sobre reconocida o la competencia tumba cada una lo suyo.

## Medido

- `npm run build` salida 0 sobre el último cambio de `src/` (incluido `medidas.generado.ts`).
- Vecinos y `npm run pre-push`: sección de resultado de abajo.
- La tanda completa NO la he corrido (sin turno, A6.2): la corre el CI sobre el merge.

## Aceptación → dónde se ve

| aceptación (literal, encargo) | dónde se ve |
|---|---|
| ① TEST EN ROJO y una REGLA en el motor (no una lista) | `tests/scrum1956g-pista-que-contradice.test.mjs` (5 rojos sobre la base); `laPistaSeTira` en `motor.ts` |
| (i) contradice una columna decidida por CONTENIDO, «ignorar» incluido | mismo test, caso (i) |
| (ii) rol no validable sobre celdas que validan como teléfono, correo, NIF o CP | mismo test, caso (ii) |
| el caso del DICCIONARIO (H), con la misma regla | caso (dic); alcance B del orquestador (solo «ignorar» y campo ya lleno) |
| ② (a) aceptando ≥ 0 ediciones en cada juego y variante | caso «banco», 12 de 12; tabla de arriba |
| (b) fixture «NOM.», «DOMIC.», «POBL.» con teléfonos y NIF | caso (ii) |
| (c) una mutación que quite la regla tumba (b) | `MUTACIONES_QUE_ME_TUMBAN`, 2ª entrada; corrida arriba |
| control negativo: sugerencia CORRECTA sobre columna no decidida se CONSERVA | caso «banco» («Poblac.» = ciudad en H2) y los controles de cada caso |
| ③ métrica DOBLE; ninguna cifra de 0 y 1 edición baja | tabla de arriba (`puntosCintaSinDiscrepa` en el banco); 0 bajan |
| re-ancla con línea fechada y re-sella con medir-tarea, comentario como fuente | `ancla.json` (2026-12-11 · SCRUM-1956g); acta con fuente `SCRUM-1956 c.23379` |
| ④ vecinos y `npm run pre-push`; apéndice; commit LOCAL sin empujar | sección de resultado de abajo; este apéndice |
| ⑤ aviso al orquestador con la punta y la tabla | mensaje al orquestador tras el commit |

## Resultado (árbol final, con el re-sellado y el build)

- Vecinos, 25 ficheros (los 24 de 1956e + 1956g): **213/213, 0 saltados, 0 todo**. 1905:369 intacta y verde.
- Mutaciones: 1956g **4 de 4 mueren**; 1956e **2 de 2**; 1905 **3 de 3**. BASE verde en las tres; `dist` restaurado.
- `npm run pre-push`: 39 ficheros (17 guards:entrada · 22 que tumban, 170/170), «0 hallazgos · 0 ciegos», salida 0.
- LOCAL, sin empujar: va encima de la cadena 1956 → 1956e, que espera el GO nominal del fundador.

## Al empujar la cadena (11-dic-2026, S1): los teléfonos de prueba y SCRUM-262

Decisión de S1, **revisada por el orquestador** (11-dic, por mensaje; MI LECTURA: no es firma del fundador).

- **Qué cayó.** El PR #3631 (1956e) salió rojo en el CI por `tests/scrum262-telefonos-de-prueba.test.mjs`. Había cinco teléfonos de rango real escritos en campos de teléfono, en tests de la cadena: `scrum1956-banco-por-causa` :121 y :167, `scrum1956b-motor-nif-y-nombre` :58 y `scrum1956e-columnas-por-contenido` :54 (dos). El `pre-push` no corre ese guard, y por eso salió verde en local.
- **Qué se hizo** (commit `a9fc8c69dd641351d79e037bc94e414d46cf4aab`). Se cambiaron los DATOS y el guard quedó intacto. Eva y el fijo «que no está en la fila» pasan al rango imposible (`34 0…`), que el motor cuenta como fijo: ninguno de esos casos prueba móvil frente a fijo. En 1956e ①, el fijo pasa a `000550101`. El móvil NO puede pasar al rango imposible: el caso prueba que la columna de móviles llega a `mobile` por su contenido, y el motor solo llama móvil a un 6/7 (`normalizarTelefono`, motor.ts). Ese móvil se comprueba como cadena de formato (`assert.equal(mobile, …)`), igual que `tests/scrum1136-columnas-reconocidas-llegan.test.mjs`. Es el recorte que el propio guard declara («NO vigila los números usados como CADENA para probar formato»).
- **Medido.** Los 4 ficheros (262 incluido): 32/32. Vecinos, 26 ficheros: 252/252, 0 saltados. `npm run pre-push`: salida 0. #3631 entró en `main` como `d2de7ed450154d5cc8dbc37592e16337cffc7585`.

---

# SCRUM-1956i · las abreviaturas MUY CLARAS de un rol de texto se adivinan, y se pueden cambiar (S1, apéndice)

**Medido contra:** `origin/main` = `d2b773ed181cab202895b77acb140d81c2f0bbdc` · 2026-12-11T14:41Z (cabecera `Date` de GitHub, al escribir el registro)

Durante la medida `main` avanzó a `13994ea77e8b3f1db4c00ea60625aaf39cad21ab` (solo `docs/master/SCRUM-1954*`, fuera de esta zona); se trajo con `git merge origin/main`.

A9: sin fallo que generalice — dos fallos míos, ninguno nuevo: (1) un `[IO.File]::ReadAllText/WriteAllText` con ruta RELATIVA resolvió contra el directorio del proceso y dejó un fichero vacío en el checkout compartido; lo vi en el acto (0 bytes, creado por mí) y lo quité. La trampa ya está escrita en `docs/equipo/00-normas-comunes.md` («`[IO.File]::ReadAllText('ruta/relativa')` resuelve contra el directorio del PROCESO»). (2) Dos fixtures del test nuevo no tenían dos cabeceras del diccionario, y el motor no encontraba la fila de títulos: el primer rojo caía por eso y no por la regla. Lo cazó leer en qué línea caía cada rojo; se corrigió el fixture y se repitió el rojo contra la base.

11-dic-2026 · worktree `C:/yaqu-wt/s1-11dic-1956i` · rama `scrum-1956i-abreviaturas` (la `h` está reservada; la `i` era la primera libre: `git log --all` sin `SCRUM-1956i`, `ls-remote` sin ramas `scrum-1956*`) · sesión S1. Encargo del orquestador. LOCAL, sin empujar. Sin esquema, BD, dinero, flags ni red; nada del merchant 47; datos 100 % sintéticos. Ni textos ni pantalla.

**Decisión del fundador** (panel, tarjeta `decision-ia-abreviaturas`, 2026-12-11T06:52:44Z, literal): «peus dria que las muy clara las adivine pero aun asi te deje modificarlo pro si se equivoca». Opción B: lo muy claro se adivina solo, y la persona lo puede corregir.

## PASO 0 (corrido hoy, sobre la base)

`analizar` del motor de `main` sobre el banco: «Poblac.» (H2), «Domic.» y «Pob» (H3b), «NOM.», «DOMIC.» y «POBL.» (H5b) salen `ignorar/ninguno`. H5b: 0/32 puntos sin editar. El defecto existe.

## La regla (`abreviaturaClara` y el bloque 1956i de `proponerColumnas`, `motor.ts`)

Se adivina una columna SOLO si se cumple todo:

1. la cabecera es UNA palabra de 3 letras o más, con punto final o sin él (`/^\p{L}{3,}\.?$/u`): «NOM.», «Domic», «Pobl.» sí; «Nom. cliente», «C.Post», «E-mial», «No.» no;
2. alguna forma del diccionario que empieza así es de UNA palabra: «Razón» solo empieza «razon social» y «Last» solo «last name»: no;
3. todas las formas del diccionario que empiezan así son del MISMO rol; si son de dos, es ambigua y no se adivina;
4. ese rol es de TEXTO (nombre, apellidos, dirección, ciudad, provincia). Teléfono, correo, NIF y CP ya los decide el contenido (1956e). Notas y contacto no se adivinan: se lo tragan todo, y sus abreviaturas chocan con otras palabras («Com.» puede ser «Comercial»; «Cont.», «Contrato»);
5. el CONTENIDO no la contradice: si la mayoría estricta de sus celdas valida como teléfono, correo, NIF o CP (`validaComoDato`, el de 1956g), gana el contenido, igual que en 1956e. Va DESPUÉS del contenido: lo que el contenido ya decidió no llega aquí;
6. ninguna otra columna tiene ya ese rol, ni otra abreviatura lo adivina. Si compiten, no se adivina ninguna. Roles distintos no compiten: «Nombre» reconocida y «Apell.» adivinada se suman en el nombre.

Población de la regla 3 (A3): con el diccionario de hoy hay **251** principios de 3+ letras y **0** son de dos roles. Hoy la regla es defensiva: no tira nada del diccionario real. Se prueba con un diccionario de ensayo (parámetro `formas` de `abreviaturaClara`; por defecto, el real).

El diccionario EXACTO no cambia. Las formas compuestas se escriben ahora con su espacio («razon social»), y la cabecera se compara con `normalizarCabecera`. Comprobado: **68 pares forma→rol antes, 68 después, el mismo conjunto**.

## Lo adivinado se puede corregir, y se marca con lo que ya existe

- **Corregir: SÍ, ya existe.** La vista previa (`public/dashboard/js/importadorVistaPrevia.js:307`) pinta un `<select>` por columna con todos los roles, y la guía firmada dice «Cambia cualquier columna si no es lo que pone». El motor lo respeta (ley ②, `planConMapeo`; caso «… y la persona lo puede cambiar» del test).
- **Marca en los DATOS:** la columna sale con origen `abreviatura`, un código interno nuevo de `OrigenColumna` que no se enseña. MI LECTURA: no es un estado de la Parte L. Es el campo efímero del plan de vista previa, como `contenido` o `ninguno`, que no está en el máster ni se guarda en la base. Sin ese origen, lo adivinado tendría que fingirse `diccionario` (y entonces reclamaría campos en la competencia de 1956e, que es otra cosa) o `ninguno` (con un rol puesto, cosa que el motor declara imposible). **Si el orquestador lo cuenta como estado nuevo, es la pieza que hay que revisar.**
- **Marca a la VISTA: con el mecanismo de sugerencia y discrepancia que ya existe.** Lo adivinado se le sigue enseñando al modelo, igual que antes (eran columnas `ninguno` y se le preguntaba igual). Si el modelo dice otro rol, sale con `discrepa: true` y la vista previa enseña el botón «Sugerencia: …» ✦, un texto ya firmado. Si dice «ignorar», la pista se tira, igual que sobre una cabecera reconocida: solo quitaría el dato, y aceptarla restaría puntos (lo que 1956g ya prohíbe).
- 🔴 **PARADA, lo que NO está hecho:** cuando el modelo está de acuerdo o no se le consulta, una columna adivinada se ve en pantalla igual que una reconocida. Para enseñar «esto lo hemos deducido del título» hace falta un TEXTO nuevo y tocar la pantalla. La pantalla es de S2 y el texto lo firma el orquestador. No lo he hecho. Propuesta de literal, para firmar o descartar: «Lo hemos deducido del título «{cabecera}». Cámbialo si no es.»

## Antes → después

**Banco de SCRUM-1949** (H a H4b, motor real de `dist/`, 108 cifras ancladas): **12 mejoran, 0 empeoran, 96 iguales.**

| familia | variante | 0 ediciones | 1 edición | con la cinta | `edicionesCinta` |
|---|---|---|---|---|---|
| H2 («Poblac.») | tal cual | 75 → **82** | 82 = | 82 = | 1 → 0 |
| H2 | NIF válido | 80 → **87** | 87 = | 87 = | 1 → 0 |
| H3b («Domic.», «Pob») | tal cual | 44 → **63** | 54 → **71** | 62 → **71** | 2 → 1 |
| H3b | NIF válido | 59 → **78** | 69 → **86** | 77 → **86** | 2 → 1 |
| H, H3a, H4a, H4b | las dos | = | = | = | = |
| registro (H4 tal cual, cinta) | | **155/176 =** | | | |

Sobrantes y pérdidas en silencio: 0 en todas, antes y después. Ley ①: el mismo plan con cerebro y sin él en los 12. `puntosCintaSinDiscrepa` (sin anclar) H3b 62 → 71 y 77 → 86. `edicionesCinta` baja porque las pistas «Poblac.» = ciudad y «Domic.» = dirección ya no hacen falta: lo pone el código. Queda «E-mial» = correo.

**H5** (fixtures en `main`, sin cinta en `main`; 0 y 1 edición): H5b **0 → 32/32** y 25 → 32/32 con una edición, en las dos variantes. H5a, H5c y H5d no cambian.

**Columnas adivinadas en los 11 juegos (H a H5d): exactamente 6**: «Poblac.» (H2), «Domic.» y «Pob» (H3b), «NOM.», «DOMIC.» y «POBL.» (H5b). Ninguna más.

**H6 ciego** (`node scripts/banco-ciego-h6.mjs --arbol …`, huella `cf7e5624…` ✔, controles del instrumento 6/6 en las dos pasadas). Base: el motor de `main` compilado aparte, y la carpeta borrada después. Después: esta rama.

| | puntos0 | puntos1 |
|---|---|---|
| base `d2b773ed1` (motor.js `239ed9ed…`) | 74/328 | 174/328 |
| 1956i (motor.js `9e6e4158…`) | 74/328 | 174/328 |

**H6 no se mueve ni un punto**: los seis juegos dan las mismas dos cifras antes y después. Sobrantes 0, silencio 0. MI LECTURA, sin haber mirado el examen: o H6 no trae abreviaturas de una palabra de un rol de texto, o están en ficheros donde el motor no encuentra la fila de títulos. Lo que sí dice la cifra: la subida de H2, H3b y H5b **no se ve en el ciego**. No empeora nada, pero tampoco demuestra que generalice.

## Rojo primero, controles y mutaciones

`tests/scrum1956i-abreviaturas-claras.test.mjs`, 6 casos. Contra el `dist/` de la base: **6 rojos**, cada uno en su aserción objetivo. ③ cae con `TypeError` porque la función no existía. En ⑤ y ⑥ los controles negativos pasan ya en la base y cae el control positivo, como debe. Con la regla: 6/6.

Controles negativos: «Nom. cliente», «No.», «Razón», «Last», «Not.», «Cont.», «Pos.», «Com.», «Tfno.», «C.Post», «E-mial», «NOMBRE COMUNIDAD» no se adivinan. Un principio de dos roles no se adivina (diccionario de ensayo). «Pobl.» llena de CP sale `cp/contenido`, no ciudad. «NOM.» con correos junto a «Email» se queda en `ignorar`. «Domic.» con la mayoría de celdas que son NIF o correo no se adivina. «NOM.» junto a «Nombre» no se adivina, y «Domic.» + «Direc.» tampoco: ninguna de las dos.

Mutaciones: catálogo → `tests/scrum1956i-abreviaturas-claras.test.mjs`
Mutaciones: una vez → `docs/master/evidencias/SCRUM-1956/mutar-motor.mjs`

`node docs/master/evidencias/SCRUM-1956/mutar-motor.mjs <test>`, con la BASE en verde en los cuatro: 1956i **8 de 8 mueren** (③ ambigua, ⑤ contenido, ⑥ competencia, ④ solo texto, ② una palabra, «ignorar» sobre lo adivinado, la consulta al modelo y la regla entera). 1905 **4 de 4**. 1956g **4 de 4**. 1956e **2 de 2**. `dist` restaurado. `node scripts/meta-guard-mutaciones.mjs --solo-censo`: salida 0.

## 🔴 PARADA: 7 casos de los vecinos daban por «sin decidir» a «Domic.», «Pob» y «Poblac.»

Con la regla, los vecinos dieron 258/267. 2 rojos eran del ancla (el trinquete, resuelto abajo) y **7 eran de casos de 1905 y 1956g** que usan esas cabeceras como ejemplo de columna «sin decidir», o que exigen que no se adivinen. Es la misma situación que la parada de 1956e (SCRUM-1656 c.23378). La resolví con la condición que puso entonces el orquestador: cada aserción que cambia lleva su control negativo. Va **en un commit aparte**, `b2b1bd086`, para que se pueda revisar o tirar solo. **Pide el OK del orquestador.** Sin ese commit, el CI cae en 1905 y 1956g.

- **1956g**, cinco casos. Donde «Domic.» solo hacía de columna sin decidir, pasa a «Señas» (no es abreviatura de nada) y el caso mide lo mismo. En (ii), el control de texto se mira con «Titular»/«Señas»/«Lugar», y se añade que «NOM.»/«DOMIC.»/«POBL.» con texto se adivinan. En el banco, «Poblac.» y «Domic.» se comprueban en el mapeo (lo correcto no se pierde: lo pone el código), y «E-mial» = correo sigue como pista que se conserva.
- **1905 · H3b**: «E-mial» sigue `ignorar/ninguno`; «Domic.» y «Pob» pasan a `direccion`/`ciudad` con origen `abreviatura`. **Control negativo nuevo**, «H3b CONTROL 1956i» (`H3B_DOMIC_CON_DATOS`): las mismas cabeceras llenas de NIF siguen en `ignorar`, y ninguno de los 3 clientes sale con dirección ni ciudad. Su mutación está en el catálogo de 1905 y muere.
- **1905 · cerebro**: la sugerencia sobre una columna sin decidir se mira en «E-mial» (correo) en lugar de «Domic.», también en su control negativo. **1905:369** (la discrepancia «notas» sobre «Nombre») no se toca.

## Re-anclado (solo subidas; ningún guard bajado)

`ancla.json`: 12 cifras, escritas desde la medida (no a mano; 0 bajan), más la línea `2026-12-11 · SCRUM-1956i · …` en el historial. H4/talCual no cambia, así que el registro del cerebro (155/176) no se re-sella: `scrum1949` ④, `scrum1924` y `scrum1950`, en verde sin tocarlos.

## Hallazgos (MI LECTURA; no arreglados aquí)

- **La fila de títulos no se encuentra con abreviaturas.** `detectarCabecera` exige dos cabeceras EXACTAS del diccionario. Un fichero «NOM.;TLF.;DOMIC.;POBL.» tiene una sola («tlf») y el motor no encuentra la fila de títulos, así que no se adivina nada (me pasó en los fixtures). Contar las abreviaturas para encontrar la fila es otra decisión, y tiene su riesgo: una fila de datos con palabras sueltas. Puede ser lo que deja quieto a H6. Se mide antes de tocar.
- **Abreviaturas de 3 letras que podrían no ser lo que parecen**, con el diccionario de hoy: «Pro.» → provincia (¿proveedor?), «Dom.» → dirección (¿domiciliación?), «Cal.» → dirección (calle), «Cit.» → ciudad (city; ¿cita?), «Sur» → apellidos (surname; ¿zona sur?), «Add» → dirección (address). La regla las adivina. Las cubre que se puedan corregir, que es lo que pidió el fundador. Si se quiere más estrecho, el siguiente paso medible es «4+ letras, salvo nom/pob/ape».

## Medido

- `npm run build`: salida 0.
- Vecinos del importador (30 ficheros: 1905 ×2, 1905b, 1136, 1924, 1925, 1925b, 1927, 1941, 1941b, 1949, 1950, 1951, 1955, 1956, 1956b–1956e, 1956g, 1956i, 1975, 1987, 1996, 312, 514 ×2, 521, 884, 985): base **261/261**; final **268/268, 0 saltados, 0 todo**.
- `npm run guards:entrada` y `npm run pre-push`: en «Resultado», al final.
- La tanda completa NO la he corrido (A6.2): la corre el CI sobre el merge.

## Aceptación → dónde se ve

| aceptación (literal, encargo) | dónde se ve |
|---|---|
| usa la siguiente letra libre y dímela | `i`; rama `scrum-1956i-abreviaturas` |
| Define «muy clara» de forma estrecha y medible | «La regla», puntos 1–6; `abreviaturaClara` |
| que no sea prefijo de DOS campos distintos (ambigua = no se adivina) | test, caso ③ (hoy 0 de 251 principios lo son: declarado arriba) |
| Si el CONTENIDO de la columna contradice el campo … gana el contenido | test, caso ⑤; 1905 «H3b CONTROL 1956i» |
| comprueba que la pantalla de revisión del importador ya deja cambiar el campo de una columna | sí: `importadorVistaPrevia.js:307` (un `<select>` por columna); test, «… y la persona lo puede cambiar» (`planConMapeo`) |
| márcalo como adivinado con lo que YA exista (sugerencia/discrepa) | origen `abreviatura` + pista con `discrepa: true` (test, mismo caso) |
| Si hace falta un texto nuevo o tocar la pantalla, PARA | PARADA de arriba: la marca VISIBLE pide texto y pantalla; NO HECHO, propuesta de literal |
| Mide con el banco ciego y la cinta … antes/después por familia, 0 empeoran | tablas de arriba: 108 cifras, 0 empeoran; H5b; H6 sin cambios |
| Tests en rojo primero, controles negativos, mutaciones que los tumben | 6 rojos sobre la base; catálogo 8/8 |
| Vecinos del importador en verde, guards:entrada y npm run pre-push con salida 0 | «Medido» y «Resultado» |
| Me mandas la punta SIN empujar | mensaje de entrega |


## Resultado (árbol final)

- Commits, en orden: `7bff118d2` (motor + test nuevo + ancla) · `b2b1bd086` (1905 y 1956g, PENDIENTE DEL OK) · `06991d97c` (registro y catálogo) · merge de `origin/main` `13994ea77` · `6560c4961` (ancla de medición del registro, SCRUM-267).
- Vecinos, 30 ficheros: **268/268, 0 saltados, 0 todo**. `tests/scrum262-telefonos-de-prueba.test.mjs`, que el `pre-push` no corre, con 1956i, 1905 y 1956g: 42/42.
- `npm run guards:entrada`: 187/187, salida 0. El primer pase cayó en SCRUM-267 (mi ancla llevaba texto detrás de la hora); se arregló la línea, no el guard.
- `npm run pre-push`: 39 ficheros (17 guards:entrada · 22 que tumban), salida 0.
- LOCAL, sin empujar.

## Al empujar (CI de #3646, 11-dic-2026, S1 de relevo): SCRUM-836 y SCRUM-411

- **Qué cayó.** El CI del PR #3646 salió rojo en dos guards que el `pre-push` no corre (dato del orquestador; reproducido aquí en local con los dos en rojo):
  - `tests/scrum836-ancla-de-mutacion-viva.test.mjs`: la mutación ② de `scrum1956b-motor-nif-y-nombre.test.mjs` anclaba en `'nombreparticular', `, y 1956i reescribió esa forma con su espacio (`'nombre particular'`). El ancla ya no estaba en `dist/`.
  - `tests/scrum411-exports-inalcanzables.test.mjs`: `abreviaturaClara` es un export nuevo que nadie de fuera del módulo llama.
- **Qué se hizo.** Se arregló el código y los dos guards quedaron intactos.
  - **836:** la mutación ancla ahora en el literal de la forma, `'nombre particular'`, sin coma ni vecino: el orden de la lista ya no la caduca, y caduca si la forma desaparece, que es lo que vigila. Se muta a otra forma (`'nombre particular (mutada)'`), no se borra. `mutar-motor.mjs` sobre 1956b: **3 de 3 mueren**; ② con 2 rojos.
  - **411:** declarado en `tests/_huerfanos-declarados.mjs` como `PIEZA_INTERNA_EXPORTADA`, en un grupo propio. No se quitó el export porque no hay otra forma de probar la regla ③ («un principio de DOS roles no se adivina»). Con el diccionario de hoy, 0 de 251 principios son de dos roles: la API pública no llega a ③, y solo `abreviaturaClara` con su parámetro `formas` la prueba. Quitar el export borraría la única comprobación de ③. La ejecuta `proponerColumnas` en cada `analizar`, que es la definición de la categoría.
- **Lección (no es nueva):** antes de empujar, a mano, los guards que el `pre-push` no corre. A la lista de siempre (262, 1480f, 195, 414) se le suman 836 y 411.

---

# SCRUM-1956j · la fila de títulos se encuentra aunque venga abreviada, y una fila de datos no pasa por ella (S1, apéndice)

**Medido contra:** `origin/main` = `a09c437c953b039acfa423469e66931c185f393c` · 2026-12-11T15:25Z

A9: sin fallo que generalice — dos fallos míos, cazados por el instrumento: (1) escribí los `de` de dos mutaciones con la forma del fuente (`if (…) break;` en una línea) y `tsc` la parte en dos; `mutar-motor.mjs` las dio CIEGO («el «de» sale 0 veces») y no como vivas o muertas. Se anclaron al `if (…)` solo y se repitió: 5 de 5 mueren. (2) El caso ① llevaba una aserción (`importar === 3`) que habría fijado una conducta de antes que no es de esta pieza (abajo, «Hallazgos»). La cazó el rojo contra la base, que cayó en esa línea y no en la de la fila; se quitó y se repitió el rojo.

11-dic-2026 · worktree `C:/yaqu-wt/s1-11dic-1956j` · rama `scrum-1956j-cabecera-abreviada`, nacida de la punta de 1956i `738b0d5a30665eebd153d0dc4fb7cd613296105f` (1956i aún no está en `main`), con `origin/main` traído con `git merge` (26 commits; el único de esta zona, `scrum985`, en verde). La `j` era la primera libre: `git log --all --grep=SCRUM-1956j` vacío y `ls-remote` sin `scrum-1956j*`. Sesión S1 de relevo. Encargo del orquestador. LOCAL, sin empujar. Sin esquema, BD, dinero, flags ni red; nada del merchant 47; datos 100 % sintéticos. Ni textos ni estados nuevos.

**Decisión del fundador** (la de 1956i: panel, tarjeta `decision-ia-abreviaturas`, 2026-12-11T06:52:44Z, literal): «peus dria que las muy clara las adivine pero aun asi te deje modificarlo pro si se equivoca».

## PASO 0 (corrido hoy, sobre la punta de 1956i)

`analizar` sobre «NOM.;TLF.;DOMIC.;POBL.» + 2 clientes: sin fila de títulos, las 4 columnas `ignorar/ninguno`, **0 importados y 3 rechazados** (la fila de títulos cuenta como un cliente). Con «Nombre;Teléfono;DOMIC.;POBL.» (dos exactas) sí la encuentra y adivina las dos abreviaturas. El defecto existe: es el hallazgo de 1956i.

## La regla (`detectarCabecera` y `cabeceraAbreviada`, `motor.ts`)

1. **Lo de antes manda.** Primero, la fila con más cabeceras EXACTAS (mínimo dos), sin tocar. Si la hay, no se mira nada más. El segundo pase solo corre cuando hoy no se encontraba fila de títulos.
2. Si no la hay, una fila es la de títulos si nombra **dos roles distintos o más**, contando las exactas y las abreviaturas MUY CLARAS de 1956i (`abreviaturaClara`, la misma función y la misma definición, sin ampliarla). Dos celdas del mismo rol («Pob», «Pobl.») cuentan uno.
3. **Ni ella ni ninguna fila de encima tiene un DATO** (teléfono, correo, NIF o CP, con los comprobadores de siempre). Una fila con datos es de un cliente, y los títulos van antes que los datos: una fila sin datos a media lista no pasa.
4. **Rotula datos:** alguna celda suya escrita tiene debajo, por mayoría estricta, datos (`validaComoDato`, el de 1956g). Sin eso, una fila de palabras sueltas («Dom;Local;Pro») en una lista sin datos no se distingue de unos títulos. Una lista sin ningún dato comprobable no tiene fila de títulos abreviada.

Entre las que cumplen, la que nombra más roles; a igualdad, la primera. El motivo de la fila es el de siempre (`cabecera`): ni estados ni textos nuevos.

## Antes → después

**Banco de SCRUM-1949 + H5** (`node docs/master/evidencias/SCRUM-1956/banco-por-familia.mjs <base> <después>`; base = el `dist/` de la punta de 1956i, `motor.js` `9e6e4158…`; después = esta rama, `aaf7b067…`; control positivo dentro: una cifra bajada sale «empeora 1»):

| población | cifras | mejoran | empeoran | iguales | fila de títulos o mapeo distintos |
|---|---|---|---|---|---|
| 20 juegos × variante (H…H4b ×2 con cinta, H5a…H5d ×2 sin cinta) | 188 | 0 | **0** | 188 | 0 |

**No se mueve por construcción, y se dice:** los 20 juegos × variante ya encuentran su fila de títulos con dos exactas (20 de 20), así que el segundo pase no llega a correr en ninguno. El banco prueba que lo de antes no cambia. No prueba la regla nueva: eso lo prueban el test y H6.

**H6 ciego** (`node scripts/banco-ciego-h6.mjs --arbol …`, huella `cf7e5624…` ✔, controles del instrumento en verde en las tres pasadas: respuesta perfecta 328/328, vacía 0/328, NIF 40/40, réplica 6/6; el examen no lo he abierto):

| juego | puntos0 antes → después | puntos1 antes → después |
|---|---|---|
| H6a | 25 = | 36 = |
| H6b | 0 = | 0 → **35** |
| H6c | 0 = | 0 = |
| H6d | 0 = | 42 = |
| H6e | 49 = | 56 = |
| H6f | 0 = | 40 = |
| **TOTAL** | **74/328 =** | **174 → 209/328** |

Sobrantes 0 y silencio 0, antes y después, con 0 y con 1 edición. Base: la punta de 1956i (`motor.js` `9e6e4158…`); después: `aaf7b067…`, la misma cifra antes y después del merge de `main`.

**MI LECTURA, sin haber mirado el examen:** en H6b la fila de títulos ahora se encuentra: con una sola edición pasa de 0 a 35/56. Con 0 ediciones sigue en 0, así que a ese juego le falta otra cosa que esta pieza no toca (una columna que hay que poner a mano). En H6c, H6d y H6f los 0 puntos sin editar no vienen de esto. La subida es la primera del ciego en esta cadena (1956i no movió ninguna cifra), pero es de `puntos1`, no de `puntos0`: lo que mejora es lo que la persona arregla con una edición, no lo que entra sin tocar nada.

## Rojo primero, controles y mutaciones

`tests/scrum1956j-cabecera-abreviada.test.mjs`, 4 casos. Contra el `motor.js` de la base (cambiado en `dist/` y restaurado, con la huella comprobada antes y después): **3 rojos**, cada uno en su control positivo (la fila 1 son los títulos; el CONTROL de que «Calle;Local;Sur;Zona» sí hace de títulos; «Pob;Domic.;Zona» sí). El caso ① («la fila con dos exactas manda») sale verde en la base **a propósito**: vigila que lo de antes no cambie, y lo tumba la mutación que pone el segundo pase delante.

Controles negativos (filas de DATOS con palabras que la regla adivinaría en un título: «Calle», un apellido y forma exacta de dirección; «Local», «Dom», «Sur», «Pro», «Mun»): una fila con un teléfono no es de títulos; una fila «Dom;Calle;Mun;sin teléfono» a media lista, con un cliente con teléfono encima, tampoco; una lista sin datos comprobables («Dom;Local;Pro»), tampoco; y la primera fila con el teléfono en blanco no rotula la columna de teléfonos de debajo. Dos celdas del mismo rol no hacen dos roles.

Mutaciones: catálogo → `tests/scrum1956j-cabecera-abreviada.test.mjs`
Mutaciones: una vez → `docs/master/evidencias/SCRUM-1956/mutar-motor.mjs`

`node docs/master/evidencias/SCRUM-1956/mutar-motor.mjs tests/scrum1956j-cabecera-abreviada.test.mjs`, con la BASE en verde: **5 de 5 mueren** (sin segundo pase; segundo pase delante del primero; sin ③; sin ④; celdas en vez de roles distintos). `dist` restaurado. `node scripts/meta-guard-mutaciones.mjs --solo-censo`: salida 0.

No se muta el `return null` de entrada de `cabeceraAbreviada` («no hay datos que rotular»): da lo mismo que ④ y está para no recorrer una lista sin datos en vano. Quitarlo no cambia ninguna respuesta.

## Hallazgos (MI LECTURA; no arreglados aquí)

- **Una fila de títulos abreviada ENCIMA de la fila de títulos exacta entra como un cliente.** Con «NOM.;TLF.;DOMIC.» en la fila 1 y «Nombre;Teléfono;Dirección» en la 2, el motor de antes (y este) toma la 2 y la fila 1 sale `importar` con nombre «NOM.». Es de antes (la base lo hace igual), es raro (dos filas de títulos) y no es de esta pieza. Lo cubre la vista previa, donde se puede excluir la fila. Si se quiere arreglar: tratar las filas de encima de la de títulos que nombren dos roles sin datos como las demás filas de encima (`antesDeCabecera`). Se mide antes de tocar.
- **H6c, H6d y H6f siguen a 0 sin editar.** No sé por qué sin abrir el examen, y no lo abro. Lo que sí se puede decir sin mirarlo: no es la fila de títulos abreviada.

## Medido

- `npm run build`: salida 0 (antes y después del merge de `main`).
- Vecinos del importador (31 ficheros: los 30 de 1956i + 1956j): base 268/268; final **272/272, 0 saltados, 0 todo**, antes y después del merge de `main`.
- Guards que el `pre-push` no corre (262, 1480f, 195 ×4, 414, 419): **70/70**.
- `npm run guards:entrada` y `npm run pre-push`: en «Resultado», al final.
- La tanda completa NO la he corrido (A6.2): la corre el CI sobre el merge.

## Aceptación → dónde se ve

| aceptación (literal, encargo) | dónde se ve |
|---|---|
| letra libre tras la i; compruébalo con git log --grep y ls-remote | `j`; rama `scrum-1956j-cabecera-abreviada` |
| Haz que la detección de la fila de títulos cuente también las abreviaturas MUY CLARAS de 1956i (misma definición estrecha, sin ampliarla) | `cabeceraAbreviada` llama a `abreviaturaClara` sin tocarla; test, caso «NOM.;TLF.;DOMIC.;POBL.» |
| sin que una fila de DATOS pase por fila de títulos (control negativo: filas con nombres/pueblos reales que casualmente empiezan como una cabecera) | test, caso ③④ (cinco filas de datos y su CONTROL positivo) y caso ② |
| Trabaja ENCIMA de la rama scrum-1956i-abreviaturas … rama nueva desde su punta | nace de `738b0d5a30665eebd153d0dc4fb7cd613296105f` |
| Mide como 1956i: banco antes/después por familia, 0 empeoran o se explican cifra a cifra, y el H6 ciego | «Antes → después»: 188 cifras, 0 empeoran; H6 74 = y 174 → 209 |
| Test en rojo primero, mutaciones que lo tumben | 3 rojos sobre la base (① verde a propósito, explicado); catálogo 5 de 5 |
| vecinos del importador en verde, guards:entrada y npm run pre-push salida 0 | «Medido» y «Resultado» |
| Me mandas la punta SIN empujar, con las cifras | mensaje de entrega |

## Resultado (árbol final)

- Commits, en orden: `9e390cd27` (motor + test nuevo) · merge de `origin/main` `a09c437c9` (`0e1c8037c`) · `ee80cf73d` (registro + `banco-por-familia.mjs`) · este (resultado).
- `npm run guards:entrada`: **187/187**, salida 0, al primer pase.
- `npm run pre-push`: 39 ficheros (17 guards:entrada · 22 que tumban), **salida 0**.
- Después, a petición del orquestador, se trajo la punta de 1956i con los arreglos de SCRUM-836 y SCRUM-411 (`4e11fdd9e`, merge `be0baabe2`). La nota de 1956i, «Al empujar (CI de #3646)», se colocó en su sitio, antes de este apéndice: la parte 1956i de este registro es, byte a byte, el fichero de la rama 1956i. `cabeceraAbreviada` no se exporta, así que no cambia el censo de SCRUM-411.
- LOCAL, sin empujar. El empuje lo hace el orquestador tras revisar el diff.

---

# SCRUM-1956l · una fila de títulos ENCIMA de la fila de títulos no entra como un cliente (S1, apéndice)

**Medido contra:** `origin/main` = `e22a724cd0d138a271610d87d9c3a5cb10e87561` · 2026-12-11T16:14Z

A9: sin fallo que generalice — mi `if (f.some(esDato))` nuevo repetía, más abajo en `motor.js`, el ancla de la mutación ③ de 1956j, y `scrum836` (SCRUM-1321) salió en rojo: «el ancla casa 2 veces». Lo cacé porque corrí a mano los guards que el `pre-push` no corre, como dice el encargo. Se arregló como manda el guard: el ancla de 1956j se alarga con su `break` (`'if (f.some(esDato))\n            break;'`), y su mutación sigue muriendo. El guard no se ha tocado y mi línea tampoco.

11-dic-2026 · worktree `C:/yaqu-wt/s1-11dic-1956k` (la carpeta se llama `k` porque se creó antes de comprobar la letra; la rama, no) · rama `scrum-1956l-titulos-encima`, nacida de la punta de 1956j `e93762fe22813dafd695d0e519964d7612adbc71` (1956j aún no está en `main`), con `origin/main` traído con `git merge` (13 commits, ninguno de esta zona). La `k` ya estaba cogida (`scrum-1956k-marca-adivinado`, de S2, con commits `SCRUM-1956k`); la `l` era la primera libre: `git log --all --grep=SCRUM-1956l` vacío, sin ramas `*scrum-1956l*` y `ls-remote` sin `scrum-1956l*`. Sesión S1 de relevo. Encargo del orquestador. LOCAL, sin empujar. Sin esquema, BD, dinero, flags ni red; nada del merchant 47; datos 100 % sintéticos. Ni textos ni estados nuevos.

## PASO 0 (corrido hoy, sobre la punta de 1956j, `motor.js` `aaf7b067…`)

«NOM.;TLF.;DOMIC.» en la fila 1, «Nombre;Teléfono;Dirección» en la 2 y dos clientes: fila de títulos = 2, y la fila 1 sale **`importar` con nombre «NOM.»** y la duda `antes_de_la_cabecera` (la clave nombre + dirección, «DOMIC.», le basta). El hallazgo de 1956j existe.

## La regla (`repiteLosTitulos`, en `clasificarPrevia`, `motor.ts`)

Una fila de ENCIMA de la fila de títulos es otra fila de títulos de las MISMAS columnas si TODO esto:

1. no tiene ningún DATO (teléfono, correo, NIF o CP: `esDato`, el de 1956j). Una fila con datos es de un cliente;
2. nombra **dos roles distintos o más**, con forma exacta del diccionario o abreviatura MUY CLARA de 1956i (`rolQueNombra` = `rolDeCabecera ?? abreviaturaClara`, la misma definición, sin ampliarla);
3. y cada uno de esos roles está en la columna en que **la fila de títulos nombra ese mismo rol**. Una fila de datos con palabras que empiezan como un título no las trae justo debajo de su título.

Si lo es, sale `ignorada` con el motivo de siempre, `cabecera_repetida` («Repite la fila de los títulos», ya firmado en `importadorVistaPrevia.js`). Ni estados ni textos nuevos. Vale igual con el mapeo de la persona (`planConMapeo` usa la misma `clasificarPrevia`).

Por qué ③ y no solo ①②: sin ③, «Calle;;Sur» (un apellido y una zona) encima de «Nombre;Teléfono;Dirección» nombra dos roles sin datos, y un cliente de verdad se iría a «ignorada». Con ③, «Calle» (dirección) está bajo «Nombre» y no cuenta.

## Antes → después

**Banco de SCRUM-1949 + H5** (`node docs/master/evidencias/SCRUM-1956/banco-por-familia.mjs C:/yaqu-wt/s1-11dic-1956j C:/yaqu-wt/s1-11dic-1956k`; base = el árbol de 1956j sin tocar, `motor.js` `aaf7b067…`; después = esta rama, `8249aa1d…`; control positivo dentro: caza 1 de 1):

| población | cifras | mejoran | empeoran | iguales | fila de títulos o mapeo distintos |
|---|---|---|---|---|---|
| 20 juegos × variante (H…H4b ×2 con cinta, H5a…H5d ×2 sin cinta) | 188 | 0 | **0** | 188 | 0 |

**No se mueve, y se dice por qué:** ningún juego del banco tiene una fila de títulos encima de la suya. El banco prueba que lo de antes no cambia; la regla la prueba el test.

**H6 ciego** (`node scripts/banco-ciego-h6.mjs --arbol …`, huella `cf7e5624…` ✔, controles del instrumento en verde en las dos pasadas; el examen no lo he abierto): base y después dan **74/328 y 209/328**, juego a juego iguales (H6a 25/36, H6b 0/35, H6c 0/0, H6d 0/42, H6e 49/56, H6f 0/40). Sobrantes 0 y silencio 0 en las dos.

## Rojo primero, controles y mutaciones

`tests/scrum1956l-titulos-encima-de-los-titulos.test.mjs`, 2 casos. Contra el `dist/` de la base: **el caso de la regla cae en rojo**, en su aserción objetivo («la fila 1 repite los títulos», línea 62). El caso CONTROL sale verde en la base **a propósito**: vigila que las filas de datos de encima sigan entrando, y lo tumban las mutaciones ①②③. Con la regla: 2/2.

Controles negativos (filas de encima que siguen siendo clientes, con su duda de siempre): con un teléfono («Nom.;000550109;Domic.»); las mismas palabras cada una bajo el título de OTRO rol («Dom.;;Nom.»); «Calle;;Sur»; un solo título en su columna («Nom.;;C/ del Sol 4»); y un cliente de verdad.

Mutaciones: catálogo → `tests/scrum1956l-titulos-encima-de-los-titulos.test.mjs`
Mutaciones: una vez → `docs/master/evidencias/SCRUM-1956/mutar-motor.mjs`

`node docs/master/evidencias/SCRUM-1956/mutar-motor.mjs <test>`, con la BASE en verde: 1956l **4 de 4 mueren** (sin la regla; sin ①; sin ③; ② con un rol). 1956j, con su ancla ③ alargada, **5 de 5**. `node scripts/meta-guard-mutaciones.mjs --solo-censo`: salida 0.

## Hallazgos (MI LECTURA; no arreglados aquí)

- **La misma fila DEBAJO de la de títulos sigue entrando como un cliente.** Con «Cliente;Tel;Domicilio» en la 1 y «Nombre;Teléfono;Dirección» en la 2 (tres exactas cada una), gana la 1 (a igualdad, la primera) y la 2 **entra** como un cliente llamado «Nombre» con dirección «Dirección» (corrido sobre esta rama). Solo `cabecera_repetida` por firma IGUAL la para. Es de antes y no es «encima», que es lo que pedía el encargo. Si se quiere: la misma `repiteLosTitulos` sin la condición `antes`, medida con su control de filas de datos a media lista.

## Medido

- `npm run build`: salida 0.
- Vecinos del importador (32 ficheros: los 31 de 1956j + 1956l): **274/274, 0 saltados, 0 todo**.
- Guards que el `pre-push` no corre (262, 1480f, 195 ×4, 414, 419, 836, 411; 10 ficheros): **112/112** tras alargar el ancla (el primer pase, 111/112: el 836 de arriba).
- `npm run guards:entrada` y `npm run pre-push`: en «Resultado», al final.
- La tanda completa NO la he corrido (A6.2): la corre el CI sobre el merge.

## Aceptación → dónde se ve

| aceptación (literal, encargo) | dónde se ve |
|---|---|
| Si una fila «NOM.;TLF.;DOMIC.» está ENCIMA de una fila de títulos exacta, entra como cliente con nombre «NOM.». Reprodúcelo con un test en rojo. | PASO 0; `tests/scrum1956l-titulos-encima-de-los-titulos.test.mjs`, rojo en la base (línea 62) |
| Arréglalo en el motor | `repiteLosTitulos` en `clasificarPrevia`, `motor.ts` |
| sin que una fila de datos de verdad se pierda (control negativo) | caso «CONTROL: las filas de DATOS de encima siguen entrando» (5 filas); lo tumban 3 mutaciones |
| Letra libre siguiente (compruébalo) | `l` (la `k` es de S2); comprobación arriba |
| banco antes/después por familia, 0 empeoran; H6 antes/después; rojo primero; mutaciones; vecinos | «Antes → después», «Rojo primero…», «Medido» |
| Una punta por tarea, SIN empujar, con sus cifras | mensaje de entrega |

## Resultado (árbol final)

- Commits, en orden: `ef8d7addb` (motor + test nuevo + ancla de 1956j) · merge de `origin/main` `e22a724cd` (`df26c3994`) · `847ea959f` (registro) · este (resultado).
- `npm run guards:entrada`: **187/187**, salida 0, al primer pase.
- `npm run pre-push`: 39 ficheros (17 guards:entrada · 22 que tumban), «0 hallazgos · 0 ciegos», **salida 0**.
- LOCAL, sin empujar. El empuje lo hace el orquestador tras revisar el diff.
---

# SCRUM-1956k · la vista previa marca la columna ADIVINADA por abreviatura, junto a su desplegable (S2, apéndice)

**Medido contra:** `origin/main` = `13994ea77e8b3f1db4c00ea60625aaf39cad21ab` · 2026-12-11T16:01:19Z

Ese es el `main` que trae la rama. La rama nace de la PUNTA de `origin/scrum-1956i-abreviaturas` (`4e11fdd9e`, PR #3646, aún en CI y sin mergear al empezar), porque el origen `abreviatura` lo crea 1956i. Rama: `scrum-1956k-marca-adivinado`; la k estaba libre (la j es de S1, `scrum-1956j-cabecera-abreviada`).

**Skill UI:** cargada (yaqu-premium-ui) antes de tocar `public/`. 0 CSS nuevo, 0 tokens nuevos, 0 `style=`: la marca usa la forma de las notas de columna que ya existen (`.imp-nota`).

A9: sin fallo que generalice — la misma trampa que apuntó S1 en 1956i, ya escrita en `docs/equipo/00-normas-comunes.md`: un `[IO.File]::ReadAllText/WriteAllText` con ruta RELATIVA resolvió contra el directorio del proceso (el checkout compartido). La lectura falló y la escritura siguiente, con el contenido nulo, dejó un fichero de 0 bytes en `D:/…/cobroflash-backend/tests/`. Lo vi al repasar mis comandos (0 bytes, sin historia en git, la hora de mi comando) y lo quité. Lo que añade este caso es que, si la lectura falla, la escritura de después vacía igual.

## El encargo, con su localizador

- Encargo del orquestador a S2, 11-dic, «IA propia 1.6, pantalla del importador».
- Decisión del fundador (panel, 2026-12-11T06:52:44Z), literal: «peus dria que las muy clara las adivine pero aun asi te deje modificarlo pro si se equivoca».
- Es la PARADA que dejó S1 en el apéndice de 1956i («cuando el modelo está de acuerdo o no se le consulta, una columna adivinada se ve en pantalla igual que una reconocida»).
- Texto: «Lo hemos deducido del título «{cabecera}». Cámbialo si no es.», firmado por el orquestador por delegación del fundador en **SCRUM-1656 c.23432**. El número me lo dio el orquestador por mensaje; el comentario no lo he abierto yo. `scrum921c` y `scrum812` (respaldo de firma, pares leídos de 1511h) pasan sin pedir fila, igual que la firma de 1975 (c.23296), que tampoco la tiene.
- Ficha: `docs/microcopy/2026-12-11-SCRUM-1956-marca-adivinado.md`. Sin la k en el nombre: lo exige `scrum709` (`SCRUM-<número>-<ranura>`), igual que la de 1956c.

## Qué cambia (`public/dashboard/js/importadorVistaPrevia.js`; servidor y motor: 0 líneas)

| dónde | cambio |
|---|---|
| `TEXTO_DEDUCIDA` | el literal firmado, con su firma en la línea, expuesto en `abrirImportadorVistaPrevia.textos.DEDUCIDA` para el test |
| `est.inicial` | guarda también `cabecera`. El `origen` ya viajaba: `d.columnas[j].origen` de la PRIMERA propuesta, como `ninguno`. No hizo falta tocar el servidor. |
| `est.tocadas` | las columnas cuyo desplegable cambió la persona. Se marca en el `change` del `<select>`, que solo dispara la persona; se vacía con cada propuesta nueva. |
| `actualizar()` | con origen `abreviatura`, rol igual al adivinado y columna sin tocar: `<p class="imp-nota" id="imp-deducida-{j}" data-deducida-col="{j}">`, con el título ESCAPADO, en la celda de notas justo debajo del desplegable. El desplegable lleva `aria-describedby` hacia ella, y se le quita cuando se va. |

- **Forma:** la de «Ponía X, pero trae Y» y «No sabemos qué es esta columna»: 12 px, `--neutral-500`. Es discreta, y la dice el texto, no el color.
- **Lo que hace al cambiar:** al cambiar el desplegable a mano, la marca se va y no vuelve aunque se elija otra vez lo mismo: elegirlo ya es decidirlo. Aceptar la «Sugerencia ✦» también cambia el rol, así que la marca se va igual.

## Rojo primero

`tests/scrum1956k-marca-adivinado.test.mjs` contra la base (`4e11fdd9e`, motor real de `dist/`): **4/5 en rojo, por la razón correcta**:
- ① «el texto no está expuesto».
- ② «la columna 1 («NOM.») no lleva la marca». Los CONTROL del motor pasan: adivina las columnas 1, 2 y 3.
- ③ y ④ caen en su CONTROL de «empieza marcada».
- ⑤ (sin nada adivinado, no hay marca) es la red y pasa en la base a propósito.

Mutaciones: catálogo → `tests/scrum1956k-marca-adivinado.test.mjs`.

## Verde, con su población

- `scrum1956k` 5/5. **Mutaciones 6/6 MUEREN** (BASE 5/5; cada una aplicada una vez, con solo su `cae`, y los bytes restaurados y comprobados): no sale nunca · sale también en lo reconocido · tocar no la quita · volver a lo mismo la trae · el desplegable no la anuncia · el título sin escapar.
- Un límite del banco, dicho aquí: el mini-DOM de `_banco-vistas` no decodifica entidades en `textContent`. ④ mide que la marca no tiene hijos de marcado y que el texto llega escapado. Que en pantalla sale TAL CUAL se mide en el navegador (abajo).
- Vecinos del importador: 67 ficheros (los que nombran `importadorVistaPrevia`, `importadorClientes`, `imp-rol`, `imp-nota`, `abrirImportador` o leen `_microcopy-aprobada`), 2 tandas, 0 ciegas → **601 tests: 600 pass · 0 fail · 1 skip**. La primera pasada cazó `scrum709`: la ficha se llamaba `…SCRUM-1956k-…`, y se renombró.
- Los 275 que barren el árbol, 7 tandas, 0 ciegas → 2456 pass · 2 fail · 6 skip:
  - `scrum1294` (A9): la primera línea A9 de este apéndice no tenía ninguno de los cuatro formatos. Corregida.
  - `scrum351` (topología de `node_modules`): recorre todos los worktrees de ESTA máquina y encuentra los `node_modules` rotos de otras sesiones. Es del entorno y en el CI no pasa; sale igual en SCRUM-2010e y 2014d.
- A mano, los que `pre-push` no corre: `scrum836`, `411`, `378`, `719`, `810`, `810b` y `601` → **106/106**. Los de respaldo de firma `scrum921c` y `812` → **22/22**.

## Verificación en navegador (local; NO se escribe nada)

`docs/master/evidencias/SCRUM-1956/banco-marca-adivinado.mjs <salida> --motor <árbol> [--arbol <árbol>]`. Corre en yaqu.app con la cuenta +qa (merchant 46), a **390 y 1280**, con Chrome sin `--force-color-profile=srgb`. CSV SINTÉTICO: `Email;NOM.;Domic.;Pobl.;Notas`.
- 🔴 `POST /admin/customers/import/analizar` **no sale**: se contesta en local con el motor de `dist/` de esta rama, sin cerebro (no se llama a ningún modelo).
- Lo demás que no es GET se aborta y se apunta: 2 veces `POST /admin/entorno` al cargar en cada modo. No se pulsa «Importar».
- «Antes» = el front de producción (`46a2b4aa9`) con el mismo motor. «Después» = el front de esta rama.
- Fotos y `medida-*.json` en `D:/MILLONARIO/cobroFlash/qa-capturas/1956k/{antes,despues}/` (fuera del repo).

| | antes (390 y 1280) | después 390 | después 1280 |
|---|---|---|---|
| marcas | 0 | **3**: «NOM.», «Domic.», «Pobl.»; ninguna en «Email» ni en «Notas» | ídem |
| junto a su desplegable · `aria-describedby` | — | debajo del suyo · apunta a su marca | ídem |
| letra · contraste | — | 12 px · **4,77:1** (AA) | 12 px · 4,77:1 |
| ancho de la marca | — | 130 px (se parte en 3 líneas, dentro de su columna) | 150 px |
| tras cambiar «Pobl.» a Provincia | — | su marca se va; «NOM.» y «Domic.» la conservan | ídem |
| título con `<b>x</b>` | — | sale «…«Domic<b>x</b>»…» como TEXTO (0 hijos) | ídem |
| desborde de la página · errores | no · 0 | no · 0 | no · 0 |

A 390, el recuento pegajoso tapa a medias la línea guía al desplazarse. Pasa igual en el «antes»: es la ley ③ («siempre a la vista»), no esta pieza.

## Lo que NO entra

- Ni motor ni servidor: el origen ya viajaba.
- Ni CSS ni tokens: la forma es la de las notas que ya existen.
- Con la fila de títulos cambiada a mano, la marca sigue diciendo el título de la PRIMERA propuesta (de donde salió lo adivinado) mientras no se toque esa columna. MI LECTURA: es lo correcto; dice de dónde se dedujo, no lo que pone ahora.
- `docs/master/SCRUM-1956.md` también lo toca 1956j (S1), con su propio apéndice. Si las dos entran, la segunda resuelve el choque en este fichero añadiendo los dos apéndices.

## Antes de entregar

- `npm run pre-push` **verde** (39 ficheros: guards:entrada 17 y los que tumban 22, 0 hallazgos, 0 ciegos). Tras la última edición del registro, `scrum1294` + `scrum1956k`: 9/9.
- **Sin empujar**: el empuje lo hace el orquestador tras revisar el diff.

---

# SCRUM-1956m · H6 ciego: los ficheros con «|» se leen por columnas, y la fila de títulos se encuentra aunque el diccionario no conozca ninguno (S1, apéndice)

**Medido contra:** `origin/main` = `ea872fcf29577aa62269bca014d3f0599e1d3777` · 2026-12-11T16:26Z

A9: sin fallo que generalice — dos rojos de `scrum836` que cacé corriendo a mano los guards que el `pre-push` no corre: (1) mi tercer pase cambió la línea `return mejor ?? cabeceraAbreviada(filas);`, ancla de dos mutaciones de 1956j; (2) mi cambio del nombre vacío cambió `if (!cliente.name)`, ancla de la ① de 1956b. Las tres se reanclan a la línea nueva con la MISMA mutación, y las tres siguen muriendo. Guard intacto. Y uno de método: la primera pieza (la barra) la hice antes de comprobar que movía H6, y sola no lo movía; lo dije y lo medí antes de seguir, en vez de darla por la causa.

11-dic-2026 · worktree `C:/yaqu-wt/s1-11dic-1956k` · rama `scrum-1956l-titulos-encima` (el orquestador: «lo que hagas encima, desde esta misma rama»), sobre la punta de 1956l `a989eb9d2b93a143884c6feefdd94ba5079bdb73` y el merge de `main` que el bot le hizo en el PR #3651 (`a136b9988`, con 1956k de S2 dentro). La `m` era la primera libre: `git log --all --grep=SCRUM-1956m` vacío, sin ramas `*scrum-1956m*`. Sesión S1 de relevo. Encargo del orquestador (tarea 2). LOCAL, sin empujar. Sin esquema, BD, dinero, flags ni red; nada del merchant 47; datos 100 % sintéticos. Ni textos ni estados nuevos. **El examen H6 NO se ha abierto**: ni su carpeta ni sus ficheros; solo `scripts/banco-ciego-h6.mjs`, que imprime cifras por juego.

## El diagnóstico, sin abrir el examen

Laboratorio propio, `docs/master/evidencias/SCRUM-1956/lab-h6-formas.mjs`: 7 clientes sintéticos escritos en las FORMAS que describe el registro de 1956f para H6 (cabeceras en inglés de agenda, catalán, euskera y portugués; coma con comillas y barra vertical; cabecera partida en dos filas; sin cabecera; filas basura) y variantes de la barra. Cada forma pasa por `medirJuego` del banco (0 y 1 edición). Las firmas que da (MI LECTURA):

- **0 sin editar y 0 con una edición** (la de H6c): (a) un separador que el lector no conoce: `elegirSeparador` solo sabía `;`, tabulador y coma, y un fichero con «|» salía en UNA columna; (b) una fila de títulos que no se encuentra porque ningún título es del diccionario (euskera): esa fila se queda como DATOS, estropea el «todo el contenido a favor» que se exige a una columna sin título y no se decide NINGUNA columna; (c) una barra con un `;` suelto en una celda (manda el `;`).
- **0 sin editar y bastante con una edición** (la de H6d y H6f): no hay columna de NOMBRE que el código reconozca (portugués, «First Name», sin cabecera), así que todas las filas salen `sin_nombre`. La edición que más da es siempre «c0 → nombre». Esto NO lo toca esta pieza: el nombre no se decide por contenido (ley ①).

**H6c necesita (a) y (b) a la vez** (medido en el propio H6): con la barra sola, H6c sigue en 0/0; con la fila de títulos sola (la barra quitada en `dist/` y restaurada), sigue en 0/0; con las dos, 0/48 → **34/48** con una edición. MI LECTURA: H6c es un fichero con «|» y títulos que el diccionario no conoce. No lo he comprobado mirándolo, y no lo miro.

## Las piezas (`motor.ts`)

1. **`elegirSeparador`:** `;` y tabulador primero (lo de antes, que manda); si no hay ninguno, la barra cuando fuera de comillas hay **más barras que comas**; si no, la coma.
2. **`cabeceraQueRotula`**, tercer pase de `detectarCabecera` (solo si no hay fila por las exactas ni por 1956j): la **primera** fila con dos celdas escritas o más; **sin datos** ni datos encima; con **dos columnas de datos o más** debajo (`validaComoDato`, mayoría estricta) y algo escrito encima de **todas**. No LEE los títulos: dice dónde están. Las columnas las decide el contenido (1956e) y el nombre, la persona. El motivo de la fila es el de siempre, `cabecera`.
3. **La fila separadora de una tabla con «|»** (`|---|---|`) entraba como un cliente llamado «--- ---» (su «dirección» «---» completaba la clave). Antes de la pieza 1 no se veía, porque el fichero entero salía en una columna: la destapa esta rama y se arregla aquí (regla 37). Un «nombre» sin ninguna letra ni cifra sale `rechazada` con el motivo de siempre, `sin_nombre`.

## Antes → después

**Banco de SCRUM-1949 + H5** (`banco-por-familia.mjs C:/yaqu-wt/s1-11dic-1956j C:/yaqu-wt/s1-11dic-1956k`; base = el árbol de 1956j, que en el banco da lo mismo que 1956l, medido arriba; después `motor.js` `360d9c20…`; control positivo: caza 1 de 1): **188 cifras, 0 mejoran, 0 empeoran, 0 cambios de fila de títulos o mapeo.** Todos los juegos tienen ya su fila de títulos exacta y su separador `;`: el banco prueba que lo de antes no cambia, no las piezas.

**H6 ciego** (huella `cf7e5624…` ✔, controles del instrumento en verde en todas las pasadas):

| juego | puntos0 antes → después | puntos1 antes → después |
|---|---|---|
| H6a | 25 = | 36 = |
| H6b | 0 = | 35 = |
| H6c | 0 = | 0 → **34/48** |
| H6d | 0 = | 42 = |
| H6e | 49 = | 56 = |
| H6f | 0 = | 40 = |
| **TOTAL** | **74/328 =** | **209 → 243/328** |

Antes = 1956l (`motor.js` `8249aa1d…`). Sobrantes 0 y silencio 0, antes y después, con 0 y con 1 edición. Con solo la pieza 1 (`fbe176c0…`): 74 y 209, sin cambios.

**El laboratorio**, antes (1956j) → después: la barra, la barra con espacios, con comillas y la tabla markdown pasan de **0/56 a 55/56** sin editar (la markdown, con 0 sobrantes gracias a la pieza 3); euskera (con `;`, con coma y con barra) y portugués con barra pasan de **0 a 34/56** con una edición; «partida en dos filas» pierde su sobrante (48 → 55 con una edición; eso es de 1956l). Las demás formas, iguales. Sigue en 0/0 «barra con un `;` en una celda» (abajo).

## Rojo primero, controles y mutaciones

- `tests/scrum1956m-separador-barra.test.mjs`, 2 casos. Contra la base: rojo en la línea 46 («cinco columnas, no una»); la parte de la tabla markdown se añadió después y su rojo, contra la pieza 1 ya compilada, cayó en su aserción («la fila «|---|» no entra»: entraba «---»). Controles: coma con barras dentro de una nota, punto y coma y tabulador con barras dentro, y una barra entre comillas, se leen como antes.
- `tests/scrum1956m-titulos-que-el-diccionario-no-conoce.test.mjs`, 2 casos. Contra `4d60922b4` (pieza 1 sola): rojo en la línea 63 (la fila de títulos). Controles negativos: el fichero que empieza por un cliente con datos; un cliente sin datos a media lista; una sola columna de datos debajo; un hueco encima de una columna de datos; y una lista sin datos. Con UNA edición (el nombre) entran los tres clientes con su teléfono y su correo.

Mutaciones: catálogo → `tests/scrum1956m-separador-barra.test.mjs`
Mutaciones: catálogo → `tests/scrum1956m-titulos-que-el-diccionario-no-conoce.test.mjs`
Mutaciones: una vez → `docs/master/evidencias/SCRUM-1956/mutar-motor.mjs`

Con la BASE en verde en todos: 1956m barra **3 de 3 mueren**, 1956m títulos **4 de 4**, 1956j (dos anclas nuevas) **5 de 5**, 1956b (ancla ① nueva) **3 de 3**, 1956l **4 de 4**. `dist` restaurado (huella comprobada). `node scripts/meta-guard-mutaciones.mjs --solo-censo`: salida 0.

## Hallazgos (MI LECTURA; no arreglados aquí)

- **H6d y H6f (y el puntos0 de H6c) son el NOMBRE.** No hay columna de nombre que el código reconozca, y el nombre no se decide por contenido (ley ①). Lo siguiente medible sería ampliar el diccionario EXACTO con formas de otros idiomas (p. ej. «nome», «izena», «first name», «cognoms»). **Pero eso es justo lo que el registro de 1956f dice que trae H6**, y meterlo convertiría el ciego en un examen ya visto. Lo decide el orquestador. No lo he hecho.
- **Una barra con un `;` suelto en una celda** sale en dos columnas («manda el `;`»). Elegir el separador por la regularidad de cada línea, y no por su mera presencia, lo arreglaría, pero cambia la regla de `;` y tabulador para todos los ficheros. No se ha medido.

## Medido

- `npm run build`: salida 0 sobre el último cambio de `src/`.
- Vecinos del importador (34 ficheros: los 32 de 1956l + los dos de 1956m): **278/278, 0 saltados, 0 todo**.
- Guards que el `pre-push` no corre (262, 1480f, 195 ×4, 414, 419, 836, 411): **112/112**, tras los dos reanclajes de arriba.
- `npm run guards:entrada` y `npm run pre-push`: en «Resultado».
- La tanda completa NO la he corrido (A6.2): la corre el CI sobre el merge.

## Aceptación → dónde se ve

| aceptación (literal, encargo) | dónde se ve |
|---|---|
| Busca la causa SIN abrir el examen: con la huella, el banco y fixtures tuyos que imiten la forma descrita en los registros | `lab-h6-formas.mjs` (evidencias); «El diagnóstico» |
| Si la causa cabe en una pieza pequeña y medible, hazla | H6c: las piezas 1 y 2 (más la 3, que destapa la 1); H6d/H6f: no cabe, «Hallazgos» |
| Si no, entrega el diagnóstico y para | H6d, H6f y el puntos0: diagnóstico y PARADA (decide el orquestador) |
| banco antes/después por familia, 0 empeoran o se explica cifra a cifra | 188 cifras, 0 empeoran |
| H6 antes/después | tabla de H6: 74 = · 209 → 243 |
| rojo primero; mutaciones; vecinos | «Rojo primero…» y «Medido» |
| Una punta por tarea, SIN empujar, con sus cifras | mensaje de entrega |

## Resultado (árbol final)

- Commits, en orden: `4d60922b4` (pieza 1) · `abacf8df5` (pieza 2 + reanclaje de 1956j) · `e89073fd6` (pieza 3, laboratorio, reanclaje de 1956b) · merge de `origin/scrum-1956l-titulos-encima` (`a136b9988`) en `54dab23fa` · `e48ada008` (registro) · este (resultado).
- `npm run guards:entrada`: **187/187**, salida 0, al primer pase.
- `npm run pre-push`: 39 ficheros (17 guards:entrada · 22 que tumban), **salida 0**. `tests/scrum1956k-marca-adivinado.test.mjs` (de S2, traído con el merge), en verde sobre este árbol.
- LOCAL, sin empujar. El empuje lo hace el orquestador tras revisar el diff.

---

# SCRUM-1956p · un «;» suelto en una celda no manda sobre el separador de verdad (S1, apéndice)

**Medido contra:** `origin/main` = `bdd3c0322d58b9bcf2e48d0419a58fc6ec1c7ce2` · 2026-12-11T17:46Z

A9: sin fallo que generalice — dos míos, cazados antes de entregar: el primer arreglo solo comparaba el `;` con la barra o la coma, y un fichero con tabuladores y un `;` suelto seguía partiéndose por el `;` (lo cazó el propio test); y un control («coma en todas las líneas») empataba en líneas y no medía la mitad: su mutación vivía, y se le añadió una segunda línea de título con coma.

11-dic-2026 · worktree `D:/yaqu-wt/s1-11dic-1956p` · rama `scrum-1956p-barra-con-punto-y-coma`, desde `main` `bc3aa187e` y con `main` `bdd3c0322` traído (no toca el importador). La `p` era la primera libre (la `o` es de S5): `git log --all --grep=SCRUM-1956p` vacío y sin ramas `*1956p*`. Sesión S1 de relevo. Encargo del orquestador (tarea 1). Va aquí, detrás de 1956m (es su hallazgo) y no al final, para que esta rama y la de 1956q no choquen al final del fichero; no se borra nada. LOCAL, sin empujar. Sin esquema, BD, dinero, flags ni red; datos 100 % sintéticos; ni textos ni estados nuevos. H6 no se ha abierto ni pasado.

## El defecto (reproducido con un fichero propio)

Hallazgo de 1956m: «una barra con un `;` suelto en una celda sale en dos columnas (manda el `;`)». `elegirSeparador` devolvía `;` en cuanto había UNO fuera de comillas. «Nombre|Teléfono|Email|Dirección|CP» con una dirección «C/ Mayor 1, bajo; puerta 2» salía en **2 columnas** (5 esperadas). Lo mismo con coma o tabulador de separador.

## La regla (`elegirSeparador`, `motor.ts`)

`;` y tabulador siguen mandando (lo de antes) salvo que estén **sueltos**: en la mitad de las líneas escritas o menos, **y** otro separador (`;`, tabulador, o la barra o la coma elegida como en 1956m) en MÁS líneas que ellos. La línea `if (barras > comas) return '|';` (ancla de 1956m) no cambia.

## Rojo primero, controles y mutaciones

`tests/scrum1956p-barra-con-punto-y-coma-suelto.test.mjs`, 2 casos. Contra `main`: rojo en la línea 54 (2 columnas, no 5). Controles negativos (un `;` de verdad sigue ganando): comas en 5 de 6 líneas frente a `;` en 4 de 6; barras en todas las líneas de datos; cuatro líneas de notas encima (el `;` en 2 de 6, pero ningún otro en más); dos líneas con `;` y coma en las dos; un `;` entre comillas; un tabulador suelto en un fichero de `;`.

Mutaciones: catálogo → `tests/scrum1956p-barra-con-punto-y-coma-suelto.test.mjs`
Mutaciones: una vez → `docs/master/evidencias/SCRUM-1956/mutar-motor.mjs`

Con la BASE en verde: **5 de 5 mueren** (lo de antes para el `;`; lo de antes para el tabulador; sin la mitad; sin el rival; el rival sin el tabulador). 1956m barra **3 de 3** (sus anclas siguen vivas). `meta-guard-mutaciones.mjs --solo-censo`: salida 0.

## Antes → después

Instrumento nuevo, `docs/master/evidencias/SCRUM-1956/comparar-motores.mjs`: los MISMOS ficheros generados por dos árboles, cifra a cifra (puntos y sobrantes con 0 y 1 edición, silencio, el invariante de 1956n y la huella del plan). Base `main` (`motor.js` `c0cf449b…`), después esta rama.

| población | ficheros | plan distinto | puntos0 | puntos1 | sobrantes | invariante (violan) |
|---|---|---|---|---|---|---|
| los 1.764 del invariante de 1956n | 1.764 | **0** | = | — | = | 0 → **0** |
| los mismos con un `;` suelto (coma, barra, tabulador) | 1.323 | 189 | 40.320 → **47.376** | 52.656 → **60.960** | 0 → 0 | 0 → **0** |

Los 189 que cambian son todos los de la disposición con dirección y nota (las demás no llevan `;`). 21 suben el «silencio» del banco en 1: son los del adorno `duplicado`, y la fila es la `duplicada_en_el_fichero` cuyo contacto entra por la otra (lo mismo que H6f en 1956n): antes el fichero salía en una columna y el duplicado ni se miraba. **Banco de SCRUM-1949 + H5** (`banco-por-familia.mjs`): 188 cifras, 0 mejoran, 0 empeoran, 0 cambios de fila de títulos o mapeo. Banco J (SCRUM-1947, traído con `main`): su test en verde.

**Límite, declarado:** un `;` que esté en MÁS de la mitad de las líneas (una nota con `;` en casi todas las filas) sigue mandando.

## Medido

- `npm run build`: salida 0. Vecinos del importador (41 ficheros: los de 1956n + 1956p): **310/310, 0 saltados**. Guards que el `pre-push` no corre (836, 411, 262, 414, 419, 1480f, 195 ×4): **112/112**.
- La tanda completa NO la he corrido (A6.2): la corre el CI sobre el merge.

## Aceptación → dónde se ve

| aceptación (literal, encargo) | dónde se ve |
|---|---|
| Reprodúcelo con un fichero tuyo, test en rojo | «El defecto»; rojo en la línea 54 |
| arreglo en elegirSeparador o el lector | `elegirSeparador` |
| controles negativos (un «;» de verdad sigue ganando) | caso CONTROL; sus mutaciones mueren |
| que el invariante «ninguna fila desaparece» de 1956n siga en 0 | su test en verde; 0 en 1.764 y en los 1.323 con `;` |
| Mide como en 1956n: banco, rojo primero, mutaciones y vecinos | «Antes → después», «Rojo primero…», «Medido» |

---

# SCRUM-1956n · los títulos de columna en catalán, euskera, gallego, portugués e inglés se reconocen como forma EXACTA, salvo los ambiguos (S1, apéndice)

**Medido contra:** `origin/main` = `908a9bffb8671d5fa935997f095bb61aaa870cde` · 2026-12-11T16:51Z

A9: sin fallo que generalice — uno mío, cazado por el test: el caso que comprobaba que «NOM.» y «Client.» siguen adivinadas los ponía en el MISMO fichero, y ahí compiten por el nombre (la ⑥ de 1956i) y no se adivina ninguno. Era el fixture, no la regla: cada uno va en su fichero. Y uno de método, que cuento: los dos defectos que arregla esta pieza (el nombre repetido y la fila de datos tomada por títulos) los busqué porque H6a bajó; los encontré con ficheros PROPIOS, y ninguno de los dos mueve H6.

11-dic-2026 · worktree `C:/yaqu-wt/s1-11dic-1956n` · rama `scrum-1956n-titulos-en-otros-idiomas`, nacida de la punta de `origin/scrum-1956l-titulos-encima` `4d9a49b74b2f3ac3b7241b50e37429a06e6912bc` (al empezar, #3651 no estaba en `main`); después entró (`908a9bffb`) y se trajo con `git merge`: el árbol de `main` era idéntico a esa base (`git diff 4d9a49b74 origin/main` vacío), así que ninguna cifra cambia. La `n` era la primera libre: `git log --all --grep=SCRUM-1956n` vacío, sin ramas `*1956n*` y `ls-remote` sin `scrum-1956n*`. Sesión S1 de relevo. Encargo del orquestador. LOCAL, sin empujar. Sin esquema, BD, dinero, flags ni red; nada del merchant 47; datos 100 % sintéticos. Ni textos ni estados nuevos. **El examen H6 NO se ha abierto**, ni su carpeta ni sus fallos: solo `scripts/banco-ciego-h6.mjs`, que imprime cifras por juego.

**Decisión** (SCRUM-1656 c.23441, orquestador por delegación del fundador, ~16:45Z, leída en Jira): SÍ ampliar el diccionario EXACTO con títulos en otras lenguas, con tres condiciones: ① la lista se escribe ANTES, desde el vocabulario general de cada lengua, con fuente y fecha, en un commit que no toque el motor, sin mirar H6; ② H6 queda **GASTADO para idiomas**; ③ la medida ciega de idiomas será el banco del equipo de Javier (SCRUM-1947, holdout-j). Motivo, literal: «los clientes reales en España usan títulos en las lenguas cooficiales y en inglés».

## ① La lista, antes que el motor (`cabecerasOtrosIdiomas.ts`, commit `429496991`)

Commit propio, 1 fichero, 0 líneas del motor. Vocabulario de los 11 campos del importador en ca, eu, gl, pt y en: **120 títulos, 108 formas normalizadas distintas**. Fuente y fecha en su cabecera (de conocimiento general, sin red; dónde se comprueba cada palabra: IEC/Termcat, Euskaltzaindia/Elhuyar, RAG, Priberam). Lo que se escribe igual que en castellano no se repite. No se han leído para escribirla ni H6 ni el laboratorio de 1956m (`lab-h6-formas.mjs`, que imita a H6). Las cuatro palabras de ejemplo del registro de 1956m y de la pregunta («nome», «izena», «first name», «cognoms») están porque son la palabra básica de su lengua; lo digo porque las había leído.

**Fuera de la lista por ambiguas (declaradas en su cabecera):** «estado» y «distrito» (pt: la provincia; en castellano, el estado de un registro y un barrio), «state», «county», «region», «company», «company name», «organization» (en), «NAN» (eu, el DNI: «NaN» es la celda vacía de muchas exportaciones), «sobrenome» (pt-BR, el apellido; en gallego, el apodo), «cell» sola, «direcció» (ca: la gerencia, no las señas) y las cabeceras propias de un programa concreto. **Riesgo que SÍ entra, declarado:** «apelido(s)» (apellido en gallego y pt-PT; apodo en Brasil).

## ② El motor la usa como forma EXACTA (`formasDeOtrosIdiomas`, `motor.ts`, commit `72859819b`)

Una forma de otra lengua entra solo si: ① su forma normalizada no está ya en el diccionario (con otro rol sería ambigua); ② ninguna otra lengua le da otro rol; ③ hoy no se adivina ya como abreviatura (1956i). No alimenta a `abreviaturaClara`: lo que se adivina es lo de antes.

Con la lista de hoy: **103 entran como exactas, 5 caen por ③, 0 por ① y 0 por ②.** Las 5 de ③ (`nom`, `client`, `poblacio`, `municipi`, `domicili`) ya entraban con su rol como abreviatura; como exactas, «NOM.» o «Client.» en castellano (la misma forma normalizada) dejarían de salir adivinadas y perderían la marca de S2 (1956k). ① y ② se prueban con una lista de ensayo (`formasDeOtrosIdiomas(lista)`; export declarado en `tests/_huerfanos-declarados.mjs`, SCRUM-411).

Hallazgo, no arreglado (es de 1956i, de antes): «Direcció» no entra por la lista, pero 1956i ya la adivina como abreviatura de «dirección», con su marca y su desplegable.

## Dos defectos que la lista destapaba, arreglados aquí (regla 37: misma zona, los causa esta pieza, caben)

Corridos con ficheros PROPIOS de formas comunes, antes (1956m) → después (lista sola):

| fichero propio | 1956m | con la lista, sin arreglos | con los arreglos |
|---|---|---|---|
| «Name,Given Name,Additional Name,Family Name,…» (agenda exportada) | «Ana Gómez» | **«Ana Gómez Ana Gómez»** | «Ana Gómez» |
| «Nome;Nome completo;Email» | sin fila de títulos | «Ana Ana Gómez» | «Ana Gómez» |
| sin títulos: «Ana Gómez;Customer;Mobile;000…;ana@…» | `rechazada` (a la vista) | fila 1 = títulos, **ignorada con su teléfono y su correo** (pérdida en silencio); «Supplier» entra como nombre | sin fila de títulos, como antes |

1. **`nombreSinRepetir`** (en `extraerCliente`): una pieza del nombre (de nombre o de apellidos) sobra si TODAS sus palabras están en otra pieza de NOMBRE más larga, o igual y anterior. Si ninguna contiene a otra («Ana» + «Gómez»; «Talleres Sur» + «Ana Gómez»), se pegan como siempre. Un apellido no se come al nombre.
2. **`detectarCabecera`, primer pase:** una fila con un DATO (teléfono, correo, NIF o CP) no cuenta como fila de títulos, como ya hacían los pases 2 (1956j ③) y 3 (1956m ②).

## 🔴 PARADA: el ejemplo de 1956m era euskera

`tests/scrum1956m-titulos-que-el-diccionario-no-conoce.test.mjs` usaba «Izena;Telefonoa;Posta elektronikoa;Herria» como ejemplo de títulos que el diccionario NO conoce; con la decisión, los conoce, y 2 de sus 2 casos caían. Mismo caso que `b2b1bd086` de 1956i (SCRUM-1656 c.23428): el test codificaba la regla vieja. Se cambia el ejemplo por «Quién;Llamar a;Escribir a;Dónde» (en ninguna lista), **las aserciones no cambian**, sus 4 mutaciones siguen muriendo, y lo que medía el euskera lo mide ahora el test de 1956n. Va **en un commit aparte**, `2bb95ea61`, para revisarlo o tirarlo solo. **Pide el OK del orquestador**; sin él, el CI cae en 1956m.

## Antes → después

**Banco de SCRUM-1949 + H5** (`banco-por-familia.mjs C:/yaqu-wt/s1-11dic-1956k C:/yaqu-wt/s1-11dic-1956n`; base = la punta de 1956m sin tocar, `motor.js` `360d9c20…`; control positivo: caza 1 de 1): **188 cifras · 2 mejoran · 0 empeoran · 186 iguales**; fila de títulos 20 de 20.

| cifra | antes → después | por qué |
|---|---|---|
| H5d/talCual puntos0 | 14 → **24** | «First name» (en) es ahora nombre exacto: la columna 0 pasa de `ignorar` a `nombre` |
| H5d/nifValido puntos0 | 14 → **24** | la misma columna |

**Laboratorio de 1956m** (`lab-h6-formas.mjs`, ficheros propios; corrido DESPUÉS de escribir la lista, para medir): 7 formas mejoran y 0 empeoran: catalán 41 → **55/56** sin editar; euskera, portugués, euskera con comas y con barra, portugués con barra 0 → **55/56**; inglés de agenda 34 → 37.

**H6 ciego — GASTADO para idiomas** (condición ② de la decisión: la cifra se publica y **no prueba que generalice**). Huella `cf7e5624…` ✔, controles del instrumento en verde en todas las pasadas. Antes = la base (`360d9c20…`); después = esta rama (`c0cf449b…`). Las tres versiones de la rama (lista sola, + nombre, + primer pase) dan **las mismas cifras**: ninguno de los dos arreglos mueve H6.

| juego | puntos0 antes → después | sobrantes0 | silencio0 | puntos1 antes → después |
|---|---|---|---|---|
| H6a | 25 → **23** | 0 → **1** | 0 | 36 → **28** |
| H6b | 0 = | 0 | 0 | 35 → 42 |
| H6c | 0 → 40 | 0 | 0 | 34 → 46 |
| H6d | 0 = | 0 | 0 | 42 = |
| H6e | 49 = | 0 | 0 | 56 = |
| H6f | 0 → 54 | 0 | 0 → **1** | 40 → 55 |
| **TOTAL** | **74 → 166/328** | 0 → 1 | 0 → 1 | **243 → 269/328** |

🔴 **H6a baja (−2 sin editar, −8 con una edición, 1 sobrante) y H6f gana 1 pérdida en silencio, y NO sé por qué.** Sin abrir el examen probé lo que se me ocurre que la lista puede romper, con ficheros propios: agenda con el nombre entero y sus partes, «First/Middle/Last Name», dos columnas de nombre, cliente + persona de contacto, títulos partidos en dos filas, un título de listado encima, filas de datos con palabras de la lista en un fichero sin títulos. Dos de esas formas estaban rotas (arregladas arriba); ninguna reproduce lo de H6a ni H6f. Seguir buscando con H6 como señal sería ajustarse al examen. **Decide el orquestador** si la pieza se empuja con eso dicho; lo que lo medirá a ciegas es holdout-j (SCRUM-1947).

## Rojo primero, controles y mutaciones

`tests/scrum1956n-titulos-en-otras-lenguas.test.mjs`, 6 casos. Contra el `motor.js` de la base (con la lista ya compilada, que es el estado del commit ①; cambiado en `dist/` y restaurado con la huella comprobada): **3 rojos** — ① en su aserción (catalán: los roles, línea 76), ② y ③ con `TypeError` porque `formasDeOtrosIdiomas` no existía (como la ③ de 1956i); el CONTROL de «lo que la lista deja fuera» sale verde en la base **a propósito**, y lo tumba la mutación que mete «NAN» en la lista. Los casos del nombre y de la fila de datos se añadieron después: su rojo es su mutación (abajo), con el resto del motor puesto.

Controles: una forma limpia entra; dos lenguas con el MISMO rol entran; «NOM.», «Nom», «Client.», «Població», «Domicili» siguen adivinadas; «Estado», «Distrito», «State», «Company», «Sobrenome» siguen `ignorar`; una fila «NaN;NaN» no es la de títulos; «Ana» + «Gómez» y «Talleres Sur» + «Ana Gómez» se pegan como siempre; dos columnas con el mismo nombre lo dan una vez; un apellido no se come al nombre; con su fila de títulos encima, la lista entra.

Mutaciones: catálogo → `tests/scrum1956n-titulos-en-otras-lenguas.test.mjs`
Mutaciones: una vez → `docs/master/evidencias/SCRUM-1956/mutar-motor.mjs`

`mutar-motor.mjs` admite ahora cualquier `.js` del módulo del importador (la mutación de la lista vive en `cabecerasOtrosIdiomas.js`), y restaura y comprueba byte a byte cada uno. Con la BASE en verde en todos: 1956n **9 de 9 mueren** (sin la lista; sin ③; sin ①; sin ②; sin la regla del nombre; la pieza de apellidos contiene; sin el desempate; el primer pase acepta datos; «NAN» en la lista). 1956j 5/5, 1956i 8/8, 1956l 4/4, 1956m barra 3/3, 1956m títulos 4/4 (con su ejemplo nuevo), 1956b 3/3. `dist` intacto (huella comprobada). `node scripts/meta-guard-mutaciones.mjs --solo-censo`: salida 0.

## Medido

- `npm run build`: salida 0 sobre el último cambio de `src/`.
- Vecinos del importador (39 ficheros: los que cargan `importadorClientes`, `importarClientes`, `importadorVistaPrevia` o el banco, más 1905, 1924, 1925, 1987, 1996, 514, 521 y todos los 1956*): **305/305, 0 saltados, 0 todo**.
- Guards que el `pre-push` no corre (836, 411, 262, 414, 419, 1480f, 195 ×4; 10 ficheros): **112/112**.
- `npm run guards:entrada` y `npm run pre-push`: en «Resultado».
- La tanda completa NO la he corrido (A6.2): la corre el CI sobre el merge.

## Aceptación → dónde se ve

| aceptación (literal, encargo) | dónde se ve |
|---|---|
| SCRUM-1956, la siguiente letra libre (compruébala) | `n`; comprobación arriba |
| Primero la lista (commit 1) | `429496991`, solo `cabecerasOtrosIdiomas.ts` |
| La lista se escribe ANTES y desde el vocabulario general … NUNCA mirando el examen H6 ni sus fallos. Va al repo con fuente y fecha, en un commit propio que no toque el motor | cabecera de `cabecerasOtrosIdiomas.ts` (fuente, fecha, lo que no es fuente) |
| Después, el motor la usa como forma EXACTA (commit 2) | `72859819b`, `formasDeOtrosIdiomas` + `rolDeCabecera` |
| una forma ambigua no entra, y lo declaras | exclusiones de vocabulario (cabecera de la lista); ①②③ del motor: 5 por ③, 0 por ①②; test, casos 2 y 3 |
| banco por familia antes y después (0 empeoran o se explica cifra a cifra) | 188 cifras, 0 empeoran; H5d +10 explicado |
| H6 antes y después (marcado como gastado) | tabla de H6, «GASTADO para idiomas»; H6a y H6f: PARADA |
| rojo primero, mutaciones y vecinos | «Rojo primero…» y «Medido» |
| En el registro, H6 queda «GASTADO para idiomas» | este apéndice |
| La punta SIN empujar, con las cifras | mensaje de entrega |

## Resultado (árbol final)

- Commits, en orden: `429496991` (la lista, sin motor) · `72859819b` (motor + test nuevo + export declarado) · `2bb95ea61` (ejemplo de 1956m, PENDIENTE DEL OK) · merge de `origin/main` `908a9bffb` (`f700d03d5`, árbol de `main` = la base) · el registro con `mutar-motor.mjs` · este (resultado).
- `npm run guards:entrada`: **187/187**, salida 0, al primer pase. Los de árbol entero que nombra (694, 710b, 737) más 1294 y 836: **45/45**.
- `npm run pre-push`: 39 ficheros (17 guards:entrada · 22 que tumban), **salida 0**.
- LOCAL, sin empujar. El empuje lo hace el orquestador tras revisar el diff.

## Tras la PARADA 2: ninguna fila desaparece (invariante sobre ficheros generados)

**Decisiones del orquestador** (mensaje a S1, 11-dic-2026, tras la entrega): PARADA 1 (`2bb95ea61`) **aceptada**. PARADA 2: no se empuja todavía. Una pérdida en silencio no se acepta, se mida con lo que se mida, y no se busca con H6 como señal: invariante escrito como test, corrido sobre muchos ficheros generados; si se reproduce, rojo + arreglo + control; si no, parar.

**¿Por qué el guard de «silencio 0» no lo cazó?** Hay dos razones, y las dos se han medido:
1. El guard (`perdidasEnSilencio0 === 0` en `scrum1956b` y `scrum1956e`, y el ancla de `scrum1949`) corre **solo sobre los juegos del banco**. H6 está fuera del repo y no corre en el CI.
2. `perdidasEnSilencio` (`tests/_banco-ia-importador.mjs`) cuenta **toda** fila IGNORADA con un contacto, también la `duplicada_en_el_fichero`, que sale con su motivo y su texto en la vista previa («Repetida en el archivo», `importadorVistaPrevia.js:50`) y cuyo contacto entra por la fila de la que es copia. Medido en H5d, que trae un duplicado: **1 antes y 1 después**, y ese 1 es la fila duplicada.

**El invariante:** `tests/scrum1956n-ninguna-fila-desaparece.test.mjs`. Sobre cada fichero: ① el plan tiene una fila por cada fila del fichero, cada una con estado, y la ignorada o rechazada con motivo (ninguna fila escrita sale `fila_vacia`); ② una fila con un contacto que sale IGNORADA solo puede serlo por `duplicada_en_el_fichero`, y entonces su contacto está en una fila importada. **Población:** 9 «idiomas» (es, abreviaturas, ca, eu, gl, pt, en, títulos raros y sin títulos) × 4 separadores (`;` `,` `|` tabulador) × 7 disposiciones de columnas (completa, mínima, nombre entero, nombre entero + partes, con huecos, desordenada, con columnas de tipo y etiqueta) × 7 adornos (nada, título, dos títulos, totales, duplicado, fila vacía en medio, una fila con un correo encima) = **1.764 ficheros**.

| motor | ficheros que violan el invariante |
|---|---|
| base (1956m, `360d9c20…`) | **0 de 1.764** |
| esta rama (`c0cf449b…`) | **0 de 1.764** |
| esta rama SIN la regla del primer pase (la mutación) | **56 de 1.764**: «ignorada por `cabecera` con un contacto dentro», en ficheros sin títulos o con títulos desconocidos y columnas de tipo y etiqueta |

Es decir: el invariante caza el defecto que ya arreglé arriba (control positivo), y con el motor de la rama no encuentra ninguna fila que desaparezca. Controles del detector: un plan fabricado con una fila con contacto ignorada por `cabecera` da ②; una fila de menos, o una rechazada sin motivo, dan ①; una duplicada cuyo contacto no entra por ningún sitio da ②. Y los ficheros con duplicado producen ≥ 100 filas marcadas `duplicada_en_el_fichero`, que son todas sus ignoradas con contacto: ② no se cumple sobre el vacío.

**Lo de H6f, con un fichero propio** (MI LECTURA: el mecanismo encaja con H6f, pero sin abrirlo no lo puedo confirmar). Un fichero portugués de 3 clientes con el primero repetido:
- con la base, las 4 filas de datos salen `rechazada: sin_nombre` (no hay columna de nombre), y el banco da **silencio 0**: el duplicado ni se llega a mirar;
- con esta rama, entran 2 y la 4 sale `ignorada: duplicada_en_el_fichero`, y el banco da **silencio 1**, sin que se pierda ningún contacto.

Encaja con lo que se ve de H6f (sin editar pasa de 0 a 54, sobrantes 0, silencio de 0 a 1). Si se quiere certeza sin leer el contenido, se podría desglosar la cifra de silencio por motivo en el ejecutor de H6 (`scripts/banco-ciego-h6.mjs`, de S5), que sigue imprimiendo solo agregados. Eso no lo he tocado.

**H6** no se vuelve a medir: el motor no cambia en este tramo (solo el test), y su `motor.js` es el mismo `c0cf449b…` de la tabla de arriba. **H6a** (−2 y −8, 1 sobrante) sigue sin explicar. El orquestador lo acepta si se dice.

Mutaciones: catálogo → `tests/scrum1956n-ninguna-fila-desaparece.test.mjs`
Mutaciones: una vez → `docs/master/evidencias/SCRUM-1956/mutar-motor.mjs`

Con la BASE en verde: **2 de 2 mueren** (el primer pase vuelve a aceptar datos: 56 ficheros; el duplicado deja de marcarse: cae el control de la rama ②).


# SCRUM-1956o · el contador de «pérdidas en silencio» no cuenta un duplicado bien detectado, y H6 lo desglosa por motivo (S5, apéndice)

**Medido contra:** `origin/main` = `ed9392ae4edf2bdd86f833fc6e581459f48687f5` · 2026-12-11T17:15:02Z

Rama de `908a9bffb`, con `origin/main` mergeado en `dae9f454c` · worktree `D:/yaqu-wt/s5-11dic-1956o` (en D: porque C: se llenó; abajo, A9).

A9: aviso → cicatriz S5 «Lancé `npm ci` en un worktree nuevo de C:/yaqu-wt sin medir antes el disco libre de esa unidad, y llenó C: para todas las sesiones de la máquina (ENOSPC, 372 MB libres; SCRUM-1956o): un árbol con su `node_modules` ocupa ~500 MB (238 + 260 medidos)» — no se pudo comprobar: el `npm ci` se lanza a mano y ningún hook ni guard del repositorio mide el disco antes

**Encargo** (orquestador → S5, 11-dic por la tarde), en una línea: que `perdidasEnSilencio` no cuente una fila `duplicada_en_el_fichero` cuyo contacto entra por una fila importada (y sí la cuente si apunta a nada o si su contacto no entra), que el ejecutor de H6 desglose el silencio por motivo con solo agregados, y medir antes y después sobre el banco y sobre H6 sin abrir el examen. Rama `scrum-1956o-silencio-por-motivo`: la letra `o` estaba libre (`git ls-remote --heads origin "*1956o*"` vacío y sin rama local).

## Qué cambia

- **`tests/_banco-ia-importador.mjs`** · `silencioPorMotivo(tabla, plan)` devuelve `{ cuentan, noCuentan }`: las filas IGNORADAS con un dato de contacto, por motivo, solo recuentos. «Con contacto» es el mismo predicado de antes. Una `duplicada_en_el_fichero` sale del motor con `cliente: null` (no dice de qué fila es copia), así que se busca por sus contactos (correos, teléfonos y NIF de la fila cruda, con las mismas claves que el cliente):
  - ninguna fila importada comparte un contacto con ella → **cuenta**, `duplicada_en_el_fichero:apunta_a_nada`;
  - alguna lo comparte, pero ninguna trae TODOS sus contactos → **cuenta**, `duplicada_en_el_fichero:contacto_que_no_entra`;
  - una fila importada trae todos sus contactos → **no cuenta**, `duplicada_en_el_fichero:cubierta`.
  Cualquier otro motivo con contacto cuenta, con su motivo. `perdidasEnSilencio` = la suma de `cuentan`. `medirJuego` lleva el desglose en `detalle.silencio0` (no se ancla: lo que se ancla sigue siendo `perdidasEnSilencio0`).
  Es más estricto que el invariante ② de S1 (`scrum1956n-ninguna-fila-desaparece`, «alguno de sus contactos está importado»): aquí, un correo o teléfono de más en la copia, que no entra por ninguna fila, sigue contando.
- **`scripts/banco-ciego-h6.mjs`** · tras la tabla, un bloque «silencio0 por motivo», por juego y total, con las claves de motivo del motor y sus recuentos. Ni filas ni valores. Si el desglose no suma `silencio0`: CIEGO. Si el banco del árbol medido es anterior y no trae `silencioPorMotivo`, lo dice en su línea y deja solo el total. La `--autoprueba` gana un sexto mutante: un desglose que no suma tiene que salir CIEGO por su motivo. Queda en **7/7**.
- **Quién más comparte el contador** y recibe el arreglo sin tocarlo: `scripts/cerebro/medir-tarea.mjs` (suma `perdidasEnSilencio0` para el acta del cerebro; sus juegos dan 0 antes y después), y `banco-por-familia.mjs` y `lab-h6-formas.mjs` de estas evidencias. No imprimen el desglose: lo tienen en `detalle.silencio0` si un día lo quieren.
- El motor del importador (`src/…/importadorClientes/`) **no se toca** (es de S1).

## Rojo primero, controles y mutaciones

`tests/scrum1956o-silencio-por-motivo.test.mjs`, 8 casos, commiteado solo (`bfcc95fb9`) y corrido contra el banco de `908a9bffb`: **8 rojos**. ①, ①b y ⑤ caen en su aserción (`1 ≠ 0`; ⑤ es **H5d, que hoy da silencio 1 por su fila 4 repetida**: la lectura de S1, confirmada en el banco). Los demás caen porque `silencioPorMotivo` no existe. Las aserciones de CONTROL sobre los estados del plan (la fila 4 sale `duplicada_en_el_fichero`) pasaron ya en el rojo: los ficheros del test ejercitan el duplicado. Con el banco nuevo: **8/8**.

Controles negativos: ② la copia repite el correo y trae un teléfono que no entra → cuenta 1 (`contacto_que_no_entra`). ③ La fila original pasa a rechazada, o no hay ninguna importada → cuenta 1 (`apunta_a_nada`). ④ Otro motivo con contacto sigue contando con su motivo, y una ignorada sin contacto no aparece. ⑥ En todo el banco (10 juegos × 2 variantes = 20 medidas), el desglose suma la cifra, y ve filas: no se cumple sobre el vacío.

Mutaciones: catálogo → `tests/scrum1956o-silencio-por-motivo.test.mjs`
Mutaciones: una vez → `docs/master/evidencias/SCRUM-1956/mutar-silencio.mjs`

`mutar-silencio.mjs` lee el catálogo por AST, corre primero la BASE (8 de 8 en verde) y restaura cada mutación comprobando los bytes contra los de disco: **3 de 3 mueren por su caso**. m1, sin el descuento: caen ①, ①b y ⑤. m2, «comparte uno» en vez de «trae todos»: cae ②. m3, sin la rama de «apunta a nada»: cae ③. El mutante del ejecutor lo ejerce `--autoprueba` (arriba, 7/7). El árbol queda limpio (`git status --porcelain` vacío).

## Medido (solo agregados; el examen H6 no lo he abierto ni impreso)

**H6 ciego** (`node scripts/banco-ciego-h6.mjs --arbol …`, el ejecutor de esta rama; huella `cf7e5624…` ✔; controles del instrumento 328/328 · 0/328 · NIF 40/40 · réplica 6/6 en todas las pasadas; intentos de red 0). El 1 de H6f salió con el motor de 1956n, no con el de `main`, así que se mide con los dos. Para el de 1956n, un worktree de medida desechable a la punta `origin/scrum-1956n-titulos-en-otros-idiomas` = `31187dcc9`, con su build. «Después» es ese mismo árbol con este `_banco-ia-importador.mjs`: 1956n no toca ese fichero desde `908a9bffb`, comprobado con `git diff`.

| motor | banco | silencio0 por juego (a b c d e f) | TOTAL silencio0 | desglose |
|---|---|---|---|---|
| 1956n `c0cf449b…` | antes `9a5a4e48…` | 0 0 0 0 0 **1** | **1** | (el banco viejo no desglosa) |
| 1956n `c0cf449b…` | después `c593bbb8…` | 0 0 0 0 0 **0** | **0** | H6f: cuentan —, no cuentan `duplicada_en_el_fichero:cubierta 1` |
| main `360d9c20…` | después `c593bbb8…` | 0 0 0 0 0 0 | 0 | — en los seis |

Con el motor de 1956n, **el silencio de H6f pasa de 1 a 0, y el desglose dice que ese 1 era una duplicada cubierta**: su contacto entra por una fila importada. La lectura de S1 era buena. El resto de cifras de H6 es idéntico antes y después, juego a juego (puntos0 166/328, sobrantes0 1, puntos1 269/328, la tabla de 1956n). El contador no mueve puntos.

**Banco por familia** (`banco-por-familia.mjs <base> <después>`; las bases son copias desechables de `dist/` y del banco de `908a9bffb`, banco `9a5a4e48…`; control positivo: caza 1 de 1), con los dos motores:

| motor | cifras | mejoran | empeoran | iguales | títulos/mapeo distintos |
|---|---|---|---|---|---|
| main `360d9c20…` | 188 | 2 | 0 | 186 | 0 |
| 1956n `c0cf449b…` | 188 | 2 | 0 | 186 | 0 |

Las dos que mejoran son `H5d/talCual` y `H5d/nifValido perdidasEnSilencio0: 1 → 0`. Es el duplicado de H5d, «la fila 4 REPETIDA (mismo email): entra una sola vez» según su cabecera. El ancla (`ancla.json`, H…H4b) no cambia: todo su silencio ya era 0.

- `npm run build`: salida 0, tras el merge de `origin/main`.
- Vecinos (los 31 `tests/*.test.mjs` que cargan el banco, `importadorClientes`, `importarClientes`, `importadorVistaPrevia` o el ejecutor, más 836, 411, 262, 414 y 419; 36 ficheros): **289/289, 0 saltados, 0 todo**.
- La tanda completa NO la he corrido (A6): la corre el CI sobre el merge. C: estaba por debajo del umbral de disco.
- De paso: un `Set-Content -Encoding utf8` de PowerShell 5.1 me metió un BOM delante del `#!` de `banco-ciego-h6.mjs`. Lo vi contando los bytes y lo quité antes del commit. Es la familia de mi cicatriz del 7-oct.

## Hallazgos

- **C: se queda sin disco.** Cada worktree con su `node_modules` ocupa ~500 MB, y C: tenía ~630 MB libres antes de mi `npm ci`. Se lo dije al orquestador en el momento. Liberarlo lo decide él con el fundador. Mis dos árboles de esta tarea viven en D:.
- **Dos apéndices al final del mismo fichero se fusionan SIN conflicto y ENTRELAZADOS.** Aquí había avisado de un conflicto, y no lo hubo. El merge de `origin/main` (1956n ya dentro, `bc3aa187e`) entró limpio en `2a61774a6`, pero git casó las líneas comunes de los dos apéndices («## Aceptación → dónde se ve», la cabecera de su tabla, «## Medido»…) y mezcló trozos de uno y del otro. Ninguna línea se perdió, así que `git diff` solo enseñaba sumas, pero en dos tramos por lado (64 + 9 y 86 + 49). Lo cazó cuadrar líneas: base 1.094 + 78 mías + 140 de 1956n daba 1.312, y salieron 1.307. Rehecho como `main` entero más este apéndice detrás, byte a byte. Ahora `git diff -U0` contra `origin/main` da un único tramo de +78, y contra mi rama un único tramo de +140. Para quien mergee un apéndice: el diff de cada lado tiene que ser UN tramo de sumas, no solo «0 líneas quitadas».

## Aceptación → dónde se ve

| aceptación (literal, encargo) | dónde se ve |
|---|---|
| Que el contador de silencio NO cuente una fila `duplicada_en_el_fichero` cuyo contacto entra por una fila importada | `silencioPorMotivo` en `tests/_banco-ia-importador.mjs`; `tests/scrum1956o-silencio-por-motivo.test.mjs` ①, ①b, ⑤ |
| Si la duplicada apunta a nada, o su contacto no entra, SÍ cuenta: control negativo | mismo test, ② y ③ |
| Que el ejecutor del examen ciego … desglose el silencio POR MOTIVO, solo con agregados | `scripts/banco-ciego-h6.mjs`, bloque «silencio0 por motivo» y mutante 6 de `--autoprueba` |
| (y los que compartan el contador) | reciben el arreglo por el mismo `perdidasEnSilencio`; el desglose, en `detalle.silencio0` de `medirJuego` («Qué cambia») |
| Mide antes y después sobre el banco y sobre H6 … el silencio de H6f debe pasar de 1 a 0 si la lectura de S1 es buena | tablas de «Medido»: H6f 1 → 0, `cubierta 1`; banco 188 cifras, 0 empeoran |
| Rojo primero, mutaciones, vecinos y A MANO 836/411/262/414/419 | «Rojo primero…» y «Medido» |
| Rama scrum-1956o-silencio-por-motivo (comprueba que la letra está libre) | cabecera de este apéndice |
| Registro en docs/master/SCRUM-1956.md como apéndice | este apéndice |
| La punta SIN empujar, MANDADA con SendMessage a «orquestador» | mensaje de entrega |

---

# SCRUM-1956q · por debajo de dos filas con datos, un título que se repite en su columna es un valor (S1, apéndice)

**Medido contra:** `origin/main` = `bdd3c0322d58b9bcf2e48d0419a58fc6ec1c7ce2` · 2026-12-11T17:46Z

A9: sin fallo que generalice — uno mío, cazado por el banco antes de entregar: mi primera regla («ninguna fila con dos clientes encima es la de títulos», como los pases 2 y 3) tumbaba H3a (fila de títulos en la 6, con clientes encima: SCRUM-1905 lo admite y los marca como duda): 10 cifras del banco y 5 vecinos en rojo. La cambié por la de abajo, más estrecha. El banco no lo tapé: lo corrí y lo leí.

11-dic-2026 · worktree `D:/yaqu-wt/s1-11dic-1956q` · rama `scrum-1956q-titulos-bajo-los-clientes`, desde `main` (`bc3aa187e`, y `bdd3c0322` traído, que no toca el importador). La `q` era libre: `git log --all --grep=SCRUM-1956q` vacío y sin ramas `*1956q*`. Sesión S1 de relevo. Encargo del orquestador (tarea 2). LOCAL, sin empujar. Sin esquema, BD, dinero, flags ni red; datos 100 % sintéticos; ni textos ni estados nuevos. **H6 no se ha abierto ni pasado** (GASTADO para idiomas).

## La búsqueda, sin H6

`docs/master/evidencias/SCRUM-1956/comparar-motores.mjs`, población «q»: 2.000 ficheros al azar (semilla 1) con los títulos de `cabecerasOtrosIdiomas.ts` **mezclados** con castellano (por columna, con probabilidad de castellano 0, 0,3, 0,5 u 0,8), títulos fuera de la lista (Company, State, Last Name, Group Membership…), columnas de agenda (tipo «Customer/Supplier», etiqueta «Mobile/Home», empresa, cargo…), los 4 separadores, los 7 adornos del invariante y cuatro formas de título (una fila, fila de grupo encima, partida en dos filas, sin títulos). El esperado sale de los VALORES generados. Los MISMOS ficheros por el motor de antes de 1956n (`360d9c20…`: el árbol de 1956m, cuyo importador es idéntico al de `ed9392ae4`, el `main` anterior a #3655) y por el de `main` (`c0cf449b…`):

| | antes de 1956n | main |
|---|---|---|
| puntos0 | 34.934 | 70.392 |
| puntos1 | 71.872 | 88.507 |
| sobrantes0 | 30 | **43** |
| ficheros que empeoran en puntos o sobrantes | — | 43 |

## Lo que empeora, por mecanismo (MI LECTURA)

1. **Sin títulos, una fila de cliente SIN datos se toma por la de títulos** (3 ficheros, los únicos de la forma «sin títulos» que empeoran; 14 de los 43 sobrantes). Columnas de agenda: «Marta Vidal;;;;España;;Customer;Mobile». «Customer» es exacta desde 1956n (y «Mobile» ya lo era), y la fila no tiene ningún DATO, así que la regla de 1956n no la para. Las filas de alrededor entran con «Customer» de nombre (5 sobrantes) y la edición que más da vale menos (35 → 30). Antes de 1956n: sin fila de títulos y las seis `rechazada: sin_nombre`, a la vista. **Arreglado aquí.**
2. **Títulos partidos en dos filas** (37 ficheros): la primera mitad de un título de otra lengua es, sola, la forma exacta de OTRO campo: «Enderezo / electrónico» y «Adreça / electrònica» (correo) dan «Enderezo», «Adreça» (dirección), y la segunda mitad («Electrònica», «Completo») entra como un cliente (sobrante). En castellano pasa igual con «Dirección / electrónica»: no es nuevo, la lista lo hace más probable. Arreglarlo es leer los títulos partidos como UNO (pieza nueva) o tocar la lista: **no lo hago; lo decide el orquestador.** En esos 37, en total: puntos0 iguales, puntos1 suben (1.552 → 1.717), sobrantes0 5 → 14.
3. **Fila de grupo encima de los títulos** (1 fichero): «Contact;Kontaktua» tiene dos exactas y gana a unos títulos abreviados. En castellano («Contacto;Dirección» encima) también. No lo hago.
4. Dos ficheros con DOS columnas de nombre («izena» con «Ana» y «client» con «Ana Gómez Ruiz») son de mi generador, no del motor: los dos títulos son nombre en la lista. No es un fallo.

Lo demás que «empeora» (87 ficheros) es solo el silencio del banco en los del adorno `duplicado`: la fila `duplicada_en_el_fichero`, cuyo contacto entra por la otra (el mecanismo de H6f en 1956n). Y el invariante de 1956n da violaciones «duplicada de nada» en esta población (14 antes de 1956n, 24 en main, 23 con esta rama): son duplicados cuyo único dato es un NIF, y el detector solo mira correo y teléfono (`contactosCrudos`); su original entra con el NIF. Límite del detector, no una pérdida; no lo toco (es el test de 1956n).

**¿Es esto lo de H6a?** El mecanismo 1 encaja con lo que se ve (sobrante +1, la edición vale menos), y el 2 también (H6 tiene «cabecera partida en dos filas», según el registro de 1956f). Sin abrir H6 no puedo decir cuál, ni si es otro. No lo vuelvo a pasar: está GASTADO.

## La regla (`detectarCabecera`, pase 1, `motor.ts`)

Por debajo de DOS filas con datos o más, una celda cuyo texto (normalizado) se **repite en su columna** es un valor, no un título, y no cuenta. La fila de títulos de verdad no repite sus títulos. Lo que no cambia: la fila de arriba del todo (puede repetirse más abajo, en un salto de página); una fila de títulos con clientes encima (SCRUM-1905, H3a); y una línea de señas del que exporta encima (por eso dos y no una). La línea `if (f.some(esDato)) return; // SCRUM-1956n` (ancla de 1956n) no cambia.

## Rojo primero, controles y mutaciones

`tests/scrum1956q-titulos-bajo-los-clientes.test.mjs`, 2 casos. Contra `main`: rojo en la línea 61 (fila de títulos = 4, la de Marta Vidal). Con el motor de antes de 1956n el mismo fichero da `null` y, con la edición, lo mismo que esta rama. Controles negativos: títulos arriba; repetidos en un salto de página; lo mismo con una línea de señas encima; clientes ENCIMA de la fila de títulos; títulos en catalán con un título del listado encima.

Mutaciones: catálogo → `tests/scrum1956q-titulos-bajo-los-clientes.test.mjs`
Mutaciones: una vez → `docs/master/evidencias/SCRUM-1956/mutar-motor.mjs`

Con la BASE en verde: **4 de 4 mueren** (sin la regla; sin mirar la repetición; con una fila basta; siempre). Vecinos: 1956n invariante 2/2, 1956n lenguas 9/9, 1956j 5/5, 1956m títulos 4/4, 1956l 4/4. `meta-guard-mutaciones.mjs --solo-censo`: salida 0.

## Antes → después

Base `main` (`c0cf449b…`), después esta rama (`52676441…`):

| población | ficheros | plan distinto | empeoran | sobrantes0 | invariante (violan) |
|---|---|---|---|---|---|
| los 1.764 del invariante de 1956n | 1.764 | **0** | 0 | = | 0 → **0** |
| «q» (semilla 1) | 2.000 | 3 | **0** | 43 → **29** | 24 → 23 |

Contra el motor de antes de 1956n, la rama da sobrantes0 30 → 29: lo que subía por el mecanismo 1 ha vuelto. **Banco de SCRUM-1949 + H5**: 188 cifras, 0 mejoran, 0 empeoran, 20 de 20 con su fila de títulos. Banco J (SCRUM-1947): su test en verde.

## Medido

- `npm run build`: salida 0. Vecinos del importador (41 ficheros: los de 1956n + 1956q): **310/310, 0 saltados**. Guards que el `pre-push` no corre (836, 411, 262, 414, 419, 1480f, 195 ×4): **112/112**.
- La tanda completa NO la he corrido (A6.2): la corre el CI sobre el merge.

## Aceptación → dónde se ve

| aceptación (literal, encargo) | dónde se ve |
|---|---|
| H6 está GASTADO para idiomas y NO se abre | no se ha abierto ni pasado |
| genera ficheros con las formas nuevas de cabecerasOtrosIdiomas.ts mezcladas con castellano | población «q», «La búsqueda» |
| busca un caso que empeore respecto a main~antes-de-1956n (compara los dos motores sobre los mismos ficheros generados) | primera tabla; «Lo que empeora» |
| Si lo encuentras: rojo, arreglo y control negativo | mecanismo 1: «La regla», «Rojo primero…» |
| Si … no aparece, PARA y entrega el diagnóstico | mecanismos 2 y 3: diagnóstico, sin arreglar |

---

# SCRUM-1956r · unos títulos partidos en dos filas se leen como UNO cuando su unión da un título conocido (S1, apéndice)

**Medido contra:** `origin/main` = `5f2f72e0d403b14dd98880758a76c363313ad4a9` · 2026-12-11T18:13Z

A9: sin fallo que generalice — dos míos, cazados antes de entregar: mi diagnóstico de 1956q decía «en castellano pasa igual con “Dirección / electrónica”», y «Dirección electrónica» NO está en el diccionario (el test usa en castellano «Correo / electrónico»; la lista no se toca); y mi primera regla unía también la fila separadora `|---|` de una tabla markdown («Nombre ---» se normaliza a «nombre»): cayó el test de 1956m, y ahora un trozo de título tiene que llevar alguna letra o cifra.

11-dic-2026 · worktree `D:/yaqu-wt/s1-11dic-1956r` · rama `scrum-1956r-titulos-partidos`, nacida de `origin/scrum-1956q-titulos-bajo-los-clientes` (`ba6fbc70f`): toca el mismo `detectarCabecera`. Después traje `main` (`5f2f72e0d`, con 1956p dentro); 1956q todavía no está en `main`. La `r` estaba libre: `git log --all --grep=SCRUM-1956r` vacío, sin ramas `*1956r*` ni en `ls-remote`. Sesión S1. Encargo del orquestador, **decisión SCRUM-1656 c.23457** (por delegación): «dos filas de títulos seguidas se leen como UN título cuando su unión da un título conocido». LOCAL, sin empujar. Sin esquema, BD, dinero, flags ni red; datos 100 % sintéticos; ni textos ni estados nuevos (la segunda fila sale con el motivo de siempre, `cabecera`). **H6 no se ha abierto ni pasado.** La fila de grupo (③ de 1956q) está aparcada y no se ha tocado.

## La regla (`motor.ts`)

- **`continuaLosTitulos`:** la fila n+1 continúa la n si MÁS DE LA MITAD de sus celdas escritas, unidas a la de encima, dan un título del diccionario EXACTO (`rolDeCabecera`, sin ampliarlo). La celda tiene que llevar alguna letra o cifra y caer debajo de un título escrito.
- **`titulosDe`:** devuelve los títulos de la fila, con los de debajo pegados detrás cuando la continúan. Lo usan `proponerColumnas`, `planConMapeo` (la vista previa los vuelve a calcular desde la tabla) y los roles de `clasificarPrevia`.
- **`clasificarPrevia`:** la fila que continúa sale `ignorada: cabecera`.
- **`filaDeTitulos`:** es un envoltorio de `detectarCabecera`. Si la fila elegida es la SEGUNDA mitad, la fila de títulos pasa a ser la de encima. `detectarCabecera` no cambia, porque su `return` es ancla de 1956j y 1956m.

## Rojo primero, controles y mutaciones

`tests/scrum1956r-titulos-partidos.test.mjs`, 3 casos. Contra la base (1956q) cae en dos sitios:
- en la línea 67, «Adreça / electrònica» sale `direccion` en vez de `correo`;
- en la línea 87, con «Nombre y / apellidos», se elegía la fila 2 y la columna 0 salía `apellidos`.

Controles negativos:
- títulos de una sola fila;
- un cliente sin teléfono con «móvil» debajo de «Teléfono» (une una celda de dos: sigue siendo un cliente);
- títulos abreviados encima de los títulos (1956l, `cabecera_repetida`);
- la separadora `|---|` (1956m, `rechazada: sin_nombre`);
- una fila de grupo encima de los títulos.

Mutaciones: catálogo → `tests/scrum1956r-titulos-partidos.test.mjs`
Mutaciones: una vez → `docs/master/evidencias/SCRUM-1956/mutar-motor.mjs`

Con la BASE en verde mueren **6 de 6**: sin la regla; con una celda basta; unidas al revés; se queda la de debajo; la de debajo no se marca; sin la letra. En los vecinos, sobre el árbol final:
- 1956q 4/4, 1956p 5/5 y 1956m barra 3/3;
- antes del merge de `main`: 1956n invariante 2/2, 1956n lenguas 9/9, 1956j 5/5, 1956m títulos 4/4, 1956l 4/4, 1956b 3/3 y 1956i 8/8.

`meta-guard-mutaciones.mjs --solo-censo`: salida 0.

## Antes → después

Con `comparar-motores.mjs`, base 1956q (`52676441…`) y después esta rama (antes de traer `main`: `974a36ad…`):

| población | ficheros | plan distinto | empeoran | puntos0 | puntos1 | sobrantes0 | sobrantes1 | invariante (violan) |
|---|---|---|---|---|---|---|---|---|
| los 1.764 del invariante de 1956n | 1.764 | **0** | 0 | = | = | = | = | 0 → **0** |
| «q» (semilla 1) | 2.000 | 249 | **0** | 70.392 → **72.702** | 88.521 → **88.893** | 29 → **8** | 31 → **1** | 23 → 23 |

**Los 37 ficheros partidos que empeoraban con 1956n** (frente al motor de antes de 1956n, `360d9c20…`): se arreglan **35**, no sale ninguno nuevo y quedan **2**. En esos dos, la otra mitad se une con un título que NO está en el diccionario: «ADDRESS / 2» y «Company / Name», que es ambigua y se dejó fuera de la lista a propósito. Así solo se une una celda de dos, y no hay mayoría estricta. Rebajar a «la mitad basta» haría que «Marta Vidal;móvil» debajo de «Nombre;Teléfono» se tomara por títulos: es el control. Frente al motor de antes de 1956n quedan 5 ficheros peores en toda la población: estos 2, la fila de grupo (③, aparcada) y los 2 de dos columnas de nombre de mi generador (1956q, punto 4).

Las violaciones del invariante (23) son las de 1956q: duplicados cuyo único dato es un NIF, que el detector no mira. **Banco de SCRUM-1949 + H5:** 188 cifras, 0 mejoran, 0 empeoran, y 20 de 20 juegos con su fila de títulos, antes y después de traer `main`.

## Medido

- `npm run build`: salida 0.
- Vecinos del importador (45 ficheros: los de 1956n más 1956o, 1956p, 1956q, 1956r y el banco J), sobre el árbol con `main`: **327/327, 0 saltados**.
- Guards que el `pre-push` no corre (836, 411, 262, 414, 419, 1480f, 195 ×4) y de árbol entero (694, 710b, 737, 1294): **140/140**.
- `npm run guards:entrada` y `npm run pre-push`: en el mensaje de entrega.
- La tanda completa NO la he corrido (A6.2): la corre el CI sobre el merge.

## Aceptación → dónde se ve

| aceptación (literal, encargo) | dónde se ve |
|---|---|
| dos filas de títulos seguidas se leen como UN solo título cuando su unión da un título conocido | «La regla» |
| La lista de títulos NO se toca para esquivarlo | la lista no cambia; «Dirección electrónica» se queda como estaba (A9) |
| Rojo primero, mutaciones, vecinos y A MANO 836/411/262/414/419/1480f/195 | «Rojo primero…», «Medido» |
| los 1.764 del invariante, mismo plan o mejor, invariante 0 | primera fila de la tabla |
| los 37 ficheros partidos de tus 2.000: cuántos se arreglan | 35 de 37; los 2 que quedan, explicados |
| banco: ninguna cifra empeora | 188 iguales |
| ③ queda aparcado: no lo toques | no se ha tocado |

---

# SCRUM-1956s · una cabecera genérica («Columna1») es la de títulos, y el nombre se separa del teléfono o el correo de su misma celda (S1, apéndice)

**Medido contra:** `origin/main` = `7cc9fbe026b48c37258ae5ff049938576f1246f6` · 2026-12-17T16:43Z

A9: sin fallo que generalice — uno de proceso, cuya lección ya está en A19 y A25: la sesión que escribió el motor pasó de 150k de contexto sin avisar y se paró a 268k, por leer enteros las normas, este registro y `motor.ts`. La relevó otra sesión, que escribe este apéndice y empuja.

17-dic-2026 · worktree `D:/yaqu-wt/s1-17dic-importador` · rama `scrum-1956s-cabecera-generica`, nacida de `7cc9fbe02`. Sesión S1. Encargo del orquestador, versión 1.6. Sin esquema, BD, dinero, flags ni red; sin dependencias; ni textos ni estados nuevos; datos 100 % sintéticos.

**El defecto, medido antes de tocar:** «Columna1;Columna2» sobre «Ana Gómez 000550101;C/ Mayor 1» importaba **0 de 3** clientes (los títulos contaban como un cliente y la columna se quedaba en `ignorar`). Con el título «Cliente», el cliente se llamaba «Ana Gómez 000550101» y no tenía teléfono.

## La regla (`motor.ts`)

- **`cabeceraGenerica`:** una fila con un título genérico («Columna1», «Column 2», «Campo3», «Unnamed: 0») y sin ningún dato es la de títulos. Solo corre si `detectarCabecera` no encontró ninguna, y para en la primera fila con datos. Encima de los títulos de verdad, esa fila sale `ignorada: cabecera_repetida`.
- **`separarNombre`:** en la columna del nombre, saca de la celda el teléfono y el correo, con su etiqueta («Tel:») y sus paréntesis. Lo demás se conserva: «Ana (portal 2) 000…» es «Ana (portal 2)». Si hay columna de teléfono, manda la suya, y el de la celda, si es otro, sale como la duda de siempre (`valor_de_mas`).
- **`columnaDeNombreConDatos`:** una columna sin título, o con uno genérico, cuyas celdas traen por mayoría estricta un texto sin cifras Y un teléfono o un correo, es `nombre` (origen `contenido`). Solo si es la única y no hay a su izquierda un texto sin decidir.
- **Diccionario:** cinco formas exactas nuevas de título («Nombre y teléfono», «Cliente teléfono»…).
- **De paso:** dos teléfonos pegados en una celda («000550101 000550102») son dos; antes se perdían los dos.

🔴 **Lo que NO cubre, a propósito.** Los nombres A SECAS sin título, con el teléfono en otra columna, siguen en `ignorar`, y los elige la persona en la vista previa: es la ley de SCRUM-1905 («un nombre, nunca»).

## Rojo primero, controles y mutaciones

`tests/scrum1956s-cabecera-generica.test.mjs`, 7 casos; el commit del test en rojo (`34f0a2ee7`) va antes que el del motor (`7948eb6ce`). Controles negativos: nombres a secas; una nota a la derecha de un texto («llamar al 000…»); una dirección con su teléfono; un título que dice otra cosa («Comercial»); dos columnas candidatas; la mitad justa; y una línea de señas encima de los títulos («Exportado por soporte@…»), que no entra como cliente.

Mutaciones: catálogo → `tests/scrum1956s-cabecera-generica.test.mjs`
Mutaciones: una vez → `docs/master/evidencias/SCRUM-1956/mutar-motor.mjs`

Con la BASE en verde mueren **9 de 9**. Los 13 catálogos vecinos de SCRUM-1956 salen con código 0. `meta-guard-mutaciones.mjs --solo-censo`: salida 0.

## Antes → después

| población (`comparar-motores.mjs`) | ficheros | plan distinto | empeoran |
|---|---|---|---|
| los 1.764 del invariante de 1956n | 1.764 | **0** | 0 |
| «p» | 1.323 | **0** | 0 |
| «q» (semilla 1) | 2.000 | **0** | 0 |

El mismo plan en los 5.087 dice que lo de antes no se ha movido, no que lo nuevo funcione. Lo nuevo lo dice el test: de **0 de 3** a **3 de 3**.

## Medido

- `npm run build`: salida 0.
- Vecinos del importador (42 ficheros): **287/287, 0 saltados**.
- `npm run guards:entrada` y `npm run pre-push`: en el mensaje de entrega.
- Guards de árbol que el `pre-push` no corre (los 12 números de 1956r): cazaron un rojo antes de empujar. `separarNombre` se exportaba solo para su test (SCRUM-411): se le quitó el `export` y el test mide por `planConMapeo`. Después, en verde.
- El primer CI (PR #3731, `b8b5de853`) salió ROJO por SCRUM-1325: la expresión de las etiquetas («móvil», «teléfono») miraba texto de una persona sin pasar por `sinTildes`, y una tilde descompuesta se le escapaba. Se reescribió (`esEtiquetaDeDato`) y las tres expresiones nuevas están en el catálogo como `persona`. Antes contra después de reescribirla: **0 planes distintos en 136.725 celdas generadas**, y el control con la tilde descompuesta sí cambia.
- La tanda completa NO se ha corrido (A6.2): la corre el CI sobre el merge.

## Aceptación → dónde se ve

| aceptación (encargo) | dónde se ve |
|---|---|
| un fichero con «Columna1, Columna2…», o sin títulos, y el nombre con el teléfono en la misma celda, se importa | casos 1 y 2 del test |
| con título de nombre, el teléfono también se separa | caso 4 |
| la ley de SCRUM-1905 no cambia | último caso (CONTROL) |
| visto en yaqu.app con un fichero sintético en la cuenta de pruebas | NO HECHO → tras el merge, S1; va en el mensaje de cierre |

# SCRUM-1956t · el importador lee .ods y .docx, y rechaza .xls, .doc, PDF y foto (S1, apéndice)

**Medido contra:** `origin/main` = `901d345793cbd3bc7d243610b209785d8d37b383` · 2026-12-17T18:07Z

A9: sin fallo que generalice — uno de proceso, que la herramienta ya caza: edité un test con el catálogo de mutaciones corriendo y salió CIEGA en 1 de 7; repetido con el árbol quieto, 7 de 7.

17-dic-2026 · worktree `D:/yaqu-wt/s1-17dic-importador` · rama `scrum-1956t-clientes-formato-no-admitido`, nacida de `901d34579`. Sesión S1. Encargo del orquestador, versión 1.6. Sin esquema, BD, dinero ni flags; ni textos ni estados nuevos; datos 100 % sintéticos.

**Dependencia declarada: `saxen` 11.2.0 (MIT).** Regla 36, sí del fundador, tarjeta `formatos-importador-17dic`, 17-dic 17:58:36Z («LibreOffice y Word: Sí»). Ya estaba instalada: la trae `read-excel-file`. `package.json` y `package-lock.json` crecen una línea cada uno y no se descarga nada nuevo. Es solo ESM, como `archiver` 8, que `exports.routes.ts` ya carga al arrancar: no le pide a producción un Node distinto del que tiene.

**El defecto, medido antes de tocar:** en la ruta de clientes, un .ods y un .docx daban **500**; un .xls, un .doc, un PDF o una foto se leían como texto y salía una vista previa de basura (`medir-formatos.mjs`).

## La regla (`importadorClientes/odsYDocx.ts`)

- **Se mira el contenido, no la extensión.** `.xls`, `.doc` (también el que por dentro es RTF), PDF, JPEG, PNG, GIF, WEBP, TIFF, BMP y HEIC (la foto del iPhone) → `formato_no_admitido`, 400, en `analizar` y en `ejecutar`. También un Excel o un Word con contraseña, un `.xlsb`, y cualquier ZIP que no sea hoja ni Word (`.odt`, `.pptx`, un ZIP de fotos).
- **.ods:** la primera hoja, como en un .xlsx. De un número o una fecha manda el valor guardado, no cómo se ve («3,40E+10» es el teléfono entero). Las filas iguales, que LibreOffice guarda juntas, salen todas y con su número de fila. El comentario de una celda no es parte del dato.
- **.docx:** todas las tablas del documento, una detrás de otra. Una celda combinada ocupa sus columnas. Un Word **sin ninguna tabla** es `formato_no_admitido`: «El archivo está vacío» sería falso.
- **Un solo lector para los tres importadores.** `leerFichero` lo usan clientes, productos y proveedores, así que los tres ganan lo mismo; la comprobación que tenía `importadorCatalogo/peticion.ts` (solo .xls y PDF) desaparece.
- **Topes:** 64 MB de XML ya abierto, 1.024 columnas y 6.000 filas leídas (la ruta ya corta en 5.000).

🔴 **Lo que NO cubre.** Un fichero ROTO (un .xlsx cortado, o uno que se hincha al abrirlo) sigue dando 500 en clientes; en productos y proveedores es `fichero_ilegible`. Un «.xls» que por dentro es una página HTML, que es lo que exportan algunos programas, se sigue leyendo como texto. Y el PDF no se lee: su prueba va fuera del producto.

## Texto y pantalla

Ningún texto nuevo: el servidor contesta un código. El texto de `formato_no_admitido` está firmado en SCRUM-2050 c.23629 (`docs/master/SCRUM-2050.md`). Lo pinta S2, en dos sitios de `public/dashboard/js/importadorVistaPrevia.js`: el caso nuevo de `textoError`, y el `accept` del selector, que hoy es `.csv,.txt,.xlsx` y **no ofrece los .ods ni los .docx al elegir el archivo**.

## Rojo primero, controles y mutaciones

`tests/scrum1956t-formatos-del-importador.test.mjs`, 8 casos, por HTTP contra `dist/app.js`; el commit del rojo (`835f6f317`: 7 caen y el control pasa) va antes que el del arreglo (`d0794560b`). Las cinco muestras de `tests/fixtures/scrum1956t/` las hizo LibreOffice 7.6. Control: un .xlsx y un CSV se leen igual que antes, también un CSV que empieza por «BM», «RIFF», «II» o «GIF8».

Mutaciones: catálogo → `tests/scrum1956t-formatos-del-importador.test.mjs`

Con la BASE en verde mueren **7 de 7**.

## Medido

- `npm run build`: salida 0.
- Vecinos del importador y guards de árbol que el `pre-push` no corre (59 ficheros): **448 tests, 447 pasan, 0 fallan, 1 saltado** (el de dos importaciones a la vez, que pide `LIBRO_PG_URL`). El catálogo de `scrum2050-importar-tarifa`, vecino de lo tocado en `peticion.ts`, sigue cayendo entero: 7 de 7.
- `npm ls saxen`: una sola versión; `npm ci --dry-run`: salida 0.
- `npm run guards:entrada` y `npm run pre-push`: en el mensaje de entrega.
- La tanda completa NO se ha corrido (A6.2): la corre el CI sobre el merge.

## Aceptación → dónde se ve

| aceptación (encargo) | dónde se ve |
|---|---|
| .xls, .doc, PDF y foto → `formato_no_admitido` | casos 2 y 3 del test |
| .ods y .docx se leen con saxen (cambio del fundador, 17:58:36Z) | casos 1, 5 y 6 |
| `package-lock.json` solo crece en esa entrada | el diff del PR: una línea |
| el texto firmado en la pantalla | NO HECHO → S2 (`public/`) |
| visto en yaqu.app con ficheros sintéticos en la cuenta de pruebas | NO HECHO → tras el merge, S1, con `destino-qa-1956t.mjs`; va en el mensaje de cierre |

# SCRUM-1956u · un NIF que no vale se escribe a mano, o se acepta la sugerencia, en la vista previa (ayudante del orquestador, apéndice)

**Medido contra:** `origin/main` = `0695d9ccf21c7857b1563c1866c7150376898d0a` · 2026-12-24T18:32:18Z (hora de GitHub)

A9: comprobación → `docs/master/evidencias/SCRUM-1956/medir-nif-a-mano.mjs`

**Skill UI:** cargada (yaqu-premium-ui) antes de tocar `public/`. 0 tokens nuevos y 0 `style=`: usa `.input`, `.btn-secondary`, `.imp-sugerencia` y `.imp-nota`; el CSS nuevo solo coloca (`.imp-nif*`).

El error que hay detrás de la A9: el aviso «tampoco es válido» salía debajo del campo, y a 390 px quedaba fuera de la
parte visible de la lista. Lo vi en la captura, no en la medida. Ahora va encima, y el banco comprueba que se ve.

Lo pidió el fundador (SCRUM-1936 c.23340): «si no dar la opcion de ponerlo a mano o con la sugertencia». Hasta aquí la
vista previa solo avisaba de que ese NIF se descartaba.

## Cruce de carril declarado

`src/modules/system/app/routes/customersAdmin.routes.ts` es de J2. Se tocan SOLO dos líneas, las dos llamadas a
`planConMapeo` (analizar y ejecutar), para que pasen `nifs`: antes rehacían el mapeo campo a campo y la corrección se
perdía ahí. Concedido por el orquestador (SCRUM-1656 c.24963), que avisó al equipo de Javier. Nada más de ese fichero.

## Qué hace

- **Sugerencia** (`sugerirNif`, `nifEspanol.ts`): solo si la forma es buena, falla el control y hay UNA respuesta. No la
  hay con un CIF que admite cifra o letra, sin letra, ni con las cifras todas iguales (un relleno). Nunca se aplica sola.
- **La corrección** viaja en el mapeo: `nifs: [{ fila, columna, de, nif }]`. El servidor la valida otra vez al analizar y al
  ejecutar. `de` es lo que traía la celda: si hoy no dice eso, no se aplica, y así una corrección vieja no cae en otra
  fila, otra columna ni otro fichero. Un NIF del archivo que ya vale no se puede cambiar por aquí.
- **Una fila corregida no cambia ninguna otra.** El plan se hace sin correcciones y se aplican después. Si el NIF
  escrito es el de otra fila que entra, cede la corregida («Repetida en el archivo»). Entre dos corregidas cede la última
  que se tocó.
- **Topes:** 1.000 correcciones por petición (más, `mapeo_no_valido`) y 20 caracteres por NIF (más, «tampoco es válido»).
  Las que apuntan a filas que no existen, repiten celda o no tienen forma se ignoran.
- **Pantalla:** campo, «Guardar NIF» y, si la hay, «Usar …». Lo que se escribe en otra fila no se pierde al repintar, el
  foco no salta, y vaciar un NIF guardado deja la fila como venía. El nombre accesible acaba en el «Fila N» ya pintado.
  Se pone con `setAttribute`, como en `jobDetailView`: `scrum446` solo sabe leer ids fijos escritos en el HTML, así que
  que estos apunten a algo lo comprueba el caso «el campo y los botones dicen de qué fila son».

## Límites, a sabiendas

- La lista enseña las 200 primeras filas: las siguientes no se corrigen aquí. Aceptado por el orquestador el 24-dic-2026.
- Si la errata está en una cifra, la sugerencia es un NIF válido de otro: por eso el texto pide comprobarlo.
- Lo escrito sin pulsar «Guardar NIF» no se importa, y no hay aviso (sería un texto nuevo).
- Si la fila corregida cede y otra ya se había descartado por repetirla (mismo teléfono), esa otra sigue descartada.
- El importador de proveedores no cambia.

## Rojo primero y mutaciones

Con el código de `main`, 15 de los 16 casos caen. El que pasa es el que afirma que una corrección ajena no hace nada. Con
el cambio, 16 de 16. Mutaciones: mueren 14 de 14.

Mutaciones: catálogo → `tests/scrum1956u-nif-a-mano.test.mjs`

## Medido

- Navegador, 390 y 1280 px, tres pasos por ancho, 0 hallazgos: controles de 44 px o más, contraste mínimo 4,77, nada
  desborda, el foco se queda y el aviso se ve. Control positivo: un botón de 20 px sale.
- Textos: `docs/microcopy/2026-12-24-SCRUM-1956-nif-a-mano.md` (SCRUM-1656 c.24963).

## Aceptación → dónde se ve

| aceptación | dónde se ve |
|---|---|
| ponerlo a mano | `tests/scrum1956u-nif-a-mano.test.mjs`, «se acepta la sugerencia, o se escribe a mano, y se dice» |
| o con la sugerencia | el mismo caso, y «la sugerencia sale solo si el número manda una única respuesta» |
| el servidor vuelve a validar y no se fía de la pantalla | «analizar lo enseña, ejecutar lo guarda en el negocio de la sesión» |
| visto en yaqu.app | NO HECHO → tras el merge, el orquestador, en la cuenta de pruebas |

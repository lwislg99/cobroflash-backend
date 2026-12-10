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

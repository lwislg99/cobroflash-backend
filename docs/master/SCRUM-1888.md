# SCRUM-1888 · La sonda de `scrum754` ya no le pasa a su hijo las variables que abren tests gateados (J6) · 14-dic

**Medido contra:** `origin/main` = `71b2f01a7ac2ad4bcdda738f12586dd0f965a4cc` · 2026-12-14T18:38:40Z

Origen: la tanda gateada REAL del 30-nov-2026 (SCRUM-1876, c.23064, fila 2), 1 rojo de sus 13. En el CI no se veía, porque allí no hay `QA_DB_TEST`.

Carril, consultado ANTES de escribir (`node scripts/carriles.mjs de`): el test es de «el puesto que trabaja ese ticket» (`docs/equipo/dos-equipos.md:185`), y el orquestador J lo encarga a J6 en el c.23559; este registro, «quien trabaja el ticket».

## PASO 0

- `git log origin/main --grep=SCRUM-1888`: 0 commits. Control positivo, el mismo comando sobre SCRUM-754: sí devuelve.
- `git ls-remote origin 'refs/heads/scrum-1888*'`: 0 ramas. PR con 1888 en el título: 0.
- El defecto existe en ese `main`: `sonda()` copiaba `process.env` y quitaba `NODE_TEST_CONTEXT`, `FORCE_COLOR` y `NODE_OPTIONS`, pero no `QA_DB_TEST`.

## El rojo y el verde

`node --test --test-reporter=spec tests/scrum754-el-juez-que-oscila.test.mjs`, leído del reporter:

| estado | `QA_DB_TEST` | tests | pasan | fallan | saltan | qué cae |
|---|---|---|---|---|---|---|
| antes | sin definir | 22 | 22 | 0 | 0 | — |
| antes | `1` | 22 | 21 | 1 | 0 | 754c, «EL CONTROL QUE DECIDE»: «el saltado no se ha registrado como tal: []» |
| después | sin definir | 23 | 23 | 0 | 0 | — |
| después | `1` | 23 | 23 | 0 | 0 | — |

Con la variable puesta, ningún otro caso del fichero cambia: ninguno se gatea por ella. Lo que cambiaba era solo el fixture, dentro del hijo.

## Qué entra (solo `tests/scrum754-el-juez-que-oscila.test.mjs`)

- `PUERTAS_DE_GATEADOS`, una constante con las variables que abren tests gateados; `sonda()` las quita del entorno de su hijo. El resto se hereda igual que antes: en Windows el hijo necesita `PATH`, `SystemRoot` y `TEMP`.
- **Son seis y no cuatro.** El encargo pedía las cuatro que nombra `CLAUDE.md` (`QA_DB_TEST`, `A55_DB_TEST`, `BOT_SUITE_TEST`, `LIBRO_PG_URL`). Contando por AST qué variables deciden un `skip` en los 1.995 `tests/*.test.mjs` (159 llevan `skip`) salen dos más, con un test cada una: `SERIE_PG_URL` (`scrum728-serie-ocupada-postgres`) y `TRAMOS_PG_URL` (`scrum814-carrera-de-tramos-postgres`). El conteo solo ve `process.env.NOMBRE`, en la expresión del `skip` o en una constante que esa expresión usa.
- **Las tres del arnés siguen escritas una a una**, y no en la constante. `scripts/_censo-entorno-prestado.mjs` solo reconoce el nombre literal: metidas en una constante, esta llamada se le cae del censo. Comprobado: hoy la clasifica `A_MANO`, sin acusar; con las tres en una constante devuelve `[]`.
- Un caso nuevo que abre las seis puertas él mismo y exige que el hijo salte los seis tests. Sin él, la mutación de abajo saldría MUDA en el CI, donde ninguna puerta está puesta. Su lista va escrita aparte y no leída de la constante: derivada de ella, vaciarla lo dejaría verde.

## La mutación

Vacía `PUERTAS_DE_GATEADOS`, es decir, la sonda vuelve a heredar las puertas. A mano, sobre copia y restaurando después:

| `QA_DB_TEST` | tests | pasan | fallan | qué cae |
|---|---|---|---|---|
| sin definir | 23 | 22 | 1 | el caso nuevo |
| `1` | 23 | 21 | 2 | el caso nuevo y el 754c original |

Y con el juez de la casa (`correr` y `aplicarUna`, solo esta declaración): `ok: true`, 0 colaterales, árbol limpio después. El meta-guard entero no se ha lanzado.

Mutaciones: catálogo → `tests/scrum754-el-juez-que-oscila.test.mjs`

## Lo que queda fuera

- **La tanda gateada real no se ha vuelto a correr.** La próxima la lanza Javier desde su terminal, y ese recibo será la prueba de efecto. Aquí se ha medido el fichero con `QA_DB_TEST=1`, no la tanda.
- Una puerta que nazca mañana no entra sola en la lista: nadie compara `PUERTAS_DE_GATEADOS` con los `skip` del árbol. Solo afectaría a un fixture de este fichero que se gateara por ella, y hoy el único real usa `QA_DB_TEST`.

A9: comprobación → `tests/scrum754-el-juez-que-oscila.test.mjs`

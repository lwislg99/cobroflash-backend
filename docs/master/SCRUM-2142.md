# SCRUM-2142 · el pre-push mira las anclas de mutación a fuente (S5, 23-dic-2026)

**Medido contra:** `origin/main` = `76dfabbb6be312cff24add00de22ffe71ea2496e` · 2026-12-23T10:06:17Z (cabecera `Date:` de GitHub).

A9: comprobación → `tests/scrum2142-anclas-a-fuente.test.mjs`
Versión: mantenimiento
Mutaciones: catálogo → `tests/scrum2142-anclas-a-fuente.test.mjs`

**El fallo.** `scrum836` tumbó 2 de los 7 jobs rojos del 23-dic y no puede ir en el pre-push: 124 de sus anclas apuntan a `dist/` y
sin compilar cae (SCRUM-2137). El orquestador decidió mirar antes del push sólo las que apuntan a fuente.

**Qué hay.** Un paso 4 en `npm run pre-push` (`veredictoDeAnclas`). Mira 2.460 de las 2.584 anclas y dice en su salida cuántas deja
para el CI. El juicio es el mismo: `anclasCaducadas` ha pasado de `scrum836` a `scripts/meta-guard-mutaciones.mjs`, sin cambiar su
código, y la usan los dos. `scrum836` exige lo mismo que antes, sobre todas las anclas.

**Por qué un paso y no un test de `LOS_QUE_TUMBAN`.** Todo `tests/*.test.mjs` corre también en el CI, y allí repetiría lo que ya hace
`scrum836`. El test nuevo sólo prueba el juicio, con árboles fabricados.

| medida, sin `dist` | antes | ahora |
|---|---|---|
| ancla ④ caducada de #3820 plantada (`evidencias/SCRUM-2142/plantar.mjs`) | salida 0 · 34,4 s | salida 1, nombra scrum1780 → `parteDetailView.js` · 38,1 s |
| el paso 4 solo | no existía | 2,8 s |

**Cero anclas a fuente** no da verde: sale CIEGO (código 2), y el pre-push entero con él. Control positivo en el mismo test: con una, y
viva, da 0.

**Lo que sigue sin verse antes del push:** las anclas a `dist/`, como la de #3810. Se miran compilando y con
`node --test --test-name-pattern="tiene el ancla caducada" tests/scrum836-ancla-de-mutacion-viva.test.mjs`. Tampoco se miran aquí las otras
dos comprobaciones de `scrum836` (ancla ambigua y test que no existe): siguen en el CI.

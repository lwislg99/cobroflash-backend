# SCRUM-2024 · S6 y S7 también pueden retirar una entrada del censo del gemelo crudo (S3, 23-dic-2026)

**Medido contra:** `origin/main` = `d752694bd228e7e35a126a4b99bd0e72013cea13` · 2026-12-23T03:57:47Z
A9: comprobación → `tests/scrum2024-quien-retira-sale-de-carriles.test.mjs`
Mutaciones: catálogo → `tests/scrum2024-quien-retira-sale-de-carriles.test.mjs`

**El fallo.** `scripts/_censo-gemelo-crudo.mjs` tenía escrita a mano la lista de puestos que pueden figurar en `retira`
(`S[0-5]` y `J[1-6]`). S6 y S7 nacieron el 11-dic-2026 (SCRUM-2019) y se quedaron fuera: una deuda a su nombre habría
tumbado el guard de SCRUM-1452. Hoy ninguna entrada lleva su nombre, así que no llegó a pasar.

**Arreglo.** La lista se importa de `PUESTOS` de `scripts/_carriles.mjs`. Un puesto nuevo entra sin tocar el censo.

| aceptación | dónde se ve |
|---|---|
| `retira` acepta S6 y S7 | test ①: con el código de antes caía nombrando a los dos |
| la lista no se repite: sale de `_carriles.mjs` | el `import` de `scripts/_censo-gemelo-crudo.mjs`, y la primera mutación declarada |

**De paso, visto y no tocado.** `tests/scrum1294-a9-leccion-en-a10.test.mjs` (`RE_AVISO`) y
`tests/scrum1298-mesa-por-puesto.test.mjs` también escriben `S[0-5]` a mano. En el primero, una línea «A9: aviso → cicatriz
S7 …» no valdría. Es lo que exige un guard, así que ampliarlo no se decide aquí.

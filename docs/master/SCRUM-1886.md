# SCRUM-1886 · Cuatro gateados del operario corrían con `QA_DB_TEST=1` sin la barrera anti-producción (S1)

**Medido contra:** `origin/main` = `eb1b042ee326036104512c4abc4cabba61db8272` · 2026-12-02T16:29:09Z

Versión: mantenimiento (SCRUM-1859)

A9: comprobación → `tests/scrum1886-gateados-con-barrera.test.mjs`

Puesto S1, del equipo J (30-nov-2026). Rama `scrum-1886-barrera-en-gateados`.

## Qué pasaba

`tests/scrum1662-que-hay-que-hacer`, `scrum1706-operario-abre-su-trabajo`, `scrum1707-operario-sin-dinero` y `scrum1744-pdf-del-albaran-sin-precios-operario` se encienden con `QA_DB_TEST=1` (o con `LIBRO_PG_URL`), pero no importaban `tests/_staging-db.mjs`. Con `QA_DB_TEST=1` nadie les fijaba la base de pruebas («DATABASE_URL not found», 5 rojos de la tanda real) y, sobre todo, no tenían barrera: corrían contra la `DATABASE_URL` que hubiera en el entorno.

Rojo de comportamiento, medido antes de curar: `QA_DB_TEST=1` con una `DATABASE_URL` con forma de producción (`…@yaqu-produccion.invalid:5432/railway`, un host que no resuelve nunca) → `scrum1706` fue directo a `prisma.merchant.create()` contra ese host («Can't reach database server at `yaqu-produccion.invalid:5432`»). No se negó: intentó escribir.

## Qué se hizo

- Los cuatro importan `./_staging-db.mjs` como PRIMER import, como los otros 73 gateados.
- Guard nuevo, `tests/scrum1886-gateados-con-barrera.test.mjs`: todo test cuyo CÓDIGO lee `process.env.QA_DB_TEST`, `A55_DB_TEST` o `BOT_SUITE_TEST` importa la barrera antes de cualquier import que no sea `node:`. Por AST, no por texto: `scrum1599f` y `scrum754` escriben `process.env.QA_DB_TEST` dentro de cadenas de fixture y no son gateados (el barrido por texto los daba como falsos positivos). Sin lista de excepciones. Población y suelo: 1.858 tests, 78 gateados, canario `scrum1014`; autoprueba sintética de las cuatro formas.

Barrido previo (A23 ①), por AST: 78 tests leen un gate; 73 llevan la barrera en primera posición, 1 (`scrum692`) detrás de `node:test` y `node:assert/strict` (inocuo: la regla lo admite), y los 4 del ticket sin ella. Ninguno más.

## Medido

- **Guard en rojo** (commit `579e921a7`, el guard sin la cura): cae y nombra exactamente los 4 ficheros.
- **Tras la cura**, los 4 × las dos formas peligrosas, con `QA_DB_TEST=1`:
  - `DATABASE_URL_TESTS` = la URL con forma de producción → exit 1, «DATABASE_URL_TESTS no es una URL de pruebas segura (host … no está en la allowlist)», sin intentar conectar.
  - sin `DATABASE_URL_TESTS` y la de producción en `DATABASE_URL` → exit 1, «QA_DB_TEST=1 exige DATABASE_URL_TESTS … Abortado: no se corre contra prod.», sin intentar conectar.
- **Barrera 2 viva:** un Postgres desechable en loopback, sin marca, también se rechaza (la allowlist de staging solo admite el host de staging).
- **Controles de que no se rompió nada:** sin gate, los 4 saltan con su motivo (el camino de `npm test`); con `LIBRO_PG_URL` contra un Postgres desechable (127.0.0.1, `yaqu_1886_test`, esquema por `migrate diff --from-empty`), los 4 pasan enteros: 3 + 1 + 3 + 2 casos.

**No medido:** el control positivo con la URL de staging legítima. En esta máquina ningún árbol tiene `DATABASE_URL_TESTS`, y la allowlist no deja fabricar uno en local (por diseño). Lo da `npm run test:staging:gated` con el turno, en el árbol que tenga la clave.

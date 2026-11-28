# SCRUM-1877 · el latido no fecha «la última tanda gateada» con un recibo autotest

**Medido contra:** `origin/main` = `e602f08946427f3300970666070182e799f484e3` · 2026-11-28T19:50:23Z
Versión: mantenimiento (SCRUM-1859)
A9: aviso → «Al restaurar un fichero tras una mutación a mano, se restaura desde una COPIA del fichero mutado, nunca con `git checkout --`: si la cura no está commiteada, `checkout` la devuelve a `main` y se la lleva.» — no se pudo comprobar con un guard: es un paso a mano de una mutación de un solo uso; el meta-guard de la casa (`scripts/meta-guard-mutaciones.mjs`) restaura por su cuenta. Me pasó aquí: restauré con `git checkout -- scripts/equipo/latido.mjs`, la comprobación de hash dio `False`, y la cura sin commitear había vuelto a `main`. La reapliqué, la commiteé ANTES de volver a medir, y la medida de mutación de abajo es la de la cura.

Mutaciones: catálogo → `tests/scrum1877-latido-sin-autotest.test.mjs`

Puesto S5, rama `scrum-1877-latido-sin-autotest`. Ticket abierto por el equipo J para S5; encargo del `orquestador` (28-nov).

**El defecto (título literal del ticket).** «LATIDO · "última tanda gateada con recibo" cuenta recibos autotest: true (preflight omitido, 7 tests): dice "hace 32 días" (26-oct) y la última REAL es del 2-sep, ≥87 días — latido.mjs:1197 no mira autotest».

**La causa.** `fusionarRecibos` (`scripts/equipo/latido.mjs`) tomaba el `terminadaEn` de CUALQUIER recibo legible como candidata a «última tanda». Un recibo de MODO AUTOTEST del runner es diagnóstico, no una tanda: el validador del recibo ya lo rechaza por eso (`scripts/_evidencia-tanda.mjs`, motivo `autotest`: «diagnóstico, no cobertura»). El latido no aplicaba el mismo criterio.

**La cura.** Un recibo con `autotest: true` se lee y se CUENTA (`autotest` en lo que devuelve `fusionarRecibos`), pero no fecha la última tanda. La población de la sección lo dice cuando hay alguno: «…, N autotest (no cuenta como tanda: es diagnóstico)»; con cero, la línea sale como siempre (los textos que fija `scrum1621` no cambian). Su desglose por fichero sí se sigue juntando: el autotest copia el historial sin tocarlo (SCRUM-1599g), así que no trae veredictos propios. Si un día los trajera, eso sería otro defecto y se vería en el desglose, no en la fecha.

**Rojo primero** (`tests/scrum1877-latido-sin-autotest.test.mjs`, con el `latido.mjs` de `origin/main`): **0 de 3**. Los dos casos del defecto caen por la fecha (`actual: '2026-10-26T09:00:00Z'`, esperado `'2026-09-02T14:54:00Z'`; y con solo el autotest, `actual: '2026-10-26…'`, esperado `null`). El tercero, el control, cae solo por el contador nuevo (`autotest` no existía); su parte de la fecha ya pasaba, que es lo que tiene que pasar en un control. Con la cura: **3/3**, y `scrum1621` (14) sigue verde: **17/17**.

**El recibo sembrado** reproduce la forma que describe el ticket: la tanda REAL del 2-sep (`autotest: false`, 4.461 tests) y un autotest del 26-oct (`autotest: true`, 7 tests) con el historial copiado. A las 15:00Z del 28-nov, la línea dice «última tanda gateada con recibo: 2026-09-02T14:54Z, hace 87 días» y no «hace 32 días». En los dos órdenes de lectura.

**Mutación** (a mano, sobre la cura): `if (r.autotest === true) autotest++;` → `if (false) autotest++;` (la declarada en el catálogo del test) → 2 de 3 en rojo, los dos del defecto; el control sigue verde, como debe. Árbol devuelto a la cura commiteada.

**En esta máquina, hoy** (543 árboles, `git worktree list`): hay UN recibo, el de `wt-209-conflicto` (30-jul, `autotest: false`, sin desglose). La sección dice lo mismo antes y después de la cura («hace 121 días»): el autotest del 26-oct que midió el equipo J no está en ningún árbol de esta máquina. La reproducción es el recibo sembrado del test, no un recibo vivo de aquí.

| aceptación (literal del encargo) | dónde se ve |
|---|---|
| que esa cuenta excluya recibos autotest | `scripts/equipo/latido.mjs`, `fusionarRecibos`; `tests/scrum1877-latido-sin-autotest.test.mjs`, primer caso |
| rojo-primero con un recibo autotest sembrado que HOY engaña y tras la cura no | este registro, «Rojo primero»; el mismo test contra el `latido.mjs` de `origin/main` |
| registro con «Versión: mantenimiento (SCRUM-1859)» | la cabecera de este fichero |

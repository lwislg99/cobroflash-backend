# SCRUM-1889 · el caso contra Postgres de `scrum574-mismo-cliente-tras-migracion` exigía CERO clientes declarados en TODA la base: acotado a los merchants que el test crea (parte 1, J2) · 15-dic

**Medido contra:** `origin/main` = `67d103faa8391f7a0663817941a2fde6d32711cb` · 2026-12-15T04:44:24Z (cabecera `Date:` de GitHub)

Versión: 1.8
Carril: el test es «el test de un ticket» (SCRUM-574, sin etiqueta de área) y lo trabaja quien trabaja 1889, J2 (`node scripts/carriles.mjs de tests/scrum574-mismo-cliente-tras-migracion.test.mjs` → `docs/equipo/dos-equipos.md:185`). Sesión jv-j2gt (relevo de jv-j2gs, que no dejó commits).

## PASO 0

0 commits en `origin/main` con SCRUM-1889, 0 ramas `scrum-1889*` en el remoto (control positivo: 123 ramas `scrum-` en el mismo `ls-remote`), sin registro. El PR #1889 que sale al buscar es otro (`scrum-1216b-…`, por número).

## El rojo, primero (test SIN tocar)

`QA_DB_TEST=1 node --test tests/scrum574-mismo-cliente-tras-migracion.test.mjs` contra `yaqu_dev_javier` (turno LIBRE, `npm run turno:estado`): 8 casos, 7 ✔, 1 ✖, salida 1. Literal:

    ✖ SCRUM-574 · CONTRA POSTGRES: tras la migración, cada cliente sigue siendo el mismo
      AssertionError [ERR_ASSERTION]: 🔴 el cliente id=637 quedó declarado como "EMPRESA" sin que nadie lo dijera

No hizo falta sembrar un ajeno en la base compartida para verlo: el resto del merchant 742 seguía allí. El ajeno SEMBRADO está ahora dentro del propio test (abajo), y la mutación que devuelve el criterio viejo («mirar a todos») tumba el caso sin base, que siembra un declarado en el merchant 742 de mentira.

## Qué comprueba ahora el caso, y qué dejó de comprobar

- **Ahora:** crea dos merchants efímeros con `withMerchant`. En uno AJENO da de alta un cliente declarado `EMPRESA` (el papel del 742); en el PROPIO, dos altas sin tocar el switch. Lee solo los clientes de esos dos merchants y exige, sobre los del propio: que sean exactamente los que creó (suelo), que ninguno esté declarado, y lo que el caso viejo exigía a cada cliente (id, nombre en bytes, `tipoDestinatario` en su lista). Comprueba que el ajeno declarado ESTÁ (si no, el verde no diría nada) y, como control positivo, declara `PERSONA` a un tercero en el propio y exige que el mismo criterio caiga nombrándolo (`el cliente id=… (merchant …) quedó declarado como "PERSONA"`). Imprime la población.
- **Dejó de comprobar:** que NINGÚN cliente de toda la base esté declarado. Eso no es una propiedad de la migración desde que el alta deja declarar (el control positivo de este mismo fichero lo hace en cada pasada, y su resto es el 742), así que ya no se pide. Los clientes que existían el 24-ago ya no se miran uno a uno: el caso prueba que una fila nueva sin declarar nace NULL en esta base, no que la migración de entonces no tocara las de entonces.
- **Sigue mirando toda la base, solo:** el suelo del PASO 0 (`prisma.customer.count()` ≥ 11 en `yaqu_dev_javier`, ≥ 4 en `railway`). Un resto ajeno no lo rompe; un borrado sí.
- El caso de la línea 304 (alta por cada lado) no se ha tocado. `SOLO_EN_STAGING` se queda: el motivo viejo («lee los clientes de TODA la base») ya no es cierto y se ha reescrito, pero el caso acotado NO se ha corrido en un banco desechable (no hay Postgres local en esta máquina), así que no lo suelto a ciegas. Siguen 2 casos gateados: sin alta en `scrum419`. Quedan dos comentarios ajenos que repiten el motivo viejo: `tests/scrum419-ci-declara-lo-que-no-corre.test.mjs:493` y `tests/scrum1599f-los-que-solo-ve-staging.test.mjs:51` (de otro carril: se reporta, no se toca).

## Base y camino usados

Camino (b): la base de desarrollo, `QA_DB_TEST=1` y el fichero suelto. `DATABASE_URL_TESTS` de este árbol apunta a `acela.proxy.rlwy.net/yaqu_dev_javier` (host y base leídos sin la cadena; `comprobar-claves-bd.mjs` no lo da por bueno porque el worktree no está declarado en `DESTINOS_ESPERADOS`). El (a), un banco desechable por `LIBRO_PG_URL`, no estaba: nada escucha en el 5432 y el caso además salta en el banco. Turno LIBRE antes de cada pasada; el gateado suelto no lo toma (`docs/QA/SUITE_REGRESION.md`, «Un gateado suelto»).

## Tests, con población

- Con gate (`yaqu_dev_javier`): 9 casos, 9 ✔, 0 ✖, 0 saltados. `SCRUM-1889 · población en "yaqu_dev_javier": 2 clientes mirados, de 1 merchant(s); 0 declarados · fuera de ella: 1 del ajeno sembrado (merchant 1751)`. El 742 seguía en la base y ya no tumba el caso.
- Sin gate: 9 casos, 7 ✔, 0 ✖, 2 saltados con su motivo (`sin QA_DB_TEST=1 ni LIBRO_PG_URL · …`).
- Mutaciones: catálogo → `tests/scrum574-mismo-cliente-tras-migracion.test.mjs` (2 en `MUTACIONES_QUE_ME_TUMBAN`, juzgadas con el `aplicarUna` de la casa vía `docs/master/evidencias/SCRUM-1123f/arnes-mutaciones.mjs`: limpia 7 pasan · 0 caen; 2 de 2 VIVAS; sha256 del fichero igual antes y después). `MUTACIONES_CON_BASE` (SCRUM-1599t) intacta.

## Parte 2 (el resto del 742): NO medida en esta tanda

No cabía en el tope de contexto de la sesión; se lo dije al orquestador, que la abre aparte. Lo único sabido sin consultar la base: el nombre «SCRUM-574 alta por lado» lo escribe una sola línea del repo, el `withMerchant` del control positivo de este mismo fichero (`git grep` en `tests/` y `scripts/`: 1 resultado). Es decir, el 742 es un resto de una pasada de este test cuya limpieza no llegó a correr. Nadie ha borrado nada.

## Lo que hice mal

Declaré las dos mutaciones con un ancla que aparecía también en la propia declaración (el fichero se muta a sí mismo): el arnés las dio CIEGAS («el ancla `de` aparece 2 veces»). Se arregló como lo hace la casa (scrum1054): el ancla cruza un salto de línea escrito `\n` en la declaración. Lo cazó la comprobación de ambigüedad de `aplicarUna`; no generaliza más allá de lo que ella ya impide.

A9: comprobación → `tests/scrum574-mismo-cliente-tras-migracion.test.mjs`

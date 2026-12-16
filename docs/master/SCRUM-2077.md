# SCRUM-2077 · `railway run` no es el contenedor (S1) · rama `scrum-2077-railway-run-no-es-contenedor`

**Medido contra:** `origin/main` = `a37d1acc21ec09c5a9a190a3c0eb37d72b78fad8` · 2026-12-16T17:23:33Z (cabecera `Date:` de GitHub).

> S1 (relevo), 16-dic-2026. Encargo del orquestador del mismo día. Sale de SCRUM-2016, punto 1.

A9: sin fallo que generalice — el hueco estaba medido (listas A y B) y el arreglo es una condición de entrada con su rojo y su control.

## El hueco (medido, no deducido)

`dentroDeRailway(env)` en `scripts/_recalcular-cobrado.mjs` daba «dentro de Railway» con
`RAILWAY_PROJECT_ID || RAILWAY_ENVIRONMENT_ID`. `railway run` inyecta las dos en el PC, y con ellas la
`DATABASE_URL` del servicio ya bajada (AA1.9).

- **Lista A** (contenedor de producción, `railway ssh`, solo nombres, Jira c.23711): 27 nombres.
- **Lista B** (`railway run` en un proyecto VACÍO, solo nombres, Jira c.23718): 7 nombres —
  `RAILWAY_PROJECT_NAME`, `RAILWAY_ENVIRONMENT_NAME`, `RAILWAY_ENVIRONMENT`, `RAILWAY_ENVIRONMENT_ID`,
  `RAILWAY_SERVICE_ID`, `RAILWAY_PROJECT_ID`, `RAILWAY_SERVICE_NAME`.
- Solo en A: `RAILWAY_REPLICA_ID`, `RAILWAY_DEPLOYMENT_ID`, `RAILWAY_SNAPSHOT_ID` (entre otras).

**Rojo, antes del arreglo** (sobre el commit de arriba, valores inventados): el guion
`recalcular-cobrado-2016.mjs` con exactamente las 7 de B y una base inalcanzable salía **1**,
habiendo intentado conectar (`FALLO`/`P1001`), y sin el «fuera de Railway». El test nuevo caía en
`dentroDeRailway(B) === true`.

## Arreglo

`dentroDeRailway` exige `RAILWAY_REPLICA_ID` **además** de lo que ya exigía (proyecto o entorno).
Decisión del orquestador: la réplica describe el proceso en marcha y no tiene sentido fuera de él.
`RAILWAY_DEPLOYMENT_ID` NO se exige: no hay medida que lo pida (también falta en B y está en A; exigirla
no separa nada que la réplica no separe ya).

- Con las 7 de B: sale **2**, dice «fuera de Railway» y no conecta.
- Control positivo con las 27 de A: pasa a conectar (sale 1 porque la base de la prueba no existe).
- La réplica sola no basta: `{ RAILWAY_REPLICA_ID }` sin proyecto ni entorno → fuera.
- Los tres casos «dentro» que ya tenía el test (`RAILWAY_PROJECT_ID: 'prueba'`) pasan a usar el entorno
  de la lista A con valores inventados: con el arreglo, una sola variable ya no es «dentro», y eso es
  justo lo que se arregla. No se ha quitado ni aflojado ninguna aserción.

Ningún texto nuevo: el guion dice el mismo «fuera de Railway» de antes.

## Tests

`tests/scrum2016-recalcular-cobrado.test.mjs`: caso nuevo «SCRUM-2077 · `railway run` no es el
contenedor: con sus 7 variables sale 2 y no conecta». Fichero: 6 tests · 6 pass · 0 fail · 0 skipped.

Mutaciones: catálogo → tests/scrum2016-recalcular-cobrado.test.mjs

Catálogo corrido entero con BASE sin mutar en verde: **7 mutaciones · 7 muertas**. La nueva (quitar la
línea de la réplica) tumba el caso de SCRUM-2077; la del `return true` se ajustó a las dos líneas nuevas
y sigue tumbando el ①.

## `scripts/aplicar-sql-despliegue.mjs:87` — NO va en este cambio: pendiente en SCRUM-2082

Decisión del orquestador (16-dic, respuesta a S1): se empuja solo la mitad del recálculo; esta mitad
queda **pendiente de medir los nombres `RAILWAY_*` dentro del Pre-deploy**, en **SCRUM-2082** (lo abrió
el orquestador), con el comando de abajo.

Tiene el mismo hueco. **No se toca hasta medir que el Pre-deploy Command lleva `RAILWAY_REPLICA_ID`**:
la lista A se tomó en el contenedor EN MARCHA, no en el Pre-deploy, que Railway corre aparte antes de
arrancar la versión nueva.

Por qué no se arriesga (leído en el código, no intentado): con `SQL_AL_DESPLEGAR=on` (encendido según
el fundador, 11-dic, `docs/master/SCRUM-2008.md`), si el Pre-deploy no tuviera la réplica el guion
saldría **2** en el paso 2, y con código ≠ 0 **Railway no despliega**. No sería solo que las SQL dejaran
de aplicarse: se pararían todos los despliegues de producción.

Además, `docs/equipo/dos-equipos.md` §3.3 pone `aplicar-sql-despliegue.mjs` en el carril **S5** (SCRUM-2005, fase 2).

Qué hace falta medir (solo NOMBRES, nunca valores): la lista `RAILWAY_*` dentro de un Pre-deploy
Command, sin tocar producción — p. ej. en el servicio de staging o en el proyecto vacío de la medida B,
con este Pre-deploy, y leyendo su log de despliegue:

    node -e "console.log(Object.keys(process.env).filter(k=>k.startsWith('RAILWAY_')).sort().join(' '))"

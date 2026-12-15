# SCRUM-2008 · El técnico asignado puede pasar el trabajo a otro técnico (PILOTO-1)

**Medido contra:** `origin/main` = `07a51f87f2e12de3b769bc6a363cacbda52270fd` · 2026-12-15T16:19:00Z
A9: sin fallo que generalice — la premisa de producción la traía mal la A5 («interruptor APAGADO»), y la corrigió el orquestador con la respuesta del fundador del 11-dic. No es un error de esta tanda, y la A5 es de la S0.

**Fecha:** 15-dic-2026 · **Carril:** S4 · **Gate:** el fundador, tarjeta `go-sql-2008`: «si» a las 16:33:39Z del 15-dic (eventos.log del panel, línea 491; lo relevó el orquestador).

## Tramo ② · el ALTER en producción, por `docs/sql/despliegue/` (SCRUM-2005, fase 2)

Este PR solo lleva `docs/sql/despliegue/0002-tecnicos-pueden-pasar-trabajos.sql`, con una sentencia:

    ALTER TABLE "merchants" ADD COLUMN "tecnicos_pueden_pasar_trabajos" BOOLEAN NOT NULL DEFAULT true;

- **Decisión ①:** D4-B del fundador, SCRUM-2008 c.23359: interruptor del jefe, ENCENDIDO de fábrica.
- **DDL:** sale de `prisma migrate diff` (`preview-migracion.mjs`, en `docs/sql/scrum-2008-tecnicos-pueden-pasar-trabajos.sql`). En staging, el aplicador lo cotejó contra el diff «base → schema.prisma de la rama»: «las 1 pendientes están en el diff, tal cual».
- **Staging:** APLICADO el 15-dic hacia las 16:17Z con `aplicar-sql-aditivo.mjs --base staging --go`. Paso 7: `current_database()=railway`; catálogo=true y uso=true; boolean, NOT NULL, default true; el preview de después da 0.
- **Dev:** `yaqu_dev_javier` es del carril de Javier. Se lo pide el orquestador.
- **Producción:** este fichero. Lo aplica el Pre-deploy de Railway con `SQL_AL_DESPLEGAR=on`. Según el fundador (11-dic 07:32Z, tarjeta `sql-variable`: «Sí, está puesta») está encendido. Desde aquí NO se ha medido.
- **Por qué va en un PR propio:** la A5 dice que ③ nunca va sin ②, y si fichero y código pueden ir juntos está SIN DECIDIR. Además, Prisma selecciona la columna en toda consulta de merchant sin `select`: si el ③ llegara antes que la columna, se rompería toda la app. Por eso el ③ no se empuja hasta CONFIRMAR la columna en producción.
- **Tests:** `tests/scrum2005b-sql-al-desplegar.test.mjs`, 16/16 con el fichero dentro. CONTROL POSITIVO: con el fichero cambiado por un `DROP COLUMN`, 14 pasan y 2 fallan, y el fallo nombra `0002-tecnicos-pueden-pasar-trabajos.sql: FILTRO ESTRICTO`. Así consta que el test lee este directorio.
- **Cómo se confirma en producción sin la llave:** en el log del Pre-deploy salen las líneas `+ 0002-tecnicos-pueden-pasar-trabajos.sql: aplicado` y `✅ 0002-tecnicos-pueden-pasar-trabajos.sql · … · catálogo=true · uso=true`. Si el fundador la pegó antes a mano, sale `= …: ya_estaba`.

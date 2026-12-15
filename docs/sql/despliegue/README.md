# `docs/sql/despliegue/` — el SQL que se aplica al desplegar (SCRUM-2005, fase 2)

Lo aplica `scripts/aplicar-sql-despliegue.mjs` como **Pre-deploy Command** de Railway, antes de que
arranque la versión nueva, y **solo si** el servicio tiene `SQL_AL_DESPLEGAR=on`. Si está apagado
(es lo que pasa por defecto), no hace nada.

- Cada fichero se llama `NNNN-nombre.sql` y se aplican en orden. `0001-sql-aplicado.sql` es el
  registro de lo aplicado y va siempre el primero.
- Solo entran las formas del filtro estricto de la fase 1 (`scripts/_filtro-sql-aditivo.mjs`):
  `ALTER TABLE … ADD COLUMN`, `CREATE [UNIQUE] INDEX` y `CREATE TABLE … ( … )`, con su gramática
  cerrada. Lo demás tumba el despliegue **antes de conectar**. También lo comprueba el CI
  (`tests/scrum2005b-sql-al-desplegar.test.mjs`).
- **Un fichero ya aplicado no se edita.** Si cambia su huella, el despliegue PARA. Lo nuevo va en un
  fichero nuevo.
- El DDL sale de `prisma migrate diff` (A5). Si un fichero tiene parte de sus objetos en la base y
  parte no, el despliegue PARA. Si los tiene todos, se registra como `ya_estaba` y no se lanza.

# SCRUM-1861 · El comentario de `avisoPuerta.service.ts` dice la verdad, y el simulacro de §R28 medido

**Medido contra:** `origin/main` = `e602f08946427f3300970666070182e799f484e3` · 2026-11-28T20:08:17Z

Versión: mantenimiento (SCRUM-1859)

A9: comprobación → `docs/master/evidencias/scrum1861/simulacro-r28.ps1`

Lo que me salió mal: en la primera pasada a mano, el paso de las altas (§5.5) salió `exit 1` porque mi guion daba de alta un merchant
sin `country` (obligatorio), y como el control de mutación iba en el mismo comando, la comparación del control mezcló dos efectos. Lo
cacé leyendo el error entero de Prisma. Por eso el conductor (`simulacro-r28.ps1`) corre los pasos en orden fijo e imprime el `exit`
de CADA uno por separado; una vuelta no se lee como buena si un paso sale ≠ 0 fuera del control (que DEBE salir 1). Es la
comprobación que nombra la línea `A9:`.

Puesto S1. Rama `scrum-1861-aviso-puerta`. Encargo del orquestador (28-nov): corregir el comentario de
`src/modules/system/domain/avisoPuerta.service.ts:34-38` (aviso del equipo J del 25-nov) y, en el mismo PR, el simulacro de
restauración de `docs/RUNBOOKS.md` §R28 contra un Postgres DESECHABLE, **medido con cifras**.

No cambia código que se ejecute: un comentario en `src/`, y un guion de evidencia en `docs/master/evidencias/scrum1861/`.
No cambia ningún texto que vea nadie (ver «Lo que NO toco», el literal de `:43`).

## ① El comentario

Decía, desde el 10-ago: «existen **§R14** y `scripts/backup-restore.mjs`» y «**nadie dispara el volcado**». Medido hoy sobre `origin/main`:

| afirmación del comentario | lo que hay | dónde se ve |
|---|---|---|
| el runbook de restaurar es §R14 | §R14 es «Disputa de tarjeta (chargeback)»; restaurar es **§R28** desde SCRUM-1842b (`258f7bb6b`) | `docs/RUNBOOKS.md`, cabeceras `## R14` y `## R28` |
| nadie dispara el volcado | existe el comando de la tarea programada DIARIA de Railway, `scripts/respaldo-programado.mjs` (SCRUM-1525b #2370, 1525c #3421; decisión del fundador del 13-oct), que lanza `backup-dump.mjs` y manda el fichero cifrado por correo | `scripts/respaldo-programado.mjs:1-12` |
| la restauración está probada | probada el 10-ago (SCRUM-242); **el simulacro de hoy la mide ROTA** (②) | este registro, ② |

Que la tarea de Railway CORRA cada noche (servicio «respaldo», 03:00) es dato del equipo J, no medido desde aquí: el repo no lo
puede ver y así lo dice el comentario nuevo.

## ② El simulacro de §R28 — medido

Banco: cluster PostgreSQL 16.4 propio en el scratchpad de la sesión, `127.0.0.1:55797`; bases `yaqu_r28_origen_test` y
`yaqu_r28_destino_test`, esquema de la rama por `migrate diff --from-empty` (36 `CREATE TABLE` = 36 modelos). Nunca `db push`,
nunca una base del proyecto. Clave de cifrado desechable (32 bytes aleatorios generados en la pasada, no impresos).

Conductor: `docs/master/evidencias/scrum1861/simulacro-r28.ps1` (los pasos de §R28 en orden) · instrumento:
`docs/master/evidencias/scrum1861/simulacro-r28.mjs` (sembrar, censar, comparar, mutar, insertar). El volcado y la restauración
son los scripts REALES (`scripts/backup-dump.mjs`, `scripts/backup-restore.mjs`), no una réplica.

**Juego:** 3 merchants · 120 clientes · 75 presupuestos (con `Json` y fechas con milisegundos) · 60 facturas con cadena VeriFactu
encadenada por merchant · 24 adjuntos de 256 KiB aleatorios (6 MiB de `bytea`). 282 filas en 5 tablas; 36 tablas censadas.
(SCRUM-242 fueron 5 filas y su evidencia lo declaraba como lo no cubierto.)

**Qué se compara** (los de §R28 §5, más uno que los incluye): conteo por tabla · huella del conjunto de ids · suma de cada columna
`numeric` (23) · cadena VF (`vf_prev_hash` == `vf_hash` de la anterior) · secuencias (siguiente `nextval` > `MAX(id)`, 32 tablas
serial) · sha256 de cada `attachments.data` · huella de la FILA ENTERA (`t::text`) por tabla.

### Vuelta A — `scripts/backup-restore.mjs` tal como está en `main`

| paso de §R28 | resultado |
|---|---|
| §1 volcado (`backup-dump.mjs`, camino lógico: sin `pg_dump`) | exit 0 · 6.189 KB cifrados · 465 ms |
| §1 `--restore-test` | exit 0 · «36 tablas coinciden con la BD viva» |
| §3 restauración (`backup-restore.mjs`) | 🔴 **exit 1** · las 282 filas entran, y muere en §4 (secuencias): `column "id" of relation "job_assignees" does not exist` |
| §5 comparar | 🔴 DIFIEREN en 1: `attachments: el siguiente id (1) CHOCA con MAX(id)=24` · filas, sumas, ids, cadena VF 60/60 y bytes: idénticos |
| §5.5 altas sin id | customers, invoices, merchants: no chocan (sus secuencias se repusieron ANTES de morir) |

**El defecto, medido:** `pg_get_serial_sequence('"t"', 'id')` NO devuelve `null` en una tabla sin columna `id`: LANZA (42703). El
bucle de §4 (`backup-restore.mjs:235-244`) lo trata como si devolviera `null` («tabla sin id autoincremental»), así que la primera
tabla de clave compuesta (`job_assignees`) tumba la restauración a mitad de las secuencias. Las que van detrás en el orden se quedan
en 1: con este juego, `attachments` — **la siguiente foto subida a una base restaurada chocaría con una restaurada**. §R28 §4 lo
llama «SIN ESTO LA BASE QUEDA ROTA».

**Desde cuándo:** la primera tabla sin `id` entra en el esquema el **2-sep-2026** (`2135dfeb2`, SCRUM-650 T1); la prueba de
SCRUM-242 es del 10-ago. Ningún test lo veía: `scrum242-restauracion-cubre-todos-los-tipos` mira los TIPOS, no las claves.

### Vuelta B — la misma, con el arreglo en una COPIA temporal (el fichero del repo NO se toca)

El arreglo, una consulta: preguntar por la secuencia solo donde la columna `id` existe
(`… AS seq FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = '<t>' AND column_name = 'id'`).

| paso | resultado |
|---|---|
| §1 volcado + `--restore-test` | exit 0 · exit 0 |
| §3 restauración | ✅ exit 0 · «282 filas en 36 tablas · 32 secuencias repuestas» · 1.681 ms |
| §5 comparar | ✅ **IDÉNTICAS** · 36 tablas · 282 filas · 23 columnas numeric · 24 adjuntos byte a byte · 60 facturas, cadena 60/60 · 0 secuencias que choquen |
| §5.5 altas sin id | ✅ customers#121 · invoices#61 · merchants#4 — ninguna choca |
| CONTROL (¿el comparador ve algo?) | ✅ +0,01 € en una factura y +1 en un byte de un adjunto → DIFIEREN en 4 (suma `invoices.total` 76275.70 → 76275.71, sha256 del adjunto, y las dos huellas de fila); exit 1, el esperado |

Salidas completas de las dos vueltas: `docs/master/evidencias/scrum1861/vuelta-a-main.txt` y `vuelta-b-con-parche.txt`.

## Lo que NO toco, y a quién va

- **`scripts/backup-restore.mjs`** (el arreglo de ②): no es de S1. SCRUM-242 no tiene carril (`fundador`) y los últimos cambios del
  respaldo los firma el equipo J como «carril J6 (respaldo)» (SCRUM-1525b/c, SCRUM-1842b). Cruza de equipo → se REPORTA con el
  arreglo medido (vuelta B) al orquestador, que decide dueño.
- **El literal de `avisoPuerta.service.ts:43`** (`'SCRUM-242 — hay copia de seguridad de la base (restaurar ya está probado; la COPIA
  no existe)'`): viaja en el WhatsApp al fundador y hoy dice DOS cosas falsas (la copia tiene quien la lance; restaurar está roto). Es
  texto que alguien lee → firma (regla 39). Se propone al orquestador; no se cambia aquí.

## Lo que este verde NO es

- No mide producción ni Railway: ni que la tarea corra, ni que el correo llegue, ni el volcado de la base real.
- No mide el volumen real: 282 filas y 6 MiB, no un año de trabajo (el techo del formato está en §R28 §6).
- No es «restaurar funciona»: con el `backup-restore.mjs` de `main`, **no funciona** (vuelta A).

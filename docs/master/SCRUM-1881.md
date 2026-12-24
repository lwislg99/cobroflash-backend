# SCRUM-1881 · La restauración repone las secuencias aunque haya tablas sin columna `id` (J6)

**Medido contra:** `origin/main` = `c5590aec1fe05a9171737ab31a482eecf28157a9` · 2026-11-30T08:00:09Z (cabecera `Date:` de GitHub; sesión J6 `jv-j6gw`)

Versión: mantenimiento (línea fija, SCRUM-1859)

A9: aviso → cicatriz J6 «Elegí como control positivo un ticket de 17 comentarios sin medir antes su tamaño, y crucé el umbral de empujar (175k) sin nada en git: la siguiente cifra fue 182k» — no se pudo comprobar: ningún hook de este árbol mide el tamaño de una respuesta de Jira antes de traerla
Mutaciones: una vez → `tests/scrum1881-restore-repone-secuencias.test.mjs`

**El rojo (no reproducido aquí: es la salida de S1).** Esta máquina no tiene Postgres (`pg_ctl`, `initdb`, `psql`, `docker`, `postgres`: ninguno en el PATH, ni `C:\Program Files\PostgreSQL`), y no se instaló. S1 lo corrió el 28-nov con los scripts de main (`docs/master/evidencias/scrum1861/vuelta-a-main.txt`): «Code: `42703`. Message: `column "id" of relation "job_assignees" does not exist`», exit 1, y `attachments` con el siguiente id en 1 contra un MAX de 24. Causa: `pg_get_serial_sequence('"tabla"', 'id')` devuelve null si la columna no tiene secuencia, pero LANZA si la columna no existe.

**La cura, una línea** (`scripts/backup-restore.mjs:237`), copiada de `docs/master/evidencias/scrum1861/simulacro-r28.ps1:64`, que es la que midió la vuelta B:

    SELECT pg_get_serial_sequence('"${t}"', 'id') AS seq FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = '${t}' AND column_name = 'id'

Dos diferencias con el encargo, declaradas: ① pedía una consulta PREVIA que diera el conjunto de tablas, con `table_schema='public'`; se usa la de S1, fundida en la del bucle y con `current_schema()`, porque es la única medida sobre las 36 tablas (32 secuencias repuestas, 0 choques). ② pedía extraer el bucle a una función exportada; no se extrae nada: el test ejecuta EL GUION entero en un proceso hijo, así que prueba el guion y no una función suya. Sin cambios en el orden de inserción, los casts ni el `disconnect`.

**El test**, `tests/scrum1881-restore-repone-secuencias.test.mjs`: esquema propio en el banco (se borra con CASCADE), volcado cifrado fabricado, tres tablas y la que no tiene `id` la primera.

| caso | qué fija | aquí | CI |
|---|---|---|---|
| SUELO, sin base | la consulta del bucle lleva el filtro, una vez | `ok` | obligatorio |
| ROJO, con base | una copia del guion SIN el filtro (fuera del árbol) sale 1 con el literal de 42703, las filas entran, la secuencia se queda en 1 y la primera alta choca | SALTA | obligatorio |
| con el guion de verdad, con base | exit 0, «1 secuencias repuestas», secuencia en MAX(id)=7, alta = 8; la tabla sin `id` y la de `id` sin serial se saltan | SALTA | obligatorio |

Los dos con base saltan aquí con su motivo literal: «sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI». **El verde que vale es el del obligatorio**, y se lee en el comentario de entrega de Jira. Lo que sí se ensayó en local: el guion y la copia, contra un puerto cerrado de loopback, importan, descifran el volcado fabricado, pasan la comprobación de destino y mueren al conectar.

**Mutación «quitar el filtro»** con `aplicarUna`, en local y una vez: el SUELO MUERE (0 colaterales); los dos con base, CIEGOS por saltados (`aplicarUna` no muta sobre un test saltado). Con base, la mutación es el propio caso ROJO, que se ejecuta en cada CI. No va al catálogo. `scripts/meta-guard-mutaciones.mjs` solo se ejecutó; el proceso no terminó solo tras dar los tres veredictos, se paró, y el árbol estaba limpio después (`git status` vacío, filtro en su sitio).

**Tres rojos que el test nuevo provocó y se arreglaron en el TEST:** 419 (dos casos: el censo no ve un `{ skip }` abreviado; ahora va en línea y declarado con 2) y 824 (el temporal llegaba por parámetro; ahora cuelga de `os.tmpdir()` a la vista).

**NO medido:** la restauración completa con las 36 tablas (es la vuelta B de S1; aquí no hay Postgres); ninguna base real (ni dev, ni staging, ni producción); un volcado real de producción; la suite entera en local.
**NO hecho, y no es de este tramo:** el «pendiente segundo» del ticket (el literal de `avisoPuerta.service.ts:43` que viaja por WhatsApp) es de S1 y del fundador.

# SCRUM-1881b · El aviso interno deja de decir que la copia de seguridad no existe

**Medido contra:** `origin/main` = `d80dee24e44bb40ff2a14e9dfc6b2553db53215b` · 2026-12-24T03:41:32Z (cabecera `Date` de GitHub)

Versión: mantenimiento

A9: comprobación → `tests/scrum1881-el-aviso-dice-que-hay-copia.test.mjs`

Mutaciones: catálogo → `tests/scrum1881-el-aviso-dice-que-hay-copia.test.mjs`

Tarea programada en la nube (rutina «frases que ya no son verdad»), sin puesto asignado. Rama `claude/scrum-1776-frases-caducadas`,
compartida con SCRUM-1776, 1964, 1881 y 1523, un commit por ticket.

Cierra el «pendiente segundo» del tramo de arriba: el literal de `src/modules/system/domain/avisoPuerta.service.ts`, que solo recibe el
fundador por WhatsApp.

- **Antes:** «SCRUM-242 — hay copia de seguridad de la base (restaurar ya está probado; la COPIA no existe)».
- **Ahora:** «SCRUM-242 — hay copia de seguridad diaria de la base, cifrada y por correo (restaurar está probado con datos de prueba;
  falta probarlo con una copia real)».

**Firma.** El encargo de la rutina lo da como texto firmado, literal. No cito el comentario de Jira porque esta sesión no tenía acceso
a Jira, y por eso tampoco creo ficha en `docs/microcopy/`: sin ese número no sería verificable.

**Prueba.** `tests/scrum390-puerta-cliente-real.test.mjs` no comparaba el texto (solo busca «SCRUM-242»), así que no se toca. La nueva fija
el literal entero en la lista y en el mensaje, de apertura y de recordatorio. En rojo con el texto antiguo: 2 de 2.

**Lo que salió mal.** En la primera pasada, el segundo caso estaba en rojo porque importé `mensajeParaElFundador` del módulo equivocado,
no por el texto. Se vio al seguir rojo con el texto ya cambiado; se corrigió el import y se repitió el rojo con el texto antiguo.

**Visto y no tocado (fuera del encargo).** El comentario de encima de esa línea sigue contando que la restauración se midió ROTA el 28-nov,
que es lo que arregló el primer tramo de este ticket.

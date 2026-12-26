# SCRUM-2005 · SQL SIN EL FUNDADOR (fase 1): una sesión aplica los ALTER aditivos en dev y staging, con un filtro único más estricto que los dos que había

**Medido contra:** `origin/main` = `b0cb7aecb0406dccf0b0b409675b6de5db4ccbf4` · 2026-12-10T17:23:29Z
A9: sin fallo que generalice — la tanda no tuvo un error propio que contar; lo que salió mal (la clave de dev no está en esta máquina) es del entorno y va en «Lo que NO cubre».

**Fecha:** 10-dic-2026 · **Carril:** S5 (instrumentos) · **Gate:** sin gate (fase 1); la fase 2 toca el despliegue de producción y no se empuja sin aviso del orquestador

## La orden, con su localizador

El fundador contestó POR CHAT, no con el botón de la tarjeta `sql-sin-ti` de su página. Fuente: chat del
orquestador, sesión `ed676fd1-feb4-4658-bda2-01f4bf9fb3fc`, 10-dic-2026, hacia las 17:07Z (localizador dado
por el orquestador, SendMessage a S5 del mismo día). Literal, con sus erratas:

1. Respondiendo a una captura de Railway con el error `column "campos_extra" … already exists`:
   > «no peudes lanzar tu las sqls es muy atrasado tener que yo alnzar sqls la verdad»
2. Respondiendo a la propuesta de la tarjeta `sql-sin-ti` (dev/staging los aplica la sesión; producción al
   desplegar, dentro de Railway):
   > «ya existe en todas ya te lo dije y quiero que hagas eso ya que lances tyu klas sqls»

La descripción de SCRUM-2005 es transcripción del orquestador: **no es la autorización**; la autorización es
su chat.

## 🔴 Lo que esto NO cambia todavía (sin fingir)

**A5 de `docs/equipo/00-normas-comunes.md` NO está reescrita.** Ese fichero es de la S0, con cerradura de
puesto (`.claude/carriles.json`), y la cerradura no cede (orquestador, 10-dic). Tampoco la regla 3 del
máster: `docs/YAQU_MASTER.md` lo aplica un jefe y la propuesta la prepara la S0 (`dos-equipos.md`). Los dos
textos van abajo, literales, para que los meta quien puede. **La herramienta va por delante porque lo ha
ordenado el fundador, no porque la norma ya diga otra cosa.**

## La decisión, y por qué

### Un filtro único, no uno de los dos

SCRUM-1214 dejó dos listas con cuatro diferencias vivas: el guarda de dev (`_aplicar-sql-dev.mjs`) y el
consejero de staging/producción (`_clasificador-sql.mjs`, el más laxo). Con una persona leyendo el SQL, las
diferencias eran decisiones; **sin persona, manda el estricto** (orden del orquestador). El filtro nuevo,
`scripts/_filtro-sql-aditivo.mjs`, no elige: una sentencia pasa sólo si ① la acepta el guarda de dev, ② la
acepta el consejero **sin autorizaciones nominales** (aquí no autoriza nadie), ③ su forma está en la lista
del ticket (`ADD COLUMN` · `CREATE [UNIQUE] INDEX` · `CREATE TABLE … ( … )`), ④ los dos lectores cuentan las
mismas sentencias (un `;` dentro de un literal los separa, y lo que no se lee igual dos veces no se aplica) y
⑤ pasa la **forma fina** que ninguno de los dos hacía:

| dentro de una forma «aditiva», las dos listas dejaban pasar | por qué es peligroso sin una persona delante |
|---|---|
| `ADD COLUMN … REFERENCES` (clave ajena en línea) | es la clave ajena que 1214 rechaza como `ADD CONSTRAINT`, escrita de otra manera |
| `ADD COLUMN … DEFAULT f()` | un `DEFAULT` volátil se evalúa **para cada fila existente** |
| `ADD COLUMN … GENERATED … STORED` · `CHECK` | reescribe la tabla / valida la tabla entera |
| `CREATE INDEX … (expresión)` · `… WHERE` | la expresión se evalúa para cada fila |
| `CREATE INDEX CONCURRENTLY` | no puede ir dentro de una transacción, y aquí todo va en una |
| `CREATE TABLE … ( … ) INHERITS (…)` | algo detrás de las columnas |

**Quedan FUERA a conciencia**, aunque alguna lista vieja los admita: `CREATE TYPE … AS ENUM`, `ALTER TYPE …
ADD VALUE`, `ALTER COLUMN … DROP DEFAULT`, `COMMENT ON` y los índices parciales. Un enum nuevo, hoy, lo sigue
aplicando una persona. Entrar en la lista es una decisión con su caso y su test, no ensanchar una regex.

### La herramienta: `scripts/aplicar-sql-aditivo.mjs --base dev|staging`

Siete pasos, y cada uno PARA si no cuadra:

1. **Destino:** sólo `dev` (`DATABASE_URL_DEV` → `yaqu_dev_javier`) y `staging` (`DATABASE_URL_STAGING` →
   `railway`). SCRUM-383 (la clave apunta a donde promete), SCRUM-418 (no es producción, por destino) y
   `current_database()` preguntado al servidor. **No existe `--base produccion`**: se niega antes de leer
   credenciales.
2. **Filtro estricto**, antes de conectar.
3. **Turno de staging** (`_staging-lock.mjs`, el mismo de `turno:tomar -- --base staging`), que además exige
   el marcador `YAQU_STAGING`; se suelta en el `finally`.
4. **Estado previo en el catálogo → idempotencia:** lo que ya está se salta y se dice; lo que está a medias
   PARA. Es la respuesta al `already exists` de la captura del fundador.
5. **Preview** (`preview-migracion.mjs`, con su control positivo): cada sentencia pendiente tiene que estar
   **tal cual** en el diff «base → schema.prisma» (`--schema` para el de la rama que trae el cambio). Si el
   esquema no la pide, no se aplica: A5 dice que el DDL sale de `prisma migrate diff`, y ahora se comprueba.
   La deriva ajena se enseña y no se toca.
6. **Aplicar** sólo con `--go`, con `BEGIN … COMMIT` en un temporal fuera del árbol: todo o nada.
7. **Comprobar leyendo la base:** por objeto, el catálogo (`information_schema` / `pg_indexes`) **y** una
   operación que lo usa (`SELECT … LIMIT 0`, `pg_index.indisvalid`), más `current_database()` y el preview
   otra vez (lo aplicado ya no puede salir en el diff).

`aplicar-sql-dev.mjs` sigue existiendo, con su lista (más ancha: `DROP DEFAULT`, enum). Su cabecera ya dice
que staging va por aquí.

## Lo que se midió

- **Población: los 73 `.sql` de `docs/sql/`** (HEAD de `b0cb7aec`). Pasan el estricto **47**; el guarda de dev
  admitía **51** y el consejero **50**. Los 4 que dev admitía y el estricto no: `scrum-1127-vf-submissions-dev`
  (enum), `scrum-1939-parte-tramos` y `scrum-631-paso-1-crear-indice-parcial` (índices parciales) y
  `scrum-797-merchant-id-sin-default` (`DROP DEFAULT`). Los cuatro son exclusiones de la tabla de arriba.
- **Ensayo en STAGING, sin tocar nada** (turno tomado y soltado), con el caso real:
  - contra el `schema.prisma` de `main`: para en el paso 5, «el ESQUEMA no pide» la tabla. Correcto: main no
    la declara.
  - contra un schema de PRUEBA con un `model` escrito por mí (no el de S1): control positivo 38 tablas, la
    sentencia está en el diff tal cual (la copia de una línea del orquestador casa con el formato de varias
    líneas de Prisma) → «Se aplicarían 1 sentencia(s)». No se aplicó.
- **Hallazgo de paso (deriva de staging, NO tocada):** el diff `staging → schema de main` trae 4 sentencias
  ajenas: `DROP INDEX customers_merchant_id_company_id_idx`, `ALTER TABLE customers DROP COLUMN campos_extra`,
  `CREATE INDEX customers_company_id_idx`, `CREATE UNIQUE INDEX customers_merchant_id_numero_key`. Es decir:
  staging tiene `customers.campos_extra` y un índice que `main` no declara, y le faltan dos que sí declara. Va al
  orquestador; no es de este ticket.

## El primer caso real: `consultoria_solicitudes` (SCRUM-2003) en STAGING

El orquestador lo trajo el 10-dic (el fundador eligió guardar las solicitudes de /consultoria/ en una tabla).
S1 dio su `model` y un schema fuera del árbol = `prisma/schema.prisma` de `b0cb7aec` + ese bloque
(comprobado: empieza byte a byte por el de main). El DDL no se tomó de la copia de nadie: la herramienta exige
que esté tal cual en el diff `staging → schema de S1`, y lo estaba.

- ENSAYO: filtro ✅ · turno tomado/soltado · estado `falta` · control positivo 38 tablas · la sentencia en el
  diff · «se aplicarían 1».
- `--go`: una transacción; después, leído de la base: `information_schema.tables` ✅ y `SELECT` de las 7
  columnas ✅, `current_database() = railway`, y el preview de después ya sin la sentencia. Salida 0.
- **Idempotencia, en la base de verdad:** relanzado igual con `--go` → `ya_esta`, «NADA QUE APLICAR», la
  comprobación otra vez en verde, «aplicadas 0 · ya estaban 1». Salida 0.
- Fichero aplicado: `docs/sql/scrum-2003-consultoria-solicitudes.sql`, sha256
  `f6f7362a516393a37718d3b12babeb404b8ca1bd6f71ad4970e1d49ecb4f4410`. Casillas en `docs/MIGRATIONS_PENDING.md`.
- ⚠️ `current_database()` es `railway` también en PRODUCCIÓN (`MIGRATIONS_PENDING.md`, cabecera): aquí no
  distingue staging de producción, sólo staging de dev. Lo que separa staging de producción son el host
  (SCRUM-383/418 y la lista de `assertSafeStagingUrl`) y el marcador `YAQU_STAGING` que exige el turno.
- **Dev: NO** (sin clave en esta máquina). **Producción: NO** (fundador o fase 2).

## Verificado en rojo

- `tests/scrum2005-filtro-sql-aditivo.test.mjs`: **9/9** en verde, base sin mutar comprobada antes.
- Mutaciones: catálogo → `tests/scrum2005-filtro-sql-aditivo.test.mjs`. Las tres mueren, cada una en el test
  que declara, y el fichero vuelve a su sha256: quitar el guarda de dev (cae «lo que alguna de las dos listas
  viejas admite…»); quitar la gramática cerrada de `ADD COLUMN` (caen «lo que las listas viejas dejaban
  pasar…» y «todo o nada»); quitar el estado `a_medias` (cae «idempotencia…»).

## Las dos propuestas de texto (las aplica quien es dueño)

### A5 de `00-normas-comunes.md` (dueña: S0) — el ② nuevo

Donde dice:

> ① decisión → ② ALTER aditivo en las TRES bases (dev, staging, producción), que aplica el colaborador → ③ un
> solo PR con esquema + código + tests.

Propuesta:

> ① decisión → ② ALTER aditivo en las TRES bases: **en dev y staging lo aplica la sesión** con
> `scripts/aplicar-sql-aditivo.mjs` (filtro estricto, preview contra el `schema.prisma` de la rama, turno de
> staging y comprobación en el catálogo; SCRUM-2005); **en producción, el fundador**, hasta que la fase 2 de
> SCRUM-2005 lo haga aplicar a Railway al desplegar → ③ un solo PR con esquema + código + tests.

### Regla 3 del máster (la aplica un jefe; la propuesta, la S0)

Detrás de «**nunca ③ sin ②**.», sin borrar nada, la nota fechada con su literal (forma de la regla 31):

> *(10-dic-2026, SCRUM-2005, orden del fundador por chat —«quiero que hagas eso ya que lances tyu klas
> sqls»—: el ② de dev y staging lo aplica la sesión con `scripts/aplicar-sql-aditivo.mjs`, sólo formas de la
> lista blanca y comprobado en el catálogo; el de producción lo sigue aplicando el fundador hasta la fase 2
> de SCRUM-2005, que lo aplicará Railway al desplegar sin que la llave salga de Railway.)*

## Lo que NO cubre

- **DEV no se ha podido correr desde esta máquina:** no hay `DATABASE_URL_DEV` en ningún fichero de
  credenciales que lea `_cargar-env.mjs` (el del equipo sólo trae la de staging). La herramienta lo dice y
  para; dev lo corre quien tenga la clave, con la misma orden y `--base dev`.
- **Producción:** fase 2, aparte, con su diseño enseñado antes.
- Enum, `ADD VALUE`, `DROP DEFAULT` e índices parciales siguen siendo de una persona.
- **No hay registro en tabla** de lo aplicado en dev/staging: el registro es la salida de la herramienta (con
  el sha256 del fichero) y este documento. El registro en base es de la fase 2.

## Ficheros

- `scripts/_filtro-sql-aditivo.mjs` (nuevo) · `scripts/aplicar-sql-aditivo.mjs` (nuevo) ·
  `tests/scrum2005-filtro-sql-aditivo.test.mjs` (nuevo) · `scripts/aplicar-sql-dev.mjs` (sólo su cabecera) ·
  `docs/sql/scrum-2003-consultoria-solicitudes.sql` (el aplicado) · `docs/MIGRATIONS_PENDING.md` (su entrada) ·
  `docs/equipo/dos-equipos.md` §3.3 (la fila S5 de los dos scripts nuevos, como SCRUM-1934 y 1950; la pidió
  `tests/scrum1480f-un-script-nuevo-no-entra-sin-fila.test.mjs` en el pre-push) y `.claude/carriles.json` +
  `.claude/rules/carril-s5.md` regenerados con `node scripts/carriles.mjs generar`, no a mano.

---

# FASE 2 · el SQL aditivo lo aplica Railway al desplegar (10-dic-2026, noche · S5)

El orquestador dio el OK para **construirla**, y luego para hacerlo sin empujar («modo turbo»,
10-dic noche). Sus condiciones eran cinco, de la (a) a la (e). Más abajo va cada una con lo medido.
**Activarla en producción no lo cubre ese OK ni el GO de un push.** Es un STOP (regla 3) y lo da
el fundador, por su nombre, en una tarjeta propia.

## Qué hace

- **Dónde va el SQL:** en `docs/sql/despliegue/NNNN-nombre.sql`. El primero es siempre
  `0001-sql-aplicado.sql`, el registro.
- **Quién lo aplica:** `scripts/aplicar-sql-despliegue.mjs`, como Pre-deploy Command de Railway.
  Ese comando corre antes de que arranque la versión nueva, y por tanto antes de
  `assertSchemaSinDeriva`. Si sale con un código distinto de 0, Railway no despliega y sigue
  sirviendo la versión de antes.
- **La lógica:** vive en `scripts/_sql-despliegue.mjs`, y recibe la transacción por inyección para
  poder probarla con una base falsa.
- **El interruptor `SQL_AL_DESPLEGAR`** está APAGADO por defecto. Solo el valor exacto `on` lo
  enciende. Apagado, el script no lee ni conecta y sale 0.
- **Antes de conectar:** cada fichero pasa el mismo filtro estricto de la fase 1, y uno que no lo
  pasa sale con 1 sin haber buscado siquiera la llave. El CI pasa cada fichero por ese mismo filtro.
- **Todo en una transacción:** primero `SET LOCAL lock_timeout '5s'`, `statement_timeout '60s'` y
  `pg_advisory_xact_lock(20050002)`, antes de leer nada. Después lee el registro y decide fichero
  a fichero:
  - registrado con la misma huella → «registrado», no se lanza;
  - mismo nombre con otra huella → **PARA**, antes de cualquier DDL;
  - todos sus objetos ya en el catálogo → «ya_estaba», se registra y no se lanza;
  - parte de sus objetos sí y parte no → **PARA**. Es más estricto que la fase 1, porque aquí
    no mira nadie;
  - ninguno → se aplica, se busca otra vez en el catálogo dentro de la transacción y se registra.
- **Después de confirmar:** cada objeto se comprueba dos veces, en el catálogo y con una consulta
  que lo usa.
- **La huella** se calcula sobre el texto con los finales de línea normalizados a `\n`, para que
  una copia de Windows y la imagen de Railway den la misma.
- **Qué base toca:** sin argumentos, solo dentro de Railway (`RAILWAY_PROJECT_ID` o
  `RAILWAY_ENVIRONMENT_ID`) y con el `DATABASE_URL` del propio servicio. Desde un árbol solo existe
  `--base staging`, con las comprobaciones de la casa (SCRUM-383/418, el marcador y el turno).
  `--dir` y `--ensayo` solo van con `--base staging`.
- **Cliente:** usa `@prisma/client`, sin driver nuevo, y no toca `src/`.

## (b) Ensayo contra STAGING, con turno. Salidas literales resumidas

Los ficheros de ensayo, en un directorio temporal: el `0001` real y uno `9001-…` de prueba.

| # | qué | salida | código |
|---|---|---|---|
| R0 | `--ensayo` (dir A) | `registro: 0` · 0001 `aplicado` · 9001 `ya_estaba` · «la transacción se ha DESHECHO» | 0 |
| R1 | **un pendiente nuevo** + **un «ya_estaba»** (dir A: el `0001` y `ALTER TABLE customers ADD COLUMN campos_extra`, que en staging ya está, SCRUM-2011) | `registro: 0` (prueba de que R0 deshizo) · `+ 0001 aplicado` · `= 9001 ya_estaba` · comprobación catálogo+uso ✅ ✅ | 0 |
| R2 | relanzado (dir A) | `registro: 2` · los dos `registrado` · aplicados 0 | 0 |
| R3 | **mismo nombre, otra huella** (dir B: 9001 con un comentario cambiado) | `PARADA: 1 fichero(s) YA APLICADOS han cambiado … registrado 32943a09… · ahora 7054f6c0…` · «no se ha aplicado NADA» | 1 |
| R4 | **no aditivo** (dir C: `DROP COLUMN`) | `NO SE CONECTA: los ficheros no pasan, antes de conectar con nada` · sin línea de destino | 1 |
| R5 | dir A otra vez, para comprobar R3 | `registro: 2` · los dos `registrado`: la parada no cambió nada | 0 |

Lo que queda en staging: la tabla `sql_aplicado`, con dos filas, `0001-sql-aplicado.sql` y
`9001-ensayo-ya-estaba.sql`. La segunda saldrá como «registrado que ya no está en el directorio»
en cualquier pasada con el directorio real: se dice y no se toca.

## (c) Mutaciones: 18 de 18 mueren

Cada una se aplicó al código, se corrió `tests/scrum2005b-sql-al-desplegar.test.mjs` y se restauró
el fichero. Todas cayeron en rojo:

- **Transacción:** sin `lock_timeout` · sin `statement_timeout` · sin cerrojo · la huella no se
  compara · la huella no normaliza CRLF · «a medias» ignorado · mezcla permitida · sin escribir en
  el registro · lo registrado se relanza · lo «ya_estaba» se lanza.
- **Lectura de ficheros:** interruptor laxo · filtro saltado · no se exige el 0001 primero ·
  directorio vacío tomado por «nada que hacer».
- **Cáscara (CLI):** no mira el interruptor · filtra después del destino · no exige Railway ·
  acepta `--dir` en Railway.

## 🔴 Lo que queda abierto (no lo decido yo)

- **El model `SqlAplicado` en `prisma/schema.prisma`. DECIDIDO por el orquestador (10-dic,
  noche):** va en OTRO PR, cuando la tabla exista en las TRES bases. Este PR sale sin el model, y la
  app no lo necesita: `assertSchemaSinDeriva` solo mira lo que el código nombra. La tabla está así:
  - **staging:** ✅, por el ensayo R1 de arriba.
  - **dev (`acela/yaqu_dev_javier`):** ✅. S5 la aplicó el 10-dic por la noche con la fase 1
    (`aplicar-sql-aditivo.mjs --base dev --file docs/sql/despliegue/0001-sql-aplicado.sql`), con un
    schema temporal = el de la rama + el bloque `SqlAplicado` (el mismo DDL del fichero). En el
    ensayo, el destino pasó 383/418, `current_database() = yaqu_dev_javier`, el estado previo era
    `falta` y la sentencia salió TAL CUAL en el diff. Con `--go`, catálogo ✅ y uso ✅ (4 columnas),
    y el preview de después ya no la traía. La segunda pasada dio «nada que aplicar». El diff traía
    12 sentencias ajenas, no tocadas: las 11 de SCRUM-2011 (c.23356) y un
    `DROP TABLE consultoria_solicitudes`, porque el schema de main todavía no tiene ese model
    (SCRUM-2003). En dev, `sql_aplicado` queda VACÍA: la fase 1 no escribe en el registro.
  - **producción:** la creará el propio pre-deploy la primera vez que el fundador lo encienda.
    Entonces toca el PR del model.
- **Encenderlo en producción:** tarjeta propia del fundador. Más abajo va el paso 10 en llano.

## (e) EL PASO 10, EN LLANO (para el panel del fundador)

> **Qué es.** Hasta hoy, cuando un cambio necesitaba una tabla o una columna nueva en producción, tú
> pegabas el SQL a mano. Con esto lo hace Railway solo, justo antes de poner la versión nueva, y la
> llave de la base no sale de Railway.
>
> **Qué tienes que hacer (dos cosas, en la pantalla de Railway, servicio de producción):**
> 1. En *Settings → Deploy → Pre-deploy Command*, escribir: `node scripts/aplicar-sql-despliegue.mjs`
> 2. En *Variables*, añadir `SQL_AL_DESPLEGAR` con el valor `on`.
>
> **Qué pasa si algo va mal.** Si el SQL no es de los permitidos (solo añadir tablas, columnas o
> índices), o alguien ha cambiado un SQL que ya se aplicó, o la base está a medias, Railway **no
> despliega**. La versión de antes sigue funcionando y en el log sale el motivo. No se aplica nada a
> medias: o todo, o nada.
>
> **Cómo se apaga.** Quitando la variable `SQL_AL_DESPLEGAR`, o poniéndole cualquier otro valor.
> Sin ella, el comando no hace nada y el despliegue sigue como hoy.
>
> **Lo que no hace nunca.** Borrar, renombrar o cambiar algo que ya existe en la base.

## Ficheros de la fase 2

`scripts/_sql-despliegue.mjs` (nuevo) · `scripts/aplicar-sql-despliegue.mjs` (nuevo) ·
`docs/sql/despliegue/0001-sql-aplicado.sql` y `README.md` (nuevos) ·
`tests/scrum2005b-sql-al-desplegar.test.mjs` (nuevo, 15 tests) · fila S5 en `docs/equipo/dos-equipos.md` §3.3 ·
`.claude/carriles.json` + `.claude/rules/carril-s5.md`, regenerados con `node scripts/carriles.mjs generar`.

## Fase 2 · el rojo del PR #3618 (10-dic, noche)

**Medido contra:** `origin/main` = `85a2403a6f269718aa120fcea3e87924a56ae1ef` · 2026-12-10T20:12:12Z
A9: comprobación → `tests/scrum237-negacion-respaldada.test.mjs`

El rojo, en el run 48623147300 (cabeza `52356dc6174dc63b60379d546b153fb969f02004`); el arreglo, sobre
esa cabeza + `git merge origin/main` (13 commits). Fallo mío: escribí una negación sin hermano y un
temporal sin borrar; los dos guards que existen para eso (237 y 864c) los cazaron en el CI.

Los dos rojos eran de MI test, no del código ni del guard (regla 41):

| guard | qué cayó | arreglo |
|---|---|---|
| `scrum237-negacion-respaldada` | `scrum2005b…:207 «DATABASE_URL_STAGING\|DESTINO»` sin respaldo (NINGUNO 1) | sujeto común `salida` verificado por contenido + test HERMANO que sí llega a buscar la llave: cwd en un temporal vacío (sin `.env`, fuera de git), sale 2 en «no hay DATABASE_URL_STAGING» sin conectar |
| `scrum864c-el-temporal-no-vuelve` | `scrum2005b…:29 mkdtempSync` que no se borra | `temporal()` de `tests/_temporal.mjs` |
| `scrum976` (guards:entrada salió 1) y `meta-guard · parte 1` | eco de los dos de arriba | — |

Corrido después del arreglo: los tres ficheros 28/28 (NINGUNO 0; con la cabeza vieja el 237 caía en
local) · `npm run guards:entrada` 17 guards, 187/187, exit 0 · los 5 de árbol entero 38/38 ·
`npm run pre-push`. Producción no cambia: sólo el test y este registro.

---

# APÉNDICE S0 · la A5 al día con las fases 1 y 2 (10-dic-2026, noche · S0)

**Medido contra:** `origin/main` = `b47621efcb772615fd55ac5e27d91c1cc408e602` · 2026-12-10T22:31:23Z (reloj local)
A9: sin fallo que generalice — solo docs: una norma reescrita y este apéndice, sin código ni guard tocado.

Rama `scrum-2005d-norma-a5`. Encargo del orquestador a la S0 (dueña de `00-normas-comunes.md`): poner la
A5 al día con lo que entró hoy en main por este ticket, sin cambiar el sentido de la regla 3 del máster.

## Qué cambia en la A5

| antes | después |
|---|---|
| ② «que aplica el colaborador», en las tres bases | ② por base: **dev** el carril de Javier (las demás se lo piden) · **staging** la sesión que trae el cambio · los dos con `aplicar-sql-aditivo.mjs`, ensayo y después `--go` · **producción** la fase 2 cuando el fundador encienda `SQL_AL_DESPLEGAR=on`; mientras, el fundador a mano |
| — | dónde va el SQL de la fase 2 (`docs/sql/despliegue/NNNN-nombre.sql`), y que un fichero ya aplicado no se edita |
| — | qué formas acepta la herramienta, y que enum, `ADD VALUE`, `DROP DEFAULT` e índice parcial siguen siendo de una persona |
| `current_database()` como control | se mantiene, con su límite medido aquí: en staging y en producción vale `railway` las dos |

**Lo que se mantiene igual:** nunca ③ sin ②, nunca `db push` contra producción, `migrate dev`
prohibido (ahora también en la A5) y el DDL sale de `prisma migrate diff` (ahora con el
cómo: `preview-migracion.mjs`, como en CLAUDE.md). Lo no aditivo sigue siendo STOP. El orden
dev → staging → producción es el de la regla 3.

**En qué me separo de la propuesta de S5 (arriba):** S5 escribía «en dev y staging lo aplica la sesión».
Dev es `yaqu_dev_javier`, la base del carril de Javier, y la norma de la casa es que otra sesión lo pide
y no lo aplica. La A5 nueva lo dice así. **Observación (no veredicto):** S5 aplicó el `0001` en dev la
noche del 10-dic («Lo que queda abierto», arriba), y este registro no dice si se le pidió antes al
carril de Javier. Lo dejo aquí para el orquestador; no lo he medido más.

## 🔴 Pregunta abierta para el orquestador: ¿el SQL de la fase 2 puede ir en el mismo PR que el ③?

MI LECTURA. Con la fase 2 encendida, el ② de producción ocurre en el Pre-deploy del despliegue que trae
el fichero, justo antes de que arranque la versión nueva. Si el fichero va en el mismo PR que el esquema
y el código, el ② y el ③ llegan a producción en el mismo despliegue, con el ② primero. Pero la letra de
la regla 3 es «nunca ③ sin ②», y al mergear el ③ el ② de producción todavía no se ha aplicado. El
«paso 10 en llano» de arriba («justo antes de poner la versión nueva») sugiere que S5 lo diseñó para el
mismo despliegue. La decisión del orquestador sobre el model `SqlAplicado` («en OTRO PR, cuando la tabla
exista en las TRES bases») va en el sentido contrario.

**La A5 nueva no lo decide.** Dice que está SIN DECIDIR y que, mientras tanto, se hace lo prudente: el
fichero va antes, en un PR propio. Hoy no tiene efecto, porque el interruptor está apagado. Si se acepta
lo del mismo PR, hay que anotar en la regla 3 que con la fase 2 «② aplicado» incluye «② en el Pre-deploy
del mismo despliegue». Eso es un cambio del máster, y no me corresponde.

## Regla 35 · copias derivadas que ahora contradicen la A5 (NO tocadas)

Las tres dicen «② ALTER aditivo en las tres bases, **que aplica el colaborador**». Hay que quitar
«que aplica el colaborador» y remitir a la A5:

| fichero | dueño | propuesta |
|---|---|---|
| `CLAUDE.md:84-86` | el orquestador decide; no se toca sin decírselo antes | «Orden: ① decisión → ② ALTER aditivo en las tres bases (quién y con qué en cada una: A5 de `docs/equipo/00-normas-comunes.md`) → ③ un PR con esquema + código + tests.» Sin más cambios: el resto de la línea ya casa con la A5 |
| `.claude/skills/cerebro-yaqu/SKILL.md:70-71` | derivado (`.claude/*`, regla 35) | la misma sustitución: «② ALTER aditivo en las TRES bases (quién, en la A5)» |
| `docs/equipo/orquestador.md:215-216` | ficha del orquestador | la misma sustitución |

`scripts/db-push-prod` (líneas 17 y 57) no dice quién lo aplica, así que no contradice nada. Su eco
lo vigila `tests/scrum685-push-no-arranca-atrasado.test.mjs`, y la A5 nueva conserva la frase «ALTER
aditivo en las TRES bases».

**La regla 3 del máster no dice quién aplica el ②**, así que la A5 nueva no la contradice. La nota que
S5 propone para la regla 3 (arriba) sigue siendo eso: una propuesta para un jefe. La A5 no la necesita.

## Comprobado

- Árbol a 0 de `origin/main`, con build (salida 0) y `prisma generate` hechos en el propio worktree.
- `npm run guards:entrada`: 17 guards, 187/187, salida 0.
- `npm run pre-push`: 39 ficheros, salida 0.
- Los 5 de árbol entero (SCRUM-1560) más los que leen este fichero o la frase
  (`scrum1294`, `scrum996`, `scrum996d`, `scrum685`): 85/85, ninguno saltado, salida 0.
- Commit LOCAL, sin empujar: empujar pide un GO nominal del fundador.

## Regla 35, segunda pasada (10-dic, noche): las copias derivadas

El orquestador contestó: la pregunta del mismo PR se queda SIN DECIDIR, la sube él como tarjeta del
fundador y la regla 3 no se toca. Y pidió cambiar las tres copias en esta rama.

- `docs/equipo/orquestador.md:216`: **HECHO**. Dice «(quién, en la A5)» donde decía «que aplica el
  colaborador».
- `CLAUDE.md:85` y `.claude/skills/cerebro-yaqu/SKILL.md:70`: **NO tocados**. Son instrucciones y
  configuración de las sesiones, y no se editan porque lo pida otra sesión: el cambio tiene que pedirlo
  el fundador directamente. Siguen diciendo «que aplica el colaborador». La propuesta de texto es la de
  la tabla de arriba.
- Después del cambio: `npm run guards:entrada` y `npm run pre-push`, con sus resultados en la entrega
  al orquestador.

---

# APÉNDICE S5 · el test no depende del `.env` del checkout principal (17-dic-2026 · SCRUM-2005 c.23516)

**Medido contra:** `origin/main` = `7cc9fbe026b48c37258ae5ff049938576f1246f6` · 2026-12-17T16:14:13Z
A9: comprobación → `tests/scrum2005-filtro-sql-aditivo.test.mjs`

**Qué pasaba.** `tests/scrum2005-filtro-sql-aditivo.test.mjs` salía ROJO en la máquina de Javier. El caso
del CLI exige «sin credencial, para en la credencial», y lanzaba el CLI con `cwd` en el árbol y
`YAQU_ENV_FILE` a un fichero que no existe. Eso no aísla: `scripts/_cargar-env.mjs` mira tres sitios en
orden (`YAQU_ENV_FILE`, el `.env` del `cwd` y el `.env` del checkout principal, que localiza con
`git rev-parse --git-common-dir`), y que falte el primero no quita los otros dos.

**Por qué allí sí y aquí no.** En su máquina el checkout principal tiene un `.env` con
`DATABASE_URL_STAGING`. En la de Luis no hay `.env`: hay un `.env.local`, que ese cargador no lee. Sólo se
comprobó que existen; ninguno se ha abierto. Fallo mío al escribir el test: un verde que dependía de un
fichero que faltaba en mi disco.

**Reproducido en rojo** con un checkout principal sintético fuera del repo: un clon con un `.env` cuyo
valor no es una URL, y un worktree colgado de él. El test viejo, 8 de 9: caía en
`/no hay DATABASE_URL_STAGING/` porque el CLI ya había pasado a «el destino NO cuadra (SCRUM-383)», que es
la puerta siguiente y tampoco conecta. En el árbol real, el mismo test, 9 de 9.

**El arreglo, en el test.** El CLI se lanza desde un temporal fuera de git, como ya hacen `scrum932` y
`scrum2005b`. Los asertos de antes siguen todos, con el mismo texto, y hay dos más:

- el caso afirma que el cargador NO llegó a localizar ningún checkout. Si alguien devuelve el `cwd` al
  árbol, cae en cualquier máquina, tenga clave o no (probado a mano en la de Luis, sin `.env`: cae);
- un control nuevo: con un `.env` sintético en el principal, el CLI SÍ encuentra la clave, para en el
  destino y no imprime el valor.

Mutaciones: catálogo → `tests/scrum2005-filtro-sql-aditivo.test.mjs`

| corrido | resultado |
|---|---|
| el fichero, en el árbol real y en el sintético | 10/10 y 10/10 |
| 12 vecinos que cargan entorno o lanzan esos CLI, en el sintético | 122/122, ninguno saltado: el defecto era sólo de este test |

**Lo que NO cambia.** `_cargar-env.mjs` queda igual: que un `YAQU_ENV_FILE` inexistente no corte la búsqueda
es su diseño de SCRUM-932, y lo usan otros cinco scripts. `aplicar-sql-despliegue.mjs` no se toca
(SCRUM-2082). En la máquina de Javier no se ha corrido: lo que hay es su caso, reproducido.

---

# SCRUM-2005 f · S0 · el interruptor está ENCENDIDO, y las normas decían que no (23-dic-2026)

**Medido contra:** `origin/main` = `1981f0c61af7085b35806090ed1cbf7ea06ce895` · 2026-12-23T13:15:35Z
A9: sin fallo que generalice — solo docs: dos normas que describían un estado que ya no es, sin código ni guard tocado.

**Qué pasaba.** La A5 decía que `SQL_AL_DESPLEGAR` estaba «APAGADO hasta que lo encienda el fundador» y que el ② de
producción lo aplicaba él a mano. `dos-equipos.md` §3.3 decía «apagado salvo…». Quien lo creyera fusionaría un fichero
de `docs/sql/despliegue/` pensando que no hacía nada.

**De dónde sale que está encendido.** De los registros de Railway que pegó el fundador el 23-dic: el `0003` se aplicó el
21-dic a la 01:30Z. Lo transmite el orquestador en su encargo; **la S0 no ha visto esos registros ni ha entrado en
Railway**. En el panel consta su aviso de que los mandaba (`eventos.log` línea 724, tarjeta `foto-predeploy-2063`).

**Qué dicen ahora:** encendido, y su consecuencia: fusionar un fichero ahí lo aplica en producción. Como el PR se fusiona
solo, el sí del fundador va antes del push.

**Qué sigue igual:** si ese fichero puede ir en el mismo PR que el ③ sigue SIN DECIDIR; hasta entonces, antes y en un PR
propio. La frase de más arriba «Hoy no tiene efecto, porque el interruptor está apagado» era del 10-dic y queda como historia.

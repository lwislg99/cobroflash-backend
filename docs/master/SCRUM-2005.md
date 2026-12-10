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

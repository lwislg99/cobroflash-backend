# SCRUM-2011 · Deriva de esquema: staging y dev van por detrás de main. Medida y propuesta de ALTER (NO aplicada)

**Medido contra:** `origin/main` = `f4c3a8c07ea57385fc6abfe77007644e6d6cfe16` · 2026-12-10T19:45Z (hora de GitHub)
A9: sin fallo que generalice — mi medidor contaba mal las sentencias del diff (salía 0 con el diff lleno). Lo vi al leer el diff, lo corregí y volví a correr las dos bases: los diffs salieron idénticos byte a byte. Es una línea de registro, no la medida.

**Decisión del fundador: A, 10-dic 19:53Z, tarjeta decision-2011-indice.**
- Literal del panel, reenviado por el orquestador: `{"item":"decision-2011-indice","respuesta":"a-y-sube","cuando":"2026-12-10T19:53:26.412Z"}`. El botón decía «La A, y sube el informe».
- Alcance del GO: empujar este informe y nada más.
- Siguiente paso (A5), en este orden:
  1. `CREATE INDEX "customers_merchant_id_company_id_idx" ON "customers"("merchant_id","company_id")` en dev, con el OK de Javier.
  2. Después, un PR propio que cambie `@@index([companyId])` por `@@index([merchantId, companyId])` en el model Customer.
- Staging y producción no necesitan DDL para esto.

**Fecha:** 10-dic-2026 · **Carril:** S5 · **Gate:** propuesta. NO se ha aplicado nada en ninguna base. Lo de dev necesita el visto bueno de Javier (carril B). Borrar el índice que sobra es STOP (no aditivo) y lo decide el fundador.

## 1 · Cómo se midió (solo lectura)

- **Herramienta:** las piezas de la casa (`_cargar-env`, `_clave-vs-destino` 383/418, `_db-guard`, `_staging-lock`, `preview-migracion.mjs` con su control positivo), cargadas desde un worktree con `node_modules` propio, cuyos `scripts/` son idénticos a los de main (`git diff --stat a4ed5b415 origin/main -- scripts/…` vacío). Se compara contra el `prisma/schema.prisma` de main `f4c3a8c0`. El guion está en el apéndice A.
- **Datos:** consultas dentro de una transacción `SET TRANSACTION READ ONLY`.
- **Staging:** turno tomado y soltado en cada pasada (`DESKTOP-T5MONF5.609815b9ee`).
- **Pasadas:** dos por base (19:3x y 19:4xZ). Los diffs de las dos pasadas son idénticos.

| base | destino (host / base) | `current_database()` | control positivo | diff → schema de main |
|---|---|---|---|---|
| staging | acela.proxy.rlwy.net / railway (marcador STAGING por el turno) | `railway` · PG 18.7 | 38 tablas | 5 sentencias, 3 con DROP |
| dev | acela.proxy.rlwy.net / yaqu_dev_javier | `yaqu_dev_javier` · PG 18.7 | 38 tablas | 12 sentencias, 1 con DROP |
| producción | **NO medida desde aquí** (ningún árbol tiene su llave) | — | — | consulta preparada en §5 |

## 2 · Staging: el diff, literal

```sql
DROP INDEX "public"."customers_merchant_id_company_id_idx";             -- sobra (ver §4)
ALTER TABLE "customers" DROP COLUMN "campos_extra";                     -- NO es deriva: ALTER de SCRUM-1942 (② hecho, ③ pendiente)
DROP TABLE "public"."sql_aplicado";                                     -- NO es deriva: tabla de SCRUM-2005 (su model va en el PR scrum-2005c)
CREATE INDEX "customers_company_id_idx" ON "customers"("company_id");   -- FALTA (SCRUM-576)
CREATE UNIQUE INDEX "customers_merchant_id_numero_key" ON "customers"("merchant_id", "numero");  -- FALTA (SCRUM-1906)
```

**Datos de staging, para el UNIQUE:**

- `customers` tiene 38 filas de 5 merchants. `numero` está en 26 y es NULL en 12.
- **Duplicados de (merchant_id, numero) con numero no nulo: 0 grupos, 0 filas.** Control positivo de la misma consulta sobre `merchant_id` solo: ve 2 grupos repetidos.
- Merchants con `next_customer_number <= max(numero)` (contador atrasado, que daría P2002 al crear el siguiente cliente): **0**.
- Los NULL no rompen el UNIQUE: Postgres trata los NULL como distintos y Prisma no pide `NULLS NOT DISTINCT`.
- `company_id` es NULL en las 38 filas.

## 3 · Dev (yaqu_dev_javier): el diff, literal

Son las 11 de c.23356 más el DROP de `sql_aplicado`, que no es deriva (SCRUM-2005).

```sql
ALTER TABLE "attachments" ADD COLUMN "texto" TEXT;
ALTER TABLE "customers" ADD COLUMN "import_lote" TEXT, ADD COLUMN "numero" INTEGER;
ALTER TABLE "expenses" ADD COLUMN "invoice_id" INTEGER, ADD COLUMN "job_id" INTEGER;
ALTER TABLE "merchants" ADD COLUMN "next_customer_number" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "partes_trabajo" ADD COLUMN "que_hay_que_hacer_propio" JSONB NOT NULL DEFAULT '[]';
DROP TABLE "public"."sql_aplicado";                                     -- NO es deriva (SCRUM-2005)
CREATE TABLE "parte_tramos" (
    "id" SERIAL NOT NULL,
    "merchant_id" INTEGER NOT NULL,
    "parte_id" INTEGER NOT NULL,
    "inicio" TIMESTAMPTZ(6),
    "fin" TIMESTAMPTZ(6),
    "minutos" INTEGER,
    "origen" TEXT NOT NULL,
    "creado_por" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "parte_tramos_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "parte_tramos_merchant_parte" ON "parte_tramos"("merchant_id", "parte_id");
CREATE INDEX "customers_merchant_id_import_lote_idx" ON "customers"("merchant_id", "import_lote");
CREATE UNIQUE INDEX "customers_merchant_id_numero_key" ON "customers"("merchant_id", "numero");
CREATE INDEX "expenses_merchant_id_job_id_idx" ON "expenses"("merchant_id", "job_id");
CREATE INDEX "expenses_merchant_id_invoice_id_idx" ON "expenses"("merchant_id", "invoice_id");
```

**Datos de dev, para el UNIQUE y los NOT NULL DEFAULT:**

- **UNIQUE (merchant_id, numero):** la columna `numero` **no existe** en dev. Se crea en la misma tanda, toda a NULL, así que el UNIQUE **no puede fallar** al crearse.
  - Población: `customers` tiene 29 filas de 7 merchants. Control positivo: la consulta de repetidos ve 3 merchants con varias filas.
  - El riesgo no es el índice. Son los 29 clientes, que se quedan sin número hasta que pase el **relleno** de SCRUM-1906, que vive en su ticket (c.23090, según `docs/master/SCRUM-1906.md`) y no en `docs/sql/`. El relleno tiene que dejar `next_customer_number = max(numero)+1` en cada merchant. Si no, el siguiente alta choca con el UNIQUE.
- **NOT NULL DEFAULT** (`merchants.next_customer_number`: 7 filas · `partes_trabajo.que_hay_que_hacer_propio`: 0 filas): con un default constante, Postgres (aquí 18.7) rellena las filas que ya hay. **No puede fallar por datos**, y desde PG 11 no reescribe la tabla.
- `customers_company_id_idx` **sí está** en dev, y el índice compuesto que sobra en staging **no**. Dev cuadra con main en ese punto.
- 🔴 **HALLAZGO DE PASO:** `customers.campos_extra` **NO existe en dev**, aunque esta misma ficha (y el ticket) decían que el ALTER de SCRUM-1942 estaba «en las tres bases».
  - Medido con `information_schema.columns`. La consulta pedía esa columna por su nombre y la devolvió en staging, así que la consulta la ve cuando existe.
  - Hoy main no la declara, así que no sale en el diff. Pero el PR ③ de SCRUM-1942 **romperá dev** si entra sin ese ALTER.
  - Se le pasa al orquestador para la gente de SCRUM-1942. Es MI LECTURA que la «tercera base» de aquel registro no es yaqu_dev_javier: no lo he comprobado.

## 4 · El índice que sobra: `customers_merchant_id_company_id_idx (merchant_id, company_id)`

Arqueología (subagente, solo lectura, con controles positivos):

- **Nunca estuvo en el schema.** `git log --all -S/-G "@@index([merchantId, companyId])" -- prisma/schema.prisma` → 0 commits. Control positivo: `-S "@@index([companyId])"` sí ve `c6fc3fec773177783a5f111252c5b6162f1a5437` (SCRUM-576, 7-sep-2026), que es un alta y no un cambio.
- **Ningún `.sql` del repo lo crea.** El literal solo sale en notas: `docs/MIGRATIONS_PENDING.md` (líneas 2622–2647 y 3319), `docs/master/SCRUM-1876.md:131` y `docs/master/SCRUM-2005.md:95`. El único `.sql` con índice sobre `company_id` es `docs/sql/scrum-576-customers-company-id.sql`, que crea `customers_company_id_idx`.
- **Ya estaba medido el 29-sep-2026** (`MIGRATIONS_PENDING.md`, entrada SCRUM-576):

  | índice | dev | staging | producción |
  |---|---|---|---|
  | `customers_company_id_idx` (el del repo) | existe | NO | NO |
  | `customers_merchant_id_company_id_idx` (el compuesto) | NO | existe | existe |

  La columna de producción la midió el fundador en la consola de Railway. **Quién creó el índice compuesto, y cuándo, sigue sin saberse.** No se deduce: se pregunta.
- **Hoy (10-dic)**, staging y dev siguen exactamente igual que el 29-sep en esto.

**Lo que hay que decidir (fundador; STOP porque una de las salidas borra):**

| opción | qué se hace | aditivo | riesgo |
|---|---|---|---|
| **A** · la base manda | Se cambia el schema a `@@index([merchantId, companyId])`. Así queda declarado el compuesto que ya tienen staging y producción. | Sí en staging y en prod: cero DDL. En dev hace falta `CREATE INDEX` del compuesto, y su `customers_company_id_idx` quedaría sobrante (borrarlo en dev = decisión de Javier). | Mínimo. Toda consulta filtra por `merchant_id` (regla dura 2), así que el compuesto es el que sirve. Hay que tocar `schema.prisma`, que es de S1/el dueño del model, y lleva ALTER previo en dev. |
| **B** · el repo manda | `CREATE INDEX customers_company_id_idx` en staging y en prod (aditivo, ya). El compuesto se queda hasta que se decida borrarlo. | El CREATE sí. El `DROP` del compuesto no. | Dos índices sobre `company_id` mientras convivan. Coste de escritura pequeño (38 filas en staging). `assertSchemaSinDeriva` / el preview seguirán viendo el DROP hasta que se borre. |
| **C** · no hacer nada | — | — | La deriva sigue saliendo en cada preview como «sentencia ajena». Ruido en cada aplicación. |

**MI RECOMENDACIÓN: A.**
1. Es la única que deja staging y producción sin DDL.
2. Declara el índice que de verdad sirve a consultas multi-tenant.
3. Convierte la deriva de dos bases en la de una sola (dev, la de Javier), que se resuelve con un CREATE aditivo.

Si el fundador prefiere B, el `CREATE INDEX` es aditivo y puede ir ya. El `DROP` del compuesto queda para cuando él lo firme.

## 5 · Producción: la consulta preparada (SOLO LECTURA, para quien tenga acceso)

Se pega entera en la consola de Railway de producción. Abre una transacción `READ ONLY` y la cierra con `ROLLBACK`: aunque alguien añadiera un `ALTER` dentro, Postgres lo rechaza.

```sql
BEGIN TRANSACTION READ ONLY;
SELECT current_database() AS base, current_setting('server_version') AS pg;
-- (1) presencia de cada objeto de la deriva. Control positivo: las dos primeras filas TIENEN que dar true.
SELECT o.tipo, o.nombre,
       CASE o.tipo
         WHEN 'indice'  THEN to_regclass('public.' || o.nombre) IS NOT NULL
         WHEN 'tabla'   THEN to_regclass('public.' || o.nombre) IS NOT NULL
         WHEN 'columna' THEN EXISTS (SELECT 1 FROM information_schema.columns c
                                     WHERE c.table_schema='public'
                                       AND c.table_name = split_part(o.nombre,'.',1)
                                       AND c.column_name = split_part(o.nombre,'.',2))
       END AS existe
FROM (VALUES
  ('indice','customers_pkey'),                        -- control positivo
  ('columna','customers.id'),                         -- control positivo
  ('indice','customers_merchant_id_company_id_idx'),
  ('indice','customers_company_id_idx'),
  ('indice','customers_merchant_id_numero_key'),
  ('indice','customers_merchant_id_import_lote_idx'),
  ('indice','parte_tramos_merchant_parte'),
  ('indice','expenses_merchant_id_job_id_idx'),
  ('indice','expenses_merchant_id_invoice_id_idx'),
  ('columna','attachments.texto'),
  ('columna','customers.import_lote'),
  ('columna','customers.numero'),
  ('columna','customers.campos_extra'),
  ('columna','expenses.invoice_id'),
  ('columna','expenses.job_id'),
  ('columna','merchants.next_customer_number'),
  ('columna','partes_trabajo.que_hay_que_hacer_propio'),
  ('tabla','parte_tramos'),
  ('tabla','sql_aplicado'),
  ('tabla','consultoria_solicitudes')
) AS o(tipo, nombre);
-- (2) todos los índices de customers, con su definición
SELECT indexname, indexdef FROM pg_indexes WHERE schemaname='public' AND tablename='customers' ORDER BY 1;
ROLLBACK;

-- (3) SOLO si en (1) customers.numero = true (si no existe, esta consulta da error y no pasa nada):
BEGIN TRANSACTION READ ONLY;
SELECT count(*) AS filas, count(numero) AS con_numero, count(*)-count(numero) AS nulos FROM customers;
SELECT count(*) AS grupos_duplicados FROM (SELECT merchant_id, numero FROM customers
  WHERE numero IS NOT NULL GROUP BY 1,2 HAVING count(*) > 1) d;                       -- tiene que dar 0
SELECT count(*) AS grupos_merchant_repetido FROM (SELECT merchant_id FROM customers
  GROUP BY 1 HAVING count(*) > 1) x;                                                 -- control positivo: > 0
ROLLBACK;
```

Con su resultado se rellena la columna «prod» de §6. **No incluye nada de merchant 47:** son recuentos agregados, sin filas.

## 6 · Propuesta: qué ALTER aditivos faltan, por base y en qué orden

| # | sentencia (DDL literal del preview) | staging | dev | prod | riesgo |
|---|---|---|---|---|---|
| 1 | `CREATE UNIQUE INDEX "customers_merchant_id_numero_key" ON "customers"("merchant_id","numero")` | **falta** · 0 duplicados | falta (tras 4) | ¿? (§5) | Puede fallar si hay duplicados. En staging son 0, medido. Bloquea escrituras en `customers` mientras se construye (38/29 filas: milisegundos). |
| 2 | `CREATE INDEX "customers_company_id_idx" ON "customers"("company_id")` | falta **solo si opción B** | ya está | NO estaba el 29-sep | Ninguno por datos. Depende de §4. |
| 3 | `ALTER TABLE "attachments" ADD COLUMN "texto" TEXT` | ya está | falta | ¿? | Ninguno (nullable). |
| 4 | `ALTER TABLE "customers" ADD COLUMN "import_lote" TEXT, ADD COLUMN "numero" INTEGER` | ya está | falta | ¿? | Ninguno (nullable). Después hace falta el relleno de SCRUM-1906 (c.23090). |
| 5 | `ALTER TABLE "expenses" ADD COLUMN "invoice_id" INTEGER, ADD COLUMN "job_id" INTEGER` | ya está | falta | ¿? | Ninguno (nullable, sin FK en el DDL). |
| 6 | `ALTER TABLE "merchants" ADD COLUMN "next_customer_number" INTEGER NOT NULL DEFAULT 1` | ya está | falta | ¿? | No falla por datos (default constante). Con el relleno de 1906, el contador queda en max+1. |
| 7 | `ALTER TABLE "partes_trabajo" ADD COLUMN "que_hay_que_hacer_propio" JSONB NOT NULL DEFAULT '[]'` | ya está | falta (0 filas) | ¿? | Ninguno. |
| 8 | `CREATE TABLE "parte_tramos" (…)` + `CREATE INDEX "parte_tramos_merchant_parte"` | ya está | falta | ¿? | Ninguno (tabla nueva). |
| 9 | `CREATE INDEX "customers_merchant_id_import_lote_idx"` · `"expenses_merchant_id_job_id_idx"` · `"expenses_merchant_id_invoice_id_idx"` | ya están | faltan (tras 4 y 5) | ¿? | Ninguno. |

**Orden:**

- **Staging:** el 1, en un `.sql` propio por `aplicar-sql-aditivo.mjs --base staging` (ensayo → `--go`). Si el fundador elige B en §4, también el 2.
- **Dev, con el OK de Javier:** el orden del preview, en una sola transacción: 3 → 4 → 5 → 6 → 7 → 8 → índices de 9 → 1. Después, el relleno de 1906, y una segunda pasada que debe dar «nada que aplicar».
  - Lo de dev SOLO puede ir por `aplicar-sql-aditivo.mjs` si su filtro estricto admite estas formas.
    - **Leído, no corrido:** `ADD COLUMN`, `CREATE [UNIQUE] INDEX` y `CREATE TABLE … ( … )` están en su lista (`scripts/_filtro-sql-aditivo.mjs:47-50`).
    - **Lo dirá el ensayo:** si acepta el `SERIAL` y el `CONSTRAINT … PRIMARY KEY` de dentro del `CREATE TABLE`, y los `ALTER` con dos `ADD COLUMN`. Estos se pueden partir en un `ALTER` por columna.
    - Si el filtro no admite algo, se para y se dice: no se amplía el filtro de paso.
- **Producción:** cuando haya resultado de §5. Lo aplica el fundador o la fase 2 de SCRUM-2005, cuando esté encendida.
- **Nunca:** el `DROP INDEX` del compuesto (STOP), ni los `DROP` de `campos_extra` y `sql_aplicado`. Esos dos desaparecen solos cuando entren los PR ③ de SCRUM-1942 y scrum-2005c.

## 7 · Lo que NO cubre

- **Producción:** no medida (sin llave en ningún árbol). La consulta está en §5.
- **Origen del índice compuesto:** desconocido (quién y cuándo). No sale del repo; se pregunta.
- **El relleno de SCRUM-1906:** no lo he leído en el ticket (c.23090); solo lo cito.
- **SCRUM-1906 no tiene entrada en `docs/MIGRATIONS_PENDING.md`** (grep «1906» → 0). Se le pasa al orquestador; no es de este carril escribirla.

## Apéndice A · El medidor (corrido tal cual; vivía en el tmp del job, fuera del árbol)

Tiene tres partes:

- **Destino:** se cargan las piezas de la casa desde `W = C:/yaqu-wt/s5-10dic-2005`. Se usa la clave `DATABASE_URL_STAGING` o `_DEV`, nunca impresa. Pasa por `exigirDestinoCorrecto` y `comprobarCredencialDeProduccion` (418), por `parseBDSegura` (nombre de base) y, en staging, por `assertSafeStagingUrl`. Después, `current_database()`, y en staging el turno con `adquirirLock`/`soltarLock`.
- **① Preview:** `previewMigracion({ ejecutor, schema })` con el CLI local de W, `DATABASE_URL` puesto SOLO en el entorno del hijo y `--schema` = el de main. Imprime el control positivo, y el SQL pasado por `redactarSecretos` va a un fichero.
- **③ Datos:** `$transaction` con `SET TRANSACTION READ ONLY`. Estas consultas:
  - columnas en `information_schema` y `pg_indexes` de customers;
  - recuentos de filas;
  - nulos de `numero`, duplicados de `(merchant_id, numero)` y contador atrasado;
  - control positivo: duplicados de `merchant_id`.

Uso: `node medir-2011.mjs --base dev|staging --schema <main>/prisma/schema.prisma --out <diff.sql>`, con `YAQU_ENV_FILE` apuntando al fichero de claves del equipo.

```js
// SCRUM-2011 · medidor de SOLO LECTURA (tmp, fuera del repo). Reutiliza las piezas de la casa
// del worktree W (mismos ficheros que origin/main) y compara la base con el schema de main.
// Uso: node medir-2011.mjs --base dev|staging --schema <schema.prisma> --out <fichero.sql>
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const W = 'C:/yaqu-wt/s5-10dic-2005';
const imp = (f) => import(pathToFileURL(path.join(W, 'scripts', f)).href);
const { cargarEnvDelEquipo } = await imp('_cargar-env.mjs');
const { describirBD, parseBDSegura, redactarSecretos, assertSafeStagingUrl } = await imp('_db-guard.mjs');
const { exigirDestinoCorrecto, comprobarCredencialDeProduccion, OK } = await imp('_clave-vs-destino.mjs');
const { previewMigracion, rutaCliLocal } = await imp('preview-migracion.mjs');
const { spawnSync } = await import('node:child_process');

const args = process.argv.slice(2);
const op = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null; };
const BASES = { dev: { clave: 'DATABASE_URL_DEV', base: 'yaqu_dev_javier' }, staging: { clave: 'DATABASE_URL_STAGING', base: 'railway' } };
const nombre = op('base');
if (!BASES[nombre]) { console.error('--base dev|staging'); process.exit(2); }
const schema = path.resolve(op('schema'));
const out = op('out');
const { clave, base: esperada } = BASES[nombre];

cargarEnvDelEquipo();
const url = process.env[clave];
if (!url) { console.error(`no hay ${clave} (no se imprime nada)`); process.exit(2); }
exigirDestinoCorrecto(clave, url, path.basename(W));
const r418 = comprobarCredencialDeProduccion(clave, url, path.basename(W));
if (r418.veredicto !== OK) { console.error('SCRUM-418 no aprueba: ' + r418.mensaje); process.exit(2); }
const bd = parseBDSegura(url);
if (!bd || bd.base !== esperada) { console.error(`apunta a ${bd?.base}`); process.exit(2); }
if (nombre === 'staging') { const c = assertSafeStagingUrl(url, process.env.DATABASE_URL); if (!c.safe) { console.error('staging no segura: ' + c.reason); process.exit(2); } }
console.log(`destino: ${describirBD(url)} · schema ${schema}`);

const req = createRequire(path.join(W, 'package.json'));
const { PrismaClient } = req('@prisma/client');
const cli = new PrismaClient({ datasourceUrl: url });
let lock = null; let codigo = 1;
try {
  const [{ db, ver }] = await cli.$queryRawUnsafe("SELECT current_database() AS db, current_setting('server_version') AS ver");
  console.log(`current_database() = ${db} · postgres ${ver}`);
  if (db !== esperada) throw new Error(`servidor dice ${db}`);
  if (nombre === 'staging') {
    const { adquirirLock, TTL_POR_DEFECTO_MS } = await imp('_staging-lock.mjs');
    const { dueñoActual } = await imp('_identidad-sesion.mjs');
    const dueño = dueñoActual(); const fin = Date.now() + 10 * 60 * 1000;
    const r = await adquirirLock(cli, { dueño, ttlMs: TTL_POR_DEFECTO_MS, tipo: 'suelto', ref: 'scrum-2011-medir', finPrevistoMs: fin, señalAntesDeMs: fin });
    if (!r.ok) throw new Error(`turno: ${r.motivo}${r.lock ? ' de ' + r.lock.dueño : ''}`);
    lock = { marca: r.marca, dueño, adoptado: r.adoptado };
    console.log(`turno de staging ${r.adoptado ? 'adoptado' : 'tomado'} por ${dueño}`);
  }

  // ① PREVIEW base → schema de main, con el control positivo de la casa
  const bin = rutaCliLocal(W);
  const ejecutor = (a) => { const r = spawnSync(process.execPath, [bin, ...a], { cwd: W, encoding: 'utf8', env: { ...process.env, DATABASE_URL: url } }); return { ok: r.status === 0, salida: r.stdout || '', error: redactarSecretos((r.stderr || '').trim()) }; };
  const p = previewMigracion({ ejecutor, schema });
  console.log(`\n── ① PREVIEW · clase=${p.clase} · control positivo: ${JSON.stringify(p.control)}`);
  const sqlDiff = redactarSecretos(p.sql || '');
  if (out) fs.writeFileSync(out, sqlDiff, 'utf8');
  const sentencias = sqlDiff.match(/^(ALTER|CREATE|DROP)\b[^;]*;/gms) || [];
  console.log(`   diff: ${sentencias.length} sentencias (${sentencias.filter((s) => /^DROP|DROP COLUMN/m.test(s)).length} con DROP) · ${sqlDiff.length} B → ${out}`);

  // ③ DATOS, en una transacción READ ONLY
  const q = async (s) => cli.$queryRawUnsafe(s);
  const ro = await cli.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY');
    const t = (s) => tx.$queryRawUnsafe(s);
    const cols = await t("SELECT table_name, column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_schema='public' AND ((table_name='customers' AND column_name IN ('numero','company_id','import_lote','campos_extra')) OR (table_name='merchants' AND column_name='next_customer_number') OR (table_name='partes_trabajo' AND column_name='que_hay_que_hacer_propio')) ORDER BY 1,2");
    const idx = await t("SELECT indexname, indexdef FROM pg_indexes WHERE schemaname='public' AND tablename='customers' ORDER BY 1");
    const has = (tb, c) => cols.some((x) => x.table_name === tb && x.column_name === c);
    const res = { cols, idx };
    res.customers = (await t('SELECT count(*)::int AS filas, count(DISTINCT merchant_id)::int AS merchants FROM customers'))[0];
    res.merchants = (await t('SELECT count(*)::int AS filas FROM merchants'))[0];
    res.partes = (await t('SELECT count(*)::int AS filas FROM partes_trabajo'))[0];
    if (has('customers', 'numero')) {
      res.numero = (await t('SELECT count(*)::int AS total, count(numero)::int AS con_numero, (count(*)-count(numero))::int AS nulos FROM customers'))[0];
      res.dups = (await t('SELECT count(*)::int AS grupos, coalesce(sum(n),0)::int AS filas FROM (SELECT merchant_id, numero, count(*) AS n FROM customers WHERE numero IS NOT NULL GROUP BY 1,2 HAVING count(*)>1) d'))[0];
      res.dupsMuestra = await t('SELECT merchant_id, numero, count(*)::int AS n FROM customers WHERE numero IS NOT NULL GROUP BY 1,2 HAVING count(*)>1 ORDER BY n DESC LIMIT 5');
      if (has('merchants', 'next_customer_number')) {
        res.contador = (await t('SELECT count(*)::int AS merchants_con_contador_atrasado FROM merchants m JOIN (SELECT merchant_id, max(numero) AS mx FROM customers GROUP BY 1) c ON c.merchant_id=m.id WHERE c.mx IS NOT NULL AND m.next_customer_number <= c.mx'))[0];
      }
    } else res.numero = 'la columna customers.numero NO existe';
    if (has('customers', 'company_id')) res.companyNulos = (await t('SELECT (count(*)-count(company_id))::int AS nulos, count(company_id)::int AS con_valor FROM customers'))[0];
    // control positivo de la consulta de duplicados: sobre una columna que SÍ se repite por merchant
    res.controlDup = (await t('SELECT count(*)::int AS grupos_repetidos_merchant_id FROM (SELECT merchant_id FROM customers GROUP BY 1 HAVING count(*)>1) x'))[0];
    return res;
  });
  console.log('\n── ③ DATOS (transacción READ ONLY) ──');
  console.log(JSON.stringify(ro, null, 1));
  codigo = 0;
} catch (e) {
  console.error('🔴 ' + redactarSecretos(String(e.message)));
} finally {
  if (lock && !lock.adoptado) {
    const { soltarLock } = await imp('_staging-lock.mjs');
    const r = await soltarLock(cli, { marcaPropia: lock.marca, dueño: lock.dueño }).catch((e) => ({ soltado: false, motivo: e.message }));
    console.log(r.soltado ? 'turno de staging SOLTADO' : `⚠️ turno NO soltado (${r.motivo})`);
  }
  await cli.$disconnect().catch(() => {});
}
process.exit(codigo);
```

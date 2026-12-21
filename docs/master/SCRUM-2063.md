# SCRUM-2063 · Lista de espera: el cliente ve su fecha aproximada, sube fotos y marca urgencia

## Paso ① · la decisión de esquema y el DDL (S4) · rama `scrum-2063-decision-de-esquema`

**Medido contra:** `origin/main` = `9169a843d73f6ca5a5394080b035fe923278b956` · 2026-12-17T20:38:55Z (cabecera `Date:` de GitHub).

A9: sin fallo que generalice — el único rojo fue esta misma línea, escrita sin su motivo, y la cazó el guard que ya existe (SCRUM-1294).

**Solo documentos.** No hay nada aplicado en ninguna base, y `prisma/schema.prisma` no va en este PR: entra en el paso ③, después del ALTER (A5).

**Decisión del fundador:** tarjeta `mejoras-3-decidir`, 14-dic-2026 16:16:55Z. El punto 5 decía «hacen falta 7 campos nuevos en la base de
datos. Solo se añaden, no se borra nada», y contestó «si dale». Especificación: `specs-mejoras-14dic.md`, mejora 3 (archivo del panel).

### Los 7 campos, todos en `quote_requests`

Es la solicitud de presupuesto que ya existe, con fechas. No hay tabla nueva.

| Columna | Tipo | Para qué |
|---|---|---|
| `espera_token` | TEXT, único | La llave de `/espera/:token`, una por solicitud. No sirve la del portal: enseña todo el historial del cliente |
| `visita_desde` | DATE | Primer día de la visita aproximada. La pone el profesional |
| `visita_hasta` | DATE | Último día |
| `visita_actualizada_at` | TIMESTAMPTZ(3) | Cuándo cambió la fecha, para decirlo en la página |
| `urgente` | BOOLEAN | Lo marca el cliente. Vacío = no ha dicho nada |
| `urgente_motivo` | VARCHAR(280) | El porqué, corto, escrito por el cliente |
| `urgente_marcado_at` | TIMESTAMPTZ(3) | Cuándo lo marcó, para ordenar y para el rastro |

- **Todos admiten vacío y no llevan valor por defecto.** Las solicitudes que ya existen quedan igual.
- **Las fechas son DATE, sin hora:** «entre el 12 y el 16» son días, y con hora el huso podría mover uno.
- **`status` no cambia** (`pending | read | done`, cerrado en la Parte L). «En espera» se deduce: tiene fecha o llave, y no está en `done`.

### Lo que NO necesita columna

- **Las fotos:** `attachments` con `entity_type = 'quote_request'`, que ya existe. Por decisión del fundador no caducan ni tienen tope de MB:
  el navegador las convierte y les baja la calidad antes de subirlas.
- **«Solo la fecha» o «fecha y puesto»** (tarjeta `espera-puesto-cola`, 14-dic 16:20:44Z): va en `merchants.flags`, bajo una clave propia con un
  objeto, como la preferencia de «Recomendar» (`src/modules/system/domain/recomendarTrasFirmar.ts`, SCRUM-2062). Sin la clave, solo la fecha.
  No hace falta una octava columna.
- **El puesto:** se cuenta al abrir la página. Guardarlo obligaría a reescribir toda la cola con cada cambio.
- **El índice `(merchant_id, visita_desde)`** que proponía la especificación: fuera. La tarjeta no lo mencionaba, y el que ya existe,
  `(merchant_id, status)`, cubre el filtro de la lista. Si algún día hace falta, se añade.

### El DDL exacto

En `docs/sql/scrum-2063-lista-de-espera.sql`, con sus consultas de comprobación:

```sql
ALTER TABLE "quote_requests" ADD COLUMN     "espera_token" TEXT,
ADD COLUMN     "urgente" BOOLEAN,
ADD COLUMN     "urgente_marcado_at" TIMESTAMPTZ(3),
ADD COLUMN     "urgente_motivo" VARCHAR(280),
ADD COLUMN     "visita_actualizada_at" TIMESTAMPTZ(3),
ADD COLUMN     "visita_desde" DATE,
ADD COLUMN     "visita_hasta" DATE;

CREATE UNIQUE INDEX "quote_requests_espera_token_key" ON "quote_requests"("espera_token");
```

**Lo medido, sin conectar a ninguna base:**
- Sale de `node scripts/preview-migracion.mjs --desde <schema.prisma de origin/main>`. Control positivo: 38 tablas. Veredicto: aditiva.
  Comparando el esquema consigo mismo, «sin cambios».
- El filtro de `aplicar-sql-aditivo.mjs` (`filtrarEstricto`) acepta las 2 sentencias y rechaza un `DROP COLUMN` de control. El cotejo con el
  preview cuadra: no falta ni sobra nada.

### Los campos que llevará `schema.prisma` en el paso ③

La herramienta del paso ② los pide ya: coteja el SQL con el esquema que se le pase en `--schema`. En `model QuoteRequest`:

```prisma
  esperaToken         String?   @unique @map("espera_token")
  visitaDesde         DateTime? @map("visita_desde") @db.Date
  visitaHasta         DateTime? @map("visita_hasta") @db.Date
  visitaActualizadaAt DateTime? @map("visita_actualizada_at") @db.Timestamptz(3)
  urgente             Boolean?  @map("urgente")
  urgenteMotivo       String?   @map("urgente_motivo") @db.VarChar(280)
  urgenteMarcadoAt    DateTime? @map("urgente_marcado_at") @db.Timestamptz(3)
```

### Paso ② · en qué bases y quién

Según A5 de `docs/equipo/00-normas-comunes.md`, las tres son **dev → staging → producción**. Primero el ensayo y después `--go`:

- **dev:** el carril de Javier, con `aplicar-sql-aditivo.mjs --base dev`.
- **staging:** la sesión que traiga el cambio, con `--base staging`.
- **producción:** un PR aparte con el SQL en `docs/sql/despliegue/`. 🔴 Ese directorio lo aplica Railway al desplegar si el interruptor está
  encendido, y SCRUM-2008 recoge que lo está. Por eso este SQL **no** está ahí: mezclar ese fichero es aplicarlo, y pide su sí.
- **La base de tests** (`DATABASE_URL_TESTS`) no está en la lista de A5 ni la admite la herramienta. Si se quiere al día, hay que decir quién.

El paso ③ no se mezcla sin el ② en producción: la lista de solicitudes lee la fila entera, y sin las columnas daría error.

**Resto (A18), para el paso ③:**
1. **Borrar un cliente deja hoy sus fotos de solicitud en la base.** `customerAdmin.ts:723` borra las solicitudes, pero `:737` solo borra los
   adjuntos del cliente (`entityType: 'customer'`). Leído en el código, no reproducido. Ya pasa con las fotos que llegan por el bot, y
   contradice la decisión de que se vayan con él.
2. `GET` y `PATCH /admin/quote-requests` devuelven la fila entera: con el campo nuevo enseñarían la llave del cliente. Hay que elegir campos.
3. Todos los textos de la página y del panel van a firma (regla 39), incluido «Tienes N trabajos delante».
4. Por decidir: si marcar «urgente» cambia el puesto que ve el resto de la cola.
5. Los avisos automáticos por WhatsApp van en otro ticket (plantilla de Meta y tabla J6).

## Paso ③ · esquema con los 7 campos y panel sin la llave de espera (21-dic-2026)

**Medido contra:** `origin/main` = `0ef8883860b6adcced34eaec206d243f569c78b3` · 2026-12-21T01:30:56Z (cabecera `Date:` de GitHub).

A9: comprobación → `tests/scrum461-censo-no-encoge.test.mjs`

El primer empuje de este paso llevaba el esquema con los 7 campos pero NO el censo `docs/sql/deriva-prod.sql` regenerado (error del orquestador al pasar el trabajo de S4 a la rama nueva). Lo cazó el CI y se regeneró con `prisma generate` + `scripts/generar-sql-deriva.mjs` desde un árbol con node_modules propio.

- **Paso ② en producción:** #3754 (`docs/sql/despliegue/0003-scrum-2063-lista-de-espera.sql`) se mergeó como `0ef888386`, y `yaqu.app/version` pasó de `603cde978` a `0ef888386`. Como `aplicar-sql-despliegue.mjs` sale con 1 si para o falla, el Pre-deploy no paró. Con `SQL_AL_DESPLEGAR` en ON (lo confirmó el fundador el 11-dic, tarjeta sql-variable) eso quiere decir «aplicado» o «ya_estaba». La prueba directa de las columnas Y del índice único es el log del Pre-deploy: se le ha pedido al fundador (tarjeta foto-predeploy-2063). La «constancia del ALTER» de este PR mira las COLUMNAS contra producción, pero NO los índices.
- **Este PR:**
  - `prisma/schema.prisma` lleva los 7 campos.
  - `quoteRequests.routes.ts` añade `omit: { esperaToken: true }` en `GET` y `PATCH /admin/quote-requests`, con lo que el punto 2 de arriba queda resuelto. La búsqueda previa del `PATCH` pide solo el id.
  - Test nuevo: `tests/scrum2063-panel-sin-llave-de-espera.test.mjs`. En local, S4 midió 3/3, y por mutación, sin el `omit`, fallan 2.
- **El trabajo:** lo preparó S4. Al pararse por contexto, el orquestador lo pasó sin cambios a esta rama nueva desde `origin/main` (el diff es idéntico: `cmp`).
- **Sin texto de usuario:** la página `/espera` y el panel siguen pendientes de firma (regla 39, punto 3 de arriba). SCRUM-2063 NO se cierra con este PR.
- **Censo de datos personales (SCRUM-1547/497), tras el primer rojo del CI:** las dos columnas de texto nuevas quedan declaradas. `quoteRequest.esperaToken` va a `NO_PERSONALES` como `SECRETO`, porque es una llave aleatoria que genera el sistema. `quoteRequest.urgenteMotivo` va a `SIN_DECIDIR` con su pregunta: es texto libre del cliente final, igual que `job.notes`, y **decide el fundador** si se redacta con la baja del profesional. El trinquete de SCRUM-497 sube de 103 a 104 y lo explica en su mensaje, como hicieron SCRUM-1938 y 2003. La cita `prisma/schema.prisma:2058` de `docs/legal/AUDITORIA_CAMINO_EMISION.md` pasa a la 2067, porque las 9 líneas nuevas de `QuoteRequest` la bajan (SCRUM-525d). En local: 497, 525d, 555, 951d, 1302t, los cinco de árbol entero, 267, 1294 y 2063 dan 314 bien, 1 saltado y 0 fallos; `guards:entrada` sale 0.

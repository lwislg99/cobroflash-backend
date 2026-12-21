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

## Paso ④ · servidor de la lista de espera (S4, 21-dic-2026) · rama `scrum-2063-paso4-servidor`

**Medido contra:** `origin/main` = `7245127dbb4df1e5b87fef3124bc7b43a449cc09` · 2026-12-21T03:24:39Z (cabecera `Date:` de GitHub).

A9: comprobación → `tests/scrum757-la-declaracion-que-nadie-lee.test.mjs`

El fallo propio: escribí el catálogo de mutaciones con `fichero: PUB` (una constante) y el meta-guard lee por AST solo literales, así que de 15 declaraciones leía 1. Lo cacé al contar las anclas antes de mutar, y el test de SCRUM-757 («el ÁRBOL REAL … CERO ilegibles») lo habría puesto rojo en el CI. Van con la ruta literal. Otros dos míos que cazaron guards que ya existían, y se arreglaron en el código: los teléfonos de la prueba estaban en rango de móvil real (SCRUM-262; ahora `+34 010…`, el rango imposible), y la fecha solo-admin era un `if (req.userRole !== 'admin')` a mano (SCRUM-164; ahora es un gate por campo).

**Lo que este PR declara en los censos de la casa, y por qué** (ninguno se relaja: cada entrada nombra la pieza):

- `src/core/http/roleCapabilities.ts` · `adminOnlyQuoteRequestField` y su línea en `FIELD_LEVEL_ROLE_GATES` (SCRUM-164). El 403 lleva ahora `field`, como los demás gates por campo.
- `tests/scrum243-tenencia-lectura.test.mjs` · **47 → 48, una DECISIÓN**: `esperaPublic.routes.ts` (×1). Es la búsqueda por `esperaToken`, la misma categoría que las rutas públicas por token opaco del censo (`/albaran`, `/recibo`, `/pay`): no hay merchant a mano. Las otras lecturas del fichero filtran por el `merchantId` de la fila, y la de la foto por posición lo pasa ahora a la vista (antes iba por un ayudante que el censo no resolvía).
- `scripts/_sin-consumir-declarados.json` · las 6 rutas nuevas y los 2 campos del `PATCH`, carril S4 y SCRUM-2063. Los consume el PR de la pantalla, que los mueve a `retiradas`.
- `tests/_expresiones-de-texto.json` · `/^[0-9a-f]{32}$/` de `listaDeEspera.ts`, clase `maquina` (SCRUM-1325).
- `tests/_huerfanos-declarados.mjs` · `ordenDeEspera`, `diaISO` y `URGENTE_MOTIVO_MAX` como `PIEZA_INTERNA_EXPORTADA` (SCRUM-411): corren dentro de su módulo y se exportan para que el test fije la regla.
- `tests/scrum761-sembrador-columnas-derivadas.test.mjs` · el hueco `quoteRequest.esperaToken` de `scripts/seed-video.mjs`, con su camino de curación comprobable, `asegurarLlaveDeEspera` (`src/modules/quoteRequests/domain/llaveDeEspera.ts`). Es la misma forma que `customer.portalToken` y `ensurePortalToken`: las solicitudes del sembrador imitan las del portal, que nacen sin llave por el camino real.
- SCRUM-860, sin declarar nada: las lecturas de la lista y del alta van con `select` campo a campo (`FILA_DE_LA_LISTA`) en vez de `omit`, y el suelo baja de 102 a 101.

**Fuera de este cambio:** en la tanda completa por lotes (2046 ficheros), el único rojo restante es `SCRUM-351 · CONTROL NEGATIVO`. Es del entorno de esta máquina: no puede resolver los `node_modules` de OTROS árboles (`C:\yaqu-wt\s5-11dic-h6-punta`, `.claude\worktrees\a20-…`).

**Textos:** firmados por el orquestador por delegación del fundador, SCRUM-1656 comentario 23793 (`docs/microcopy/2026-12-21-SCRUM-2063-lista-de-espera.md`). Este PR pinta solo los rechazos de `/espera` (P14, P15, P16, P25, P27, P28 y P29), y esos van en cita. El resto (la página y el panel) sigue en tabla, firmado y sin aplicar, hasta el PR de la pantalla.

**Lo que hace:**

- `POST /admin/quote-requests` («Apuntar en espera», **solo admin**). Reutiliza al cliente por su móvil, mirando `phone` y `mobile` de SU comercio. Si no hay, lo da de alta con el alta de siempre (`createCustomer`, con la casilla J3 `waOptOut`). La solicitud nace en `pending` (Parte L, sin estados nuevos) y con su llave de espera, que NO sale en la respuesta. Al apuntar no se anota «fecha actualizada»: no ha cambiado.
- `PATCH /admin/quote-requests/:id` acepta `visitaDesde`/`visitaHasta` (`YYYY-MM-DD`, las dos o ninguna; `null`/`null` es «aún sin fecha»). Solo el admin puede tocar la fecha: si lo intenta un técnico, recibe 403 con `field` (gate por campo, SCRUM-164). El técnico sigue marcando la solicitud como gestionada. `visitaActualizadaAt` se mueve solo si la ventana CAMBIA.
- `POST /admin/quote-requests/:id/enlace-espera` (**solo admin**) devuelve `{ url }` y nada más. A las solicitudes del bot o del portal les pone la llave la primera vez y después no la cambia, con `esperaToken: null` en el `WHERE` de la escritura, como `ensurePortalToken` (SCRUM-793).
- «Pendientes» sale con las urgentes primero, luego por fecha aproximada (sin fecha al final) y luego por antigüedad. Son dos consultas, porque `urgente = false` y `null` cuentan igual. «Todas» y «Completadas» siguen igual (firma, punto 3).
- `/espera/:token` (público, por la llave de la solicitud, con su propio parser de 8 MB):
  - `GET datos` enseña solo lo suyo: sin precios, sin puesto, sin nombre ni teléfono del cliente, sin ids y `no-store`.
  - `GET fotos/:n` sirve la foto por POSICIÓN, nunca por id de adjunto, con `nosniff`.
  - `POST fotos` admite solo imagen, comprobada por los primeros bytes y no por el mime declarado. Tiene un techo técnico de 5 MB, la repetida no cuenta, y el tope es de 10 contando las del bot.
  - `POST urgente` admite un motivo de 280 caracteres como mucho; al desmarcar, el motivo se borra.
  - Cada ruta tiene su límite por IP: 60 por minuto en lectura y 20 en escritura.
  - Una llave inexistente y una mal formada dan el mismo 404, y la mal formada no llega a la base.
  - Declarado en `publicAccessDeclarations.ts`.
- **YaQu no envía nada:** ni WhatsApp, ni correo, ni plantilla, ni J6. El test lo comprueba en la bandeja de pruebas y en el fuente.

**Prueba:** `tests/scrum2063-lista-de-espera-servidor.test.mjs`, 21 tests. Usa un doble con estado, así que lo que escribe una ruta lo lee la siguiente.

- **Rojo antes:** sin el código, el fichero no carga (`Cannot find module …/esperaPublic.routes.js`): 1 de 1 en rojo.
- **Verde:** 21 de 21 junto al test del paso ③ (24 de 24).
- **Por mutación:** van declaradas 15 en `MUTACIONES_QUE_ME_TUMBAN` y las 15 tumban su test, con la base en verde y el árbol restaurado byte a byte. Una por defecto:
  - la llave mal formada consulta la base;
  - `datos` devuelve la fila entera;
  - se acepta un falso JPEG;
  - el tope deja pasar la undécima;
  - se cuenta el audio del bot como foto;
  - se quita el límite de escritura;
  - `POST` sin `requireRole`;
  - el técnico pone fecha;
  - «actualizada» se mueve sin cambiar la fecha;
  - el `PATCH` sin el 404 de otro comercio;
  - el enlace pisa la llave ya dada;
  - «Pendientes» sin `merchantId`;
  - el orden de las fechas al revés;
  - 281 caracteres de motivo;
  - se busca al cliente fuera de su comercio.

**Avisos para quien venga detrás:**

- **A18 punto 1 EMPEORA (STOP del fundador, no se arregla aquí):** borrar un cliente sigue sin borrar los adjuntos de sus solicitudes, y ahora el cliente puede subir hasta 10 fotos por solicitud. Este PR aumenta las fotos que se quedan huérfanas al borrar.
- **Sin aviso RGPD en la página:** pendiente del fundador (tarjeta `rgpd-pagina-espera-21dic`). La página no se publica hasta su respuesta. El PR de la pantalla irá sin auto-merge: se lo quita el orquestador.
- **Hallazgo (sin tocar, firma punto 6):** el subtítulo de Solicitudes («Peticiones enviadas por clientes desde su portal.») y su vacío ya no son del todo ciertos: las solicitudes llegan también del bot y a mano.
- **Hallazgo, hueco de un helper compartido:** `formasBuscables('600000001')` no da `+34600000001`, que es como queda guardado un móvil que se escribió con su «+» (el doble de la prueba lo reproduce con el cliente 1). Lo usan el aviso de duplicados del alta (`customersAdmin.routes.ts:96`) y los dos importadores, así que un `600000001` no encuentra a ese cliente. Aquí se añade la forma con «+» en `clienteParaEspera.ts`, sin tocar el helper. Arreglarlo para todos es otro ticket.
- **El puesto en la cola** («fecha y puesto»): SCRUM-2111.
- **Sin evento en la ficha 360 del cliente** al apuntar o al cambiar la fecha: necesitaría texto nuevo.

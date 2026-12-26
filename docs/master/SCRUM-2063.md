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

## Paso ④ · pantalla de la lista de espera (S4, 21-dic-2026) · rama `scrum-2063-paso4-pantalla`

**Medido contra:** `origin/main` = `ed64216773325770e1834f2420849260d2c0716d` · 2026-12-21T05:00:57Z (cabecera `Date:` de GitHub).

A9: comprobación → `tests/scrum1387-banco-nuevo-va-al-catalogo.test.mjs`

El fallo propio: corrí las mutaciones del guard de navegador con un guion mío, y ese guion cambiaba el `.ts` pero no escribía el `.js` de `dist/` (es lo que el guard sirve). Dos mutaciones que sí caían salieron «no cae»: el instrumento era CIEGO, no daba un veredicto. Lo vi porque no caía ni la evidente (`k=1`), y lo arreglé. Después dejé el guion en evidencias y lo cazó SCRUM-1387, porque un banco de mutación nuevo con lista propia no entra. El guion se ha retirado. Las tres mutaciones viven ahora en `MUTACIONES_QUE_ME_TUMBAN` del propio guard, y las juzga el meta-guard de la casa, que escribe el `dist/` del `.ts` (SCRUM-763) y juzga por código de salida (SCRUM-1798c). Es el primer guard de navegador que declara en ese catálogo. Cicatriz en `docs/equipo/cicatrices/S4.md`.

**Skill UI:** cargada (`yaqu-premium-ui`, antes de tocar `public/` y la página). AB6: tokens de `DESIGN.md` (y `--input-border` de `public/tokens.css`), un solo verde grande por pantalla, objetivos de 44 px medidos en navegador a 390, foco visible, `prefers-reduced-motion`, negocio sin logo (inicial) y sin WhatsApp (sin botón), ni un `style=` en línea. **Microcopy:** solo P1-P61 de `docs/microcopy/2026-12-21-SCRUM-2063-lista-de-espera.md`, firmados por el orquestador por delegación del fundador (SCRUM-1656 c.23793); la ficha pasa entera a cita (firmada y aplicada), y el guard de SCRUM-514 la encuentra en el código.

Mutaciones: catálogo → `tests/scrum2063-lista-de-espera-pantalla.test.mjs`
Mutaciones: catálogo → `scripts/guard-lista-de-espera.mjs`

**Lo que hace:**

- **`GET /espera/:token`** pinta la página del servidor (P1-P13, P17-P24, P26 y P27), con `no-store`, `noindex` y `referrer: no-referrer`. Una llave ajena y una mal formada dan la misma página de «no disponible» (P29). La página carga dos recursos constantes y con huella: `/espera/js/espera.js` y `/espera/css/espera.css`, `immutable` si la huella cuadra (CSP `script-src 'self'`). El guion no lleva ni textos ni `innerHTML`: los textos llegan en un bloque de datos JSON.
- **Fotos:** el navegador reduce cada foto con un lienzo a 1600 px de lado largo, en JPEG 0,85 (nunca la agranda), y la manda a `POST fotos`. Las miniaturas van por POSICIÓN. Con 10, «Añadir fotos» se deshabilita y aparece P15. Lo que se elige mientras otra foto se está subiendo espera su turno: no se pierde (antes de la cola se perdía; ver rojo antes).
- **Urgencia:** un interruptor (`role=switch`) abre el motivo, «Guardar» manda `{urgente, motivo}`, y la página enseña P24 o el mensaje del servidor.
- **«Escribir a {Negocio}»** (P26): un enlace `wa.me` con los dígitos del negocio, solo si el negocio tiene WhatsApp. No lleva texto escrito.
- **Pie:** hueco `#espera-pie` VACÍO. El aviso RGPD está pendiente del fundador (tarjeta `rgpd-pagina-espera-21dic`) y no se escribe nada.
- **Panel de Solicitudes (P30-P61):**
  - «+ Apuntar en espera» con su modal (solo admin), que valida con P43-P47.
  - En la tarjeta: urgente y su motivo, 📷 fotos, visita y días esperando.
  - «Poner fecha» / «Cambiar fecha» (solo admin; «Aún sin fecha» manda `null`/`null`).
  - «Mandar enlace por mi WhatsApp»: abre `wa.me` al número del cliente con P61 escrito, y lo envía la persona.
  - «Copiar enlace» (P60) si el cliente no tiene número.
  - YaQu no envía nada.
- `/admin/me` devuelve `merchantNegocio` (`legalName` o `name`), el mismo `{Negocio}` que ve el cliente en su página, y el panel lo pide una vez.
- `scripts/_sin-consumir-declarados.json`: las 6 rutas y los 2 campos de SCRUM-2063 pasan a `retiradas` (183 declaradas y 98 retiradas; el trinquete de SCRUM-1185 sigue en verde).

**Pruebas:**

- `tests/scrum2063-lista-de-espera-pantalla.test.mjs`, 16 tests, con el código DE VERDAD: las rutas de `dist/`, la vista de `public/` en el banco de vistas y el guion ejecutado en un mini-DOM con lienzo e imagen dobles.
  - **Rojo antes:** 13 de 13 en rojo antes del código (commit `452125555`, `docs/master/evidencias/SCRUM-2063/pantalla-rojo-antes.txt`).
  - **Después:**
    - la cola de fotos: con el guion de `a9d303618`, «la segunda foto sube cuando acaba la primera» cae;
    - el caso «GET /espera/:token devuelve SOLO el HTML…» no puede pasar sin la ruta.
  - **Verde:** 37 de 37 junto al test del paso ④ servidor.
  - **Por mutación:** 19 de 19 caen, con la base en verde y el árbol restaurado byte a byte. Están declaradas en `MUTACIONES_QUE_ME_TUMBAN`, todas con `fichero` literal:
    - el mes repetido;
    - la descripción sin escapar;
    - la urgencia en una solicitud cerrada;
    - WhatsApp sin número;
    - `no-store`;
    - la foto sin reducir;
    - la foto agrandada;
    - el orden de la cola;
    - el mensaje del servidor;
    - el filtro de imágenes;
    - el gate de admin;
    - el recuento de fotos;
    - P46;
    - `movil_no_valido`;
    - «Aún sin fecha»;
    - una llave sin forma que llega a la base;
    - `merchantNegocio`;
    - `opener`;
    - `encodeURIComponent`.
- `scripts/guard-lista-de-espera.mjs` (`npm run guard:lista-de-espera`; puppeteer y navegador, fuera de la tanda). Mide la página de `dist/` y el panel de `public/` a 390×844 y 1280×800:
  - A · el JPEG llega a 1600 px como mucho (4000×3000 → 1600×1200; 3000×4000 → 1200×1600; 800×600 se queda igual);
  - B · las miniaturas cargan;
  - C · la urgencia se guarda;
  - D · los objetivos miden 44 px;
  - E · nada desborda;
  - F · hay un solo verde;
  - G, H e I · el panel y su modal.
  - **Contra la base:** no se corrió; su rojo se mide solo por mutación.
  - **Con el código:** sale 0 (tres pasadas seguidas, y otra vez después del merge de main).
  - **Por mutación:** 3 de 3 VIVAS, juzgadas por el meta-guard de la casa (`correr` y `aplicarUna` de `scripts/meta-guard-mutaciones.mjs`), con la base en 0 y el árbol restaurado. Cada una hace salir 1 al guard con la línea de su `cae`:
    - A: la foto sube sin reducir → «tenía que llegar a 1600×1200»;
    - D: «Es urgente» sin 44 px → ««Es urgente» mide»;
    - I: los dos botones del modal en `btn-sm` → ««Cancelar» mide».
  - **I, medido:** con un solo botón en `btn-sm` no cae, porque en la fila flex se estira al más alto. Y mis `min-height:44px` de ≤600 px sobraban (los pone la regla de la casa de ≤768 px), así que se quitaron.
- **Capturas** (datos sintéticos, `@example.com`): `docs/master/evidencias/SCRUM-2063/pantalla/`, la página y el panel × 390 y 1280, tres momentos cada uno (12 PNG).

**Aceptación → dónde se ve (A8):**

| Aceptación | Dónde se ve |
|---|---|
| Página /espera/:token con P1-P29 tal cual | test «la página pinta los textos firmados…», «la ventana…», «atendida (P27)…», «…«no disponible» (P29)»; capturas `pagina-*` |
| La foto se reduce en el navegador a 1600 px JPEG | test «el guion reduce la foto a 1600 px…» y «no AGRANDA»; guard A (bytes reales que llegan al servidor) |
| Miniaturas | guard B; captura `pagina-*-2-con-fotos` |
| Interruptor de urgente con su motivo | test «el guion enseña el mensaje del servidor…»; guard C y D; captura `pagina-*-3-urgente-guardado` |
| «Escribir a {Negocio}» solo con WhatsApp | test «atendida (P27)…» (sin `whatsappPhone` no hay botón); mutación 4 |
| Tope de 10 fotos con P15 | test «atendida (P27)…; con 10 fotos, el botón dice P15» |
| Apuntar en espera con su modal (admin) | tests «Apuntar en espera»…; guard G e I; capturas `panel-*-2/3-modal-apuntar*` |
| Poner / Cambiar fecha (admin) | test ««Poner fecha» / «Cambiar fecha» mandan la ventana por el PATCH» |
| Tarjeta: urgente, fotos, visita, días esperando | test «la tarjeta…»; guard H; captura `panel-*-1-lista` |
| Mandar enlace por mi WhatsApp con P61 / Copiar enlace | test «el enlace: wa.me al número del cliente con P61, o «Copiar enlace» (P60); YaQu no envía» |
| Apuntar, enlace y fecha solo de admin | test «apuntar, la fecha y el enlace son SOLO de admin…»; mutación 11 |
| Pie preparado SIN texto | test de la página: `#espera-pie` vacío y ninguna «privacidad» |
| 6 rutas y 2 campos fuera de `_sin-consumir-declarados.json` | `tests/scrum1185-*` en verde |
| QA a 390 y 1280 | `npm run guard:lista-de-espera` (4 de 4) y las 12 capturas |

**Decisiones mías, que se pueden revisar:**

- `movil_no_valido` enseña P44, el mismo texto que `movil_requerido`.
- Un error que la ficha no recoge se pinta como «Error al actualizar.», el texto que ya usa la vista.
- **MI LECTURA:** P58/P59 eligen el número del cliente con `contactoDelCliente`: el móvil o, si no hay, el teléfono. Si no hay ninguno, «Copiar enlace». La ficha lo dice ahora en la descripción, no en el texto.
- `merchantNegocio` en `/admin/me` no tiene test de servidor propio. Lo cubre la vista, por mutación, con un doble que devuelve `merchantNegocio` distinto de `merchantName`.
- **Lista exacta de la superficie /espera, ampliada:** el test del paso ④ servidor (`tests/scrum2063-lista-de-espera-servidor.test.mjs`, del MISMO ticket y no un guard ajeno) fijaba 4 rutas públicas con `deepEqual`, y ahora son 7: la página y sus dos recursos.
  - La lista sigue EXACTA: no se relaja.
  - Por qué: la página tiene que vivir en `/espera/:token` y toda ruta pública se declara.
  - OK del orquestador (regla 41), en un commit aparte que lo nombra (`09ba06a8c`).
  - El caso que pidió como condición está en el test de pantalla, con su mutación: la página devuelve SOLO el HTML (sin datos del cliente, con la llave solo dentro de sus URLs y con `no-store`), y «js» y «css» no son una llave ni llegan a la base.
- `public/dashboard/js/app.js` queda igual que la base: el nombre del negocio se lee de `/admin/me` y no de una global, para no mover la línea que ancla SCRUM-601.

**El guard nuevo, declarado donde la casa lo pide** (listas de alta, que piden su entrada y su motivo; ninguna se relaja):

- `tests/_guards-de-navegador-declarados.mjs` (SCRUM-522/970), en su propia línea al final, con el motivo en `tests/scrum522-guards-fuera-de-la-tanda.test.mjs`.
- `tests/scrum548-peaje-package-json.test.mjs`, entre los guards cuyo destino no se deriva. Navega a un puerto efímero y a la ruta virtual `/__panel.html`, que solo usa él (medido con `git grep`).
- `scripts/_sin-fila-declarados.json` (SCRUM-1480f, salida 2 de §3.3): SCRUM-2063 NO lleva etiqueta `area-…` (sus etiquetas son «S4», «equipo-luis», «esquema» y «mejoras-14dic», leídas en Jira el 21-dic-2026), así que el criterio no da un puesto y no se le da fila.

**Rojos de la tanda que causó este PR, arreglados en MI código.** De guards solo se han tocado las listas de alta de arriba y la lista exacta de `/espera`, esta con OK:

- SCRUM-1325: la expresión `/\{(\w+)\}/g` de `esperaPagina.ts` se declara como máquina.
- SCRUM-553: extractores con la `>` pegada.
- SCRUM-676: `<link>` leído por regex.
- SCRUM-710b: varios elementos en una línea.
- SCRUM-195/414: `new URL`.
- SCRUM-258: `document` fuera de una cadena.
- SCRUM-1603: una página sin `esperarFuentes`.
- SCRUM-601: la línea ancla de `app.js`.

**Avisos para quien venga detrás:**

- **Sin aviso RGPD:** el pie queda vacío hasta que conteste el fundador (`rgpd-pagina-espera-21dic`). La página no se publica antes.
- **A18 punto 1 (STOP del fundador, SCRUM-2113), sigue igual:** borrar un cliente no borra los adjuntos de sus solicitudes.
- **Hallazgo, sin tocar (prohibido en este encargo):** el subtítulo de Solicitudes («Peticiones enviadas por clientes desde su portal.») y su texto de vacío ya no son del todo ciertos: las solicitudes llegan también del bot y a mano.
- **Búsqueda por móvil con «+34»:** SCRUM-2112, carril S1.
- **El puesto en la cola:** SCRUM-2111.

## Paso ④ · pantalla, puesta al día con main (S4, 23-dic-2026) · misma rama y mismo PR (#3760)

**Medido contra:** `origin/main` = `130f4c2f4663648786a19883501755764c0bfbeb` · 2026-12-23T01:48:26Z (cabecera `Date:` de GitHub).

A9: sin fallo que generalice — solo se trae main; el único rojo (SCRUM-2031b) era del merge aún sin confirmar y pasó al confirmarlo.

**Por qué:** el PR llevaba 93 commits de retraso y estaba en conflicto con main, así que no habría podido entrar al contestar el fundador. **No cambia nada de la pantalla.**

- **Retenido en BORRADOR** (OK del orquestador): `pr-automatico.yml` arma el auto-merge con cada push de una persona, y GitHub no mezcla un borrador. Lo quita el orquestador cuando conteste el fundador (tarjeta `rgpd-pagina-espera-21dic`).
- **Conflicto:** `tests/_guards-de-navegador-declarados.mjs`; se quedan los tres guards (el de este ticket, el de SCRUM-2031 y el de SCRUM-2125b). `docs/equipo/cicatrices/S4.md` se juntó solo.
- **Contención:** en los seis ficheros que tocaron los dos lados, toda línea ausente del resultado ya estaba en la base o es un cambio de main (SCRUM-2031 en `styles.css`).
- **Guard de navegador:** `npm run guard:lista-de-espera` sale 0, 4 de 4 casos (390×844 y 1280×800).

## Paso ④ · pantalla, el enlace «Privacidad» del pie (S4, 23-dic-2026) · misma rama y mismo PR (#3760)

**Medido contra:** `origin/main` = `141ab98a38b53c43d1866da24e914359ff610268` · 2026-12-23T02:11:55Z (cabecera `Date:` de GitHub).

A9: sin fallo que generalice — se añade un enlace que la página ya tenía previsto, con su prueba en rojo antes.

**Decisión del fundador:** tarjeta `rgpd-pagina-espera-21dic`, 2026-12-23T02:03:48.108Z (`eventos.log` del panel, línea 690), texto literal: «lo que recomiendes». La tarjeta recomendaba «una línea pequeña al pie, "Privacidad", que enlace a la página que ya existe (`/privacidad`)», sin texto nuevo. Con esto la página se puede publicar: el PR sale de borrador.

**Skill UI:** no cargada · un solo enlace, con los tokens que la página ya usaba (`--muted`, `--ink`); la pantalla se hizo con la skill cargada (sección de arriba).

- **Qué cambia:** el pie (`#espera-pie`) lleva `<a href="/privacidad">Privacidad</a>`, el mismo enlace que `precios.html`, y nada más. Mide 44 px de alto para el dedo. La página de «no disponible» (P29) no cambia.
- **La llave no sale por el enlace:** la página ya llevaba `referrer: no-referrer`, y su prueba lo exige.
- **Rojo antes:** el test de la página, 1 de 16 («el pie lleva el enlace «Privacidad» a /privacidad, y nada más»). **Después:** 16 de 16; con el servidor, el panel y SCRUM-514, 81 de 81.
- **Mutación nueva** en `MUTACIONES_QUE_ME_TUMBAN` (el enlace apunta a otra página): tumba su test. Aplicada a mano sobre `dist/`, y restaurada.
- **Guard de navegador:** `npm run guard:lista-de-espera` sale 0, 4 de 4, y ahora mide también «Privacidad» (44 px a 390 y a 1280). Capturas de la página actualizadas en `docs/master/evidencias/SCRUM-2063/pantalla/`.

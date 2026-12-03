# SCRUM-1898 · Gastos del operario — tramo SERVIDOR (S1)

**Medido contra:** `origin/main` = `cefeaa2a9fd16190c368c78ce309427c0ea5cf4a` · 2026-12-03T14:02:17Z (hora de GitHub)

Versión: Hotfix del piloto (SCRUM-1893)

A9: sin fallo que generalice — un caso de mi test pasaba sobre el código viejo (la frase buscada iba partida en dos líneas de comentario); lo cazó el propio rojo-primero y se curó antes del verde.

Puesto S1, encargo del orquestador (cabecera del 3-dic). Rama `scrum-1898-gastos-servidor`. Decisiones del
fundador: SCRUM-1898 c.23115 (el gasto es del TRABAJO; «si que lo pueda corregir») y SCRUM-1902 c.23116.
Maqueta: `MAQUETA-GASTOS-OPERARIO.md` §① y §③ (S4). Sin `public/`: el front lo hace S2 encima de estas rutas.

## Esquema (A5 ③)

- `Expense.jobId Int? @map("job_id")`, **sin relación** Prisma (como `Albaran.jobId`), y `@@index([merchantId, jobId])`.
- DDL de `node scripts/preview-migracion.mjs --desde <schema de main>`: control positivo ✔ (36 tablas), veredicto
  «aditiva». Es el mismo DDL que la maqueta §③.
- **Producción: aplicado por el fundador (c.23117). NO lo he medido:** `scripts/constancia-del-alter.mjs` salió
  `2` (sin `SCHEMA_CHECK_SECRET` en este entorno). **Staging y dev: pendientes de J** (precedente SCRUM-1906).
- Regenerado lo derivado: `docs/sql/deriva-prod.sql` (577 → 578 columnas).

## Obra

1. **Alta con `jobId`** (`POST /admin/expenses`). Tenencia en `assertRefsOwned` (`job_not_found`, código que ya
   existe en `partes.routes.ts`/`quotes.routes.ts`; mensaje: el literal que ya existía, «Ese trabajo no existe en
   tu cuenta.»). **Candado de rol** en `destinoPermitido` (`accesoAlGasto.ts`): para quien solo ve sus trabajos,
   el trabajo tiene que ser suyo (autor o asignado: `seesOnlyOwnJobs` + `esSuyoElTrabajo`, las dos funciones de
   la ficha, sin copiarlas). Vale también para el `quoteId`: el presupuesto de un trabajo ajeno → `quote_not_found`.
   `jobId` y `quoteId` que se contradicen (presupuesto de OTRO trabajo) → `quote_not_found`.
2. **Lista** (`GET /admin/jobs/:id/gastos`): ya no devuelve `[]` sin presupuesto. Une `jobId` + presupuesto
   original (`Job.quoteId`) + adicionales (`Quote.jobId`). `completarFilas` resuelve el trabajo por `jobId`
   primero; el presupuesto solo para los históricos.
3. **Foto** (`GET /admin/expenses/:id/foto`): el técnico la abre si el gasto sale en la lista de un trabajo suyo
   (`puedeVerElGasto`, la misma unión). Ajeno, sin trabajo o inexistente: 404.
4. **Corregir/borrar** (`PUT`/`DELETE /admin/expenses/:id`): el admin, como estaba. El técnico, solo SU gasto
   (`teamMemberId` de la sesión) **sin valorar** (`puedeTocarSuGasto`). El resto (ajeno, del jefe, valorado, sin
   poder medirlo, inexistente): el 403 de siempre, con el MISMO cuerpo que daba `requireRole('admin')`. Si lo
   mueve de trabajo o de presupuesto, pasa por el mismo candado que el alta. El comentario de
   `expenses.routes.ts` que decía «Expense NO tiene campo de autoría» está corregido.
5. Declaraciones: PUT, DELETE y `/:id/foto` salen de `ADMIN_ONLY_ROUTES` y entran en `TECNICO_ALLOWED` con su motivo.

**Textos nuevos: ninguno.** Códigos de error y mensajes, todos existentes.

### Cómo se mide «valorado» (DECLARADO)

Q3 sin columna: valorado = su id aparece como `gastoId` en una línea de algún presupuesto del negocio, en `lines`
o en las `lines` de un `tiers`. Consulta: `array_contains` de Prisma (jsonb `@>`), con el id como número **y**
como texto (nada fija aún el tipo de `gastoId` en la línea), en **cualquier** presupuesto y estado. Si la consulta
falla → «valorado» (fail-closed: sin saber, no se deja borrar).

**MI LECTURA, no medida contra Postgres:** que Prisma 6.18 traduzca `array_contains` sobre `Json` a `@>`. El banco
Postgres portátil no está en esta máquina, y la sonda sin base es CIEGA (Prisma valida la forma en el motor,
después de conectar: el control positivo con una clave mala dio el mismo error de conexión). Si la traducción
fallara, el efecto es el fail-closed (el autor no puede corregir), no una fuga. Se ve en yaqu.app tras el ALTER.

**Contrato para S2:** al valorar un gasto, la línea del presupuesto lleva `gastoId: <id numérico del gasto>`.

## Medido

- **Rojo primero** (`tests/scrum1898-gastos-del-trabajo-servidor.test.mjs`, código sin tocar, esquema nuevo):
  17 de 23 en rojo. Los 6 verdes eran el comportamiento viejo que se conserva (403 al ajeno, el admin, el valorado).
- **Verde:** 23/23. Rutas y servicios reales de `dist/`, pila ENTERA de cada ruta (gates incluidos), base doblada.
- Mutaciones: catálogo → `tests/scrum1898-gastos-del-trabajo-servidor.test.mjs`. Medidas a mano (aplicar, compilar,
  correr, restaurar byte a byte): `esSuyoElTrabajo → true` tumba 4 casos, entre ellos el declarado; el `catch` de
  `estaValorado` devolviendo `false` tumba el de fail-closed.
- **Regresión dirigida:** 40 ficheros que tocan gastos, rutas `/admin`, permisos y exports (524 casos: 514 pass,
  7 saltados): 3 rojos míos, curados en el código (`scrum411`: dos exports sin consumidor → sin `export`) y un
  test re-anclado (abajo). Re-corridos: verdes.
- `npm run guards:entrada`: 17 guards, 187 tests, en verde. Los 5 de árbol entero que solo corren en el CI
  (`scrum195`, `414`, `694`, `710b`, `737`) y los de la deriva (`scrum222`, `461`, `495`): en verde.

### Re-anclado, con su cita

- `scrum370` · «un Trabajo sin cotización responde lista VACÍA»: fijaba `if (job.quoteId == null) return
  res.json({ gastos: [] })`, que es exactamente lo que la decisión del fundador (c.23115) y el punto 2 del encargo
  quitan. La propiedad que protegía —nunca un 404 por estar vacía— se mantiene; ahora exige la unión de caminos.

**No medido:** yaqu.app (hasta el merge y el ALTER de staging/dev); la suite completa (va en el CI, sin turno de
máquina pedido); la traducción de `array_contains` (arriba).

## Hallazgo, no arreglado (otro carril)

- `jobDetailView.js:1727` pinta `g.description || g.concepto`, y el campo es `concept` (maqueta §①, S4). Es de S2.

## SCRUM-1898b · `valoradoEn` en la lista del trabajo (encargo del orquestador, para S2)

- `GET /admin/jobs/:id/gastos`: cada fila lleva `valoradoEn: { quoteId, numeroVisible } | null` **solo para el
  admin**; al técnico se le omite la clave (la veta de dinero). `dondeEstanValorados` (`accesoAlGasto.ts`): la
  misma condición y población que `estaValorado`, una consulta por página; número de `numeroVisibleDelPresupuesto`.
  Si la consulta falla, la lista da error (no inventa «sin valorar»).
- Rojo primero: el caso del admin cayó (24 pass, 1 fail); el del técnico es el control negativo (pasa antes y después).
  Verde: 25/25, con `scrum370`, `964`, `55`, `411`, `1706`, `467`.
- ⚠️ **Hueco medido por S2 (no cerrado aquí):** `QuoteLineSchema` (`schemas.ts:88`) borra `gastoId` al validar, así
  que hoy ningún presupuesto guardado lo lleva: `estaValorado` y `valoradoEn` no encontrarán nada hasta declararlo.
  → Cerrado en SCRUM-1898c (abajo).

## SCRUM-1898c · `gastoId` declarado en la línea del presupuesto (encargo del orquestador, 3-dic)

Versión: Hotfix del piloto (SCRUM-1893)

- `QuoteLineSchema` declara `gastoId: z.number().int().positive().optional()`, **sin default** (que falte = la línea
  no valora ningún gasto). `Quote.lines` es `Json`: sin esquema de Prisma ni ALTER.
- **Editar borrador:** no hay otro esquema de línea. Medido en el árbol: ninguna ruta reescribe `Quote.lines` después
  del alta (`quote.update` no toca `lines` en ningún sitio); la única puerta es `POST /quote/create`
  (`CreateQuoteSchema`, `lines` y `tiers[].lines`, las dos con `QuoteLineSchema`).
- **r40, sólo lectura del emisor de la factura suelta** (`facturaSuelta.ts:124`, `REGLAS_DE_LINEA`): lee del shape
  **sólo** `description` y `dto` (AST, en el test), construye la línea con lista explícita de claves, y una línea con
  `gastoId` valida **idéntica** a una sin él (`deepEqual`). La clave nueva no cambia lo que ese emisor acepta. No se
  ha modificado ningún emisor.
- Rojo primero (`tests/scrum1898c-gastoid-en-la-linea.test.mjs`, código sin tocar): ① cae en `gastoId` con el control
  positivo (`description`) vivo en el mismo parse; ③ cae (acepta `gastoId: 0`); ④ cae sólo en la lista de claves.
  Verde: 4/4, junto a `scrum1787k`, `1807d`, `632`, `661b`, `1898` (60/60).
- `scrum619` (trinquete del vocabulario de línea) saltó, como debe: `gastoId` entra en `VOC_PRESUPUESTO` y en
  `DIVERGENCIA`, con la decisión escrita allí (la factura no la hereda: enlace interno presupuesto↔gasto).
- `tests/_veredicto-mudez.json` regenerado (`npm run censo:mudez -- --escribir`): el re-anclado de `scrum370` lo
  había caducado y `scrum719` caía.

### Añadido (pedido por S2 vía orquestador): `importe` en `valoradoEn`

- `valoradoEn: { quoteId, numeroVisible, importe } | null` (sigue siendo solo del admin). `importe` = `qty × price`
  de **la línea que valora el gasto**, sin IVA, redondeado a céntimos, en número; `null` si la línea no trae `qty` y
  `price` numéricos (S2 no pinta el pie nº36: fail-closed). Mismo gasto en dos líneas → la **primera** encontrada
  (presupuesto de id más bajo; `lines` y luego cada `tier`, en orden), dicho en el comentario del código.
- **Con el `dto` de la línea** (`precioConDto`, el mismo de `calcTotal`): decisión del orquestador del 3-dic tras
  preguntarla — la cifra del pie es lo que el cliente va a pagar por esa línea; sin el `dto` mentiría al alza. El
  descuento GLOBAL del presupuesto no se reparte aquí (es del documento, no de la línea). Rojo primero: con el
  `dist/` anterior el caso dio 41 en vez de 36,9. Mutación declarada: quitar el `dto` tumba el caso.
- Rojo primero: el caso nuevo y el de 1898b (que ahora espera `importe: null`) cayeron (24 pass, 2 fail). Verde
  26/26. Mutaciones a mano sobre `dist/` (la segunda línea pisa a la primera; importe con IVA): las dos tumban el
  caso, control sin mutar verde, `dist/` restaurado idéntico. Declaradas en el catálogo del test.

## SCRUM-1898 · tramo FRONT (S2) · rama `scrum-1898b-gastos-front`

**Medido contra:** `origin/main` = `d3760c2cd51c8ceee32ce5245f86444f48544471` · 2026-12-03T14:43:14Z

Versión: Hotfix del piloto (SCRUM-1893)

**Skill UI:** cargada (yaqu-premium-ui; una invocación en el transcript de la sesión del tramo, 65db0b16; sin tokens nuevos: los de `tokens.css`).

A9: sin fallo que generalice — los rojos fueron de instrumento o de guard, y se arreglaron en el código (r41), sin tocar ningún guard salvo apretar el trinquete de 713c, que lo pide él mismo.

Puesto S2, encargo del orquestador (cabecera del 3-dic). Espec: `MAQUETA-GASTOS-OPERARIO.md` §② (S4), decisiones del
fundador c.23115 (1898) y c.23116 (1902), textos firmados por delegación **nº35** (SCRUM-1656 c.23140, letra intacta)
y **nº36** (c.23144, el pie del jefe). **SIN IA**: «Leyendo el ticket…» y «✦ leído del ticket» están congelados y no se
pintan. Servidor: S1, `scrum-1898-gastos-servidor` (#3556), fusionada en LOCAL en esta rama hasta su punta 51c66b94d
(con `valoradoEn` + `importe` y `gastoId` declarado en `QuoteLineSchema`), junto con `scrum-1918-concepto-del-gasto`
(#3552), que toca la misma fila. Nada se empuja hasta que estén en `main` (A17).

### Obra

Dos piezas nuevas, una por pantalla: `public/dashboard/js/gastosDelTrabajo.js` (la ficha) y `gastosEnElEditor.js`
(el editor). Las dos se cargan antes de `quotesView.js` y `jobDetailView.js`.

- **(a)** «+ Gasto» **siempre** en la ficha (antes solo con `job.quote`). El operario abre un modal **corto**
  (`abrirGastoCorto`): «📷 Hacer foto del ticket» (`capture=environment`), concepto e importe (coma decimal), «Guardar
  gasto»; manda `jobId`, sin desglose fiscal. El jefe conserva su modal completo, que ahora también manda `jobId`
  (`expensesView.js`). Tras guardar, la ficha **vuelve a pedir** su lista (`cargarGastosDelTrabajo`). Quién abre cuál
  lo decide `puedeVerEconomia` (lista blanca: un rol desconocido cae al corto).
- **(b)** Filas (`pintarFilasDeGastos`): concepto (primer hijo, lo fija 1918), importe, fecha y **📷 para todos** (abre
  `/admin/expenses/:id/foto`). **Solo el jefe**: autor (del equipo; sin nombre no se inventa), «○ sin valorar» /
  «✓ en el presupuesto {N}» desde `valoradoEn`, y el pie «Coste {X} · Valorado {Y}». **Fail-closed:** sin
  `valoradoEn` en la fila (o con `numeroVisible` nulo), ni ○ ni ✓ ni pie; un valorado sin `importe` deja el pie sin
  pintar.
- **(c)** En el editor que nace de un trabajo (`template.deTrabajo`), solo para el jefe: «+ Gastos de este trabajo
  ({N})» con los `valoradoEn === null` que aún no están en el documento. Panel: casilla, «Coste …» con «(ticket)» si es
  el bruto, 📷, «Precio al cliente» **vacío y obligatorio** («pon un precio»), «El coste no pasa al cliente: solo el
  precio que pongas.», «Añadir {N} líneas» (secundaria: la primaria del editor es «Generar»). La línea lleva precio,
  `costeUnitario` (base o ticket) y **`gastoId`**, también en el borrador; y el `CreateQuoteSchema` real lo conserva.
  El ya valorado sale con su ✓ y no se re-ofrece; el que no trae el dato no sale. **Factura suelta:**
  `lineaDesdeGasto(…, { documentoSuelto: true })` da solo `{concept, qty, price}` (no se marca valorado). Hoy ninguna
  pantalla abre la factura suelta con `deTrabajo`: queda la regla, sin camino que la use.
- Declarado en `index.html`, `public/sw.js` (SHELL) y `tests/_banco-vistas.mjs` (`SCRIPTS_DEL_DASHBOARD` +
  `DEPENDENCIAS_DE_CARGA`). Sin `style=` en línea: clases nuevas en `styles.css` con tokens de `tokens.css`, y sin
  reglas `.clase[hidden]` (la global ya cubre, SCRUM-731).
- **No tocado (r40):** `facturaDesdeParte`, generadores, camino de emisión, `prisma/schema.prisma`, `schemas.ts`.

### Lo que dijeron los guards (y qué se cambió: siempre el código)

- **SCRUM-366** (superficie de Trabajo = pinta primaria + habla con `/admin/jobs/`): con todo en un fichero, el modal
  del operario aportaba la primaria y el panel del editor la ruta. Ninguno decide la siguiente acción de un Trabajo:
  se partió por pantalla, y el panel dejó de llevar primaria.
- **SCRUM-601** (+1 literal «a pelo»): no era mío en el texto. El censo casa funciones por NOMBRE, y mi opción `fecha`
  (que pinta en el DOM) le hacía ver como visible el `fecha()` de `sif.procesador.ts` («FechaExpedicionFactura»).
  Medido contra el merge-base (verde) y por diferencia de censos. La opción se llama ahora `fechaCorta`.
- **SCRUM-731**: tres reglas `[hidden]` por clase, quitadas.
- **SCRUM-713c**: el techo baja 322 → 320 (las dos `style.cssText` de la fila del gasto pasan a clases).
- **SCRUM-237**: una negación de «Valorado» sin hermano positivo; el caso del pie lo lleva ahora.
- **scrum370**: la ventana de 2.600 caracteres tras «Gastos de este trabajo»; los comentarios van encima del ancla.

### Medido

- **Rojo primero, por tramo** (`tests/scrum1898b-gastos-del-trabajo-front.test.mjs`): (a) 8/8 en rojo sobre el código
  viejo; (b) 4 de 6 en rojo (los 2 verdes son garantías negativas que el viejo ya cumplía: el técnico no ve dinero, y
  sin dato no se afirma); (c) 6 de 7 en rojo (el verde: sin trabajo o con técnico no hay panel).
- **Verde:** 21/21, sobre la ficha y el editor REALES del banco (scripts de `index.html` en su orden), API doblada en
  la frontera; el POST de (c) se lee del `fetch` y se pasa por el `CreateQuoteSchema` de `dist`.
- **Regresión dirigida** (ficheros que nombran la ficha, gastos, el editor, `styles.css`, `sw.js` o el esquema de la línea), sobre el árbol con 51c66b94d fusionada: lotes 1–3 de 100, **300 ficheros, 2.412 casos, 0 fallos**. El lote 4 (≈113 ficheros) y `guards:entrada` los cortó el sistema por falta de memoria y NO se relanzaron: quedan para el CI. Antes del reparto por ficheros, `guards:entrada` dio 1 rojo (SCRUM-237, arreglado arriba) de 187; y los rojos de la primera pasada amplia (366, 601, 713c, 731) se re-ejecutaron uno a uno en verde (139/139 con los tests de S1).

**No medido:** yaqu.app (hasta que #3556, #3552 y esta rama estén en `main` y el ALTER en staging/dev); la suite
completa (va en el CI). «Añadir {N} líneas» con N=1 se leía «Añadir 1 líneas»: avisado, el orquestador firmó el singular en el
**nº37** (SCRUM-1656 c.23145) y entra en esta rama antes del push: con N=1, «Añadir 1 línea» (rojo primero: el test
lo pidió y cayó con «Añadir 1 líneas»; verde con el plural de N=2 comprobado en el mismo caso).
### Tres rojos de la tanda que traía la rama, curados aquí (regla 37; GO del orquestador, 3-dic)

- `scrum164` · gate de rol escrito a mano (`req.userRole === / !== 'admin'`) en `expenses.routes.ts` (PUT, DELETE) y
  `jobs.routes.ts` (`valoradoEn`): ahora `seesAllJobs` / `seesOnlyOwnJobs` de `roleCapabilities.ts`, la misma pregunta
  por lista blanca (sólo `'admin'`) que ya usan `trabajoParaElRol` y `albaranParaElRol`. Sin cambio de comportamiento.
- `scrum525d` · `docs/legal/AUDITORIA_CAMINO_EMISION.md:40` re-anclado de `schema.prisma:1992` a `:2000` (las ocho
  líneas de `Expense.jobId`). Las afirmaciones no cambian.
- `scrum700` · el test de 1898 tenía un filtro de comentario propio (`.replace` con `//`); ahora quita el marcador
  por texto. Busca DENTRO del comentario, así que `soloEjecutable` no le sirve.
- `scrum351` (árboles de `node_modules` de esta máquina) es entorno: no se toca.

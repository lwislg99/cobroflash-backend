# SCRUM-1980 · Presupuesto (y, en Fase 2, factura) de TODO el trabajo: elegir partes y gastos (S1) · rama `scrum-1980-presupuesto-del-trabajo`

**Medido contra:** `origin/main` = `18aa0d47b0143ede7b57278f28284ab2963fe69a` · 2026-12-09T07:17:26Z

**Skill UI:** cargada (yaqu-premium-ui; tokens de `tokens.css`/`styles.css`: `--border`, `--surface`,
`--muted`, `--ink`; una pantalla nueva —la selección— y un botón en el «⋯» de la ficha del trabajo).
Las filas reutilizan las clases del panel de gastos del editor (`gastos-editor__*`, SCRUM-1898b): el
gasto se elige igual aquí que en el editor.

A9: comprobación → `scripts/meta-guard-mutaciones.mjs`

Lo que salió mal (A9, contado por mí): al medir mis propias mutaciones una vez, dos de las cinco estaban
mal escritas — una no compilaba (`if (false)` deja `alb` como posible `undefined` para tsc) y otra
nombraba en `cae` un test que no existe con ese nombre (lo escribí de memoria, no copiado). Las dos
habrían salido como «el test no la caza» sin que el test tuviera culpa. El meta-guard de la tanda las
corre y exige el nombre literal; lo vi porque las corrí antes de declararlas, y quedan las cinco
corregidas y muertas (abajo).

### Literal del fundador

«poder abrir una factura de todo el trabajo o con todos los partes y gastos, no solo en el parte… y si
tienes varios partes poder seleccionar los que quieres añadir a la factura y al presupuesto y abrirlo
desde ahí» (8-dic, en el ticket).

### Alcance de ESTA rama: la Fase 1 sola

Diseño: `DISEÑO-1980.md` (fuera del repo, en `YAQU_INTELLIGENCE_EVALUACION`). La Fase 1 es el
**presupuesto** del trabajo; la **factura** del trabajo (Fase 2: emisión atómica + ALTER
`expenses.invoice_id`) tiene GO aparte (c.23246) y va DESPUÉS y en otra rama. **El ticket NO se cierra**
con este PR. Encargo del orquestador al puesto S1 entero (las piezas 1980-a, -b y -c del despiece §5,
que el diseño repartía entre S1 y S2).

**Sin STOP**: el presupuesto nace en BORRADOR por el editor de siempre; el camino de emisión no se toca
(se IMPORTAN, sin cambiar, `lineasDelParteParaFactura` y `calcVatBreakdown`, regla 38); sin ALTER.

### Obra

- **Servidor — `GET /admin/jobs/:id/facturable`** (`jobs.routes.ts`, regla en
  `src/modules/jobs/domain/facturableDelTrabajo.ts`). `requireRole('admin')` (precios, lo facturado y el
  coste son dinero) y en `ADMIN_ONLY_ROUTES`; 404 al trabajo de otro negocio; solo lectura. Toda consulta
  lleva `merchantId` (regla 2). Devuelve:
  - `partes`: cada parte del trabajo con `seleccionable` o su `motivo` (orden de §3: `sin_firmar`,
    `facturado` + su factura, `en_albaran` + su albarán —**facturado o no**: el doble cobro de §1.6—,
    `sin_precio`, `otro_cliente`; un parte sin cliente cuenta como otro cliente, fail-closed), sus líneas
    `{concept, qty, price, tax}` (mano de obra y luego materiales) y base / IVA por tipo / total del mismo
    motor que la factura.
  - `gastos`: los del trabajo por los dos caminos (SCRUM-1898) con su coste (base, o el ticket con
    `deTicket`) y `valoradoEn` (1898b).
  - `yaFacturadoDelTrabajo`: lo facturado de cualquier origen (presupuestos, partes, albaranes enteros y
    parciales), sin las anuladas. Para el aviso; no bloquea.
- **Ficha del trabajo** (`jobDetailView.js`): botón «Presupuesto del trabajo» en el «⋯» (registro
  `btnPresupuestoDelTrabajo`), solo admin por lista blanca.
  🔎 **HALLAZGO del diseño**: lo pedía como secundaria, pero las dos secundarias de `JOB_PATRON_LEY` ya
  estaban ocupadas («+ Gasto», «Marcar terminado»). Va al «⋯»; el orquestador lo dio por bueno (c.23278).
- **Selección** (`public/dashboard/js/presupuestoDelTrabajo.js`): pinta el veredicto del servidor
  (casilla solo en lo elegible; motivo y salida —«Poner precios», la factura, el albarán— en lo demás),
  «Todos» por lista, el gasto con su precio al cliente **vacío** (valorar ≠ copiar el coste, regla de
  1898b), aviso de lo ya facturado y pie que suma. «Abrir presupuesto» abre `quotes-new` con
  `template = {deTrabajo, lines}`: el editor ES el borrador. Las líneas de gasto llevan `gastoId` y
  `costeUnitario` y viajan **sin `tax`**, en la forma exacta de 1898b (`lineaDesdeGasto`): el editor les
  pone el «IVA por defecto» del documento, como a toda línea que nace sin tipo (cascada de SCRUM-611/660).
  El pie orientativo las cuenta con ese mismo defecto de un presupuesto nuevo, leído del selector
  (`tiposDeIva.TIPOS_ES[0]`); si el selector no está, los gastos sin valorar no se ofrecen. ⛔ No se usa
  `locale.defaultVat`: va por país y a un canario le daría el 21 (SCRUM-611/646). La CARGA la pone la
  ficha (`cargar`), que es la superficie que habla con la API de Trabajos (SCRUM-366); la pantalla pinta.
- **Anti-repetición de la Fase 1** (§3): el gasto ya valorado en un presupuesto no se vuelve a ofrecer
  («✓ en el presupuesto {N}»); los partes NO se marcan (un presupuesto no cobra), pero el facturado, el que
  salió a un albarán, el sin firmar, el sin precios y el de otro cliente no se eligen.

### Rótulos

Firmados por el orquestador por delegación, SCRUM-1656 c.23278 (R23 con su enmienda). Registro:
`docs/microcopy/2026-12-09-SCRUM-1980-presupuesto-del-trabajo.md`.

### Pruebas

- `tests/scrum1980-facturable-del-trabajo.test.mjs` — 12 casos, con la pila entera de la ruta sobre la base
  doblada. **Rojo primero**: 11 de 12 caían antes de montar la ruta (el 12.º, la declaración, ya estaba).
- `tests/scrum1980-presupuesto-del-trabajo-front.test.mjs` — 9 casos en el banco de vistas (la ficha real,
  con el «⋯» recogido al construirlo, patrón de SCRUM-1680).
- Mutaciones: catálogo → `tests/scrum1980-facturable-del-trabajo.test.mjs` (3) y
  `tests/scrum1980-presupuesto-del-trabajo-front.test.mjs` (3). Medidas con base sin mutar: las seis
  mueren y el árbol vuelve a 12/12 y 9/9.

### Lo que la tanda completa cazó (y cómo se arregló: el código, nunca el guard)

La primera tanda completa salió con 17 rojos, 16 míos y 1 del entorno:

- **Censos que piden declarar lo nuevo** (se declaró, con motivo): la lista de scripts del índice y su
  orden (`_banco-vistas.mjs`: SCRUM-662/670/417 y el de colisión), el shell del service worker
  (`sw.js`, SCRUM-274), el censo de quien deriva IVA (SCRUM-389: `facturableDelTrabajo.ts`, veredicto
  DOCUMENTO, una llamada por parte), y los huérfanos (SCRUM-411): cinco `export` del dominio que solo
  usaba el propio módulo dejan de exportarse, y `lineasDelParteParaFactura` SALE de la declaración de
  huérfanos de `facturaDesdeParte.ts` porque ya tiene lector en `src/`.
- 🔴 **SCRUM-827 — un tipo de IVA escrito a mano**: yo había puesto `IVA_DE_LA_LINEA_DE_GASTO = 21` en el
  front. Se quita: la línea de gasto va sin `tax` (el editor decide, como en 1898b) y el pie lee el
  defecto del selector. Un primer arreglo que leía `locale.defaultVat` se descartó antes de empujar al
  leer SCRUM-611/646 (por país; el canario). Test nuevo: con un locale de MX la línea sigue sin `tax` y el
  pie cuenta al 21; sin selector no hay gastos. Su mutación —leer el tipo del locale— muere.
- **SCRUM-366 — superficie que decide del Trabajo sin la escalera**: la pantalla nueva pintaba una
  primaria y llamaba a `/admin/jobs/` por su cuenta. Se arregla moviendo la llamada a la ficha, que pasa
  el cargador: la selección no habla con la API de Trabajos.
- **SCRUM-601 — un «a pelo» de más (169 → 170)**: no era copy mía. La clave de mi texto se llamaba
  `aviso`, y el censo hereda el sumidero POR NOMBRE de función: contaba el `aviso: 'Esa factura ya no
  existe.'` de `DETALLES` en `app.js`. Medido por fichero contra `origin/main` (solo `app.js` cambiaba,
  2 → 3). La clave pasa a `yaFacturado` y el censo vuelve a 169 sin tocar su número.
- **SCRUM-351 — del entorno, no de la rama**: 29 `node_modules` colgando en worktrees viejos de otras
  sesiones bajo el checkout compartido de esta máquina (ENOENT). El CI no los tiene.

### Aceptación → dónde se ve

| aceptación (encargo de la Fase 1) | dónde se ve |
|---|---|
| ① botón «Presupuesto del trabajo» en la ficha | `tests/scrum1980-presupuesto-del-trabajo-front.test.mjs` (1.er caso) · yaqu.app tras el merge |
| ② selección: partes (estado visible) y gastos con casillas y total que suma | mismo test, casos 2-4 |
| ③ al confirmar, presupuesto en borrador con sus líneas, por el flujo normal | mismo test, «Abrir presupuesto abre el editor de SIEMPRE…» |
| ④ anti-repetición de la Fase 1 | `tests/scrum1980-facturable-del-trabajo.test.mjs` ②③ · front caso 2 (gasto valorado sin casilla) |
| ⑤ tenencia `req.merchantId` en todo | `tests/scrum1980-facturable-del-trabajo.test.mjs` ① y ⑦ |
| ⑥ tests rojo-primero del servidor + censos | este registro (rojo 11/12) · `ADMIN_ONLY_ROUTES` · registro de acciones |
| verificación en yaqu.app | NO HECHO aún → tras el merge, en la cuenta +qa / merchant 46 (nunca 47) |

---

## APÉNDICE F2 · la FACTURA del trabajo, tramo servidor (S1) · rama `scrum-1980b-factura-del-trabajo`

**Medido contra:** `origin/main` = `85d6ec5f51a6204474306ced8057cc1bdf504ab4` · 2026-12-09T09:23:37Z

A9: comprobación → `scripts/meta-guard-mutaciones.mjs`

Lo que salió mal (A9, contado por mí):
- **No fue rojo-primero.** La ruta y el dominio se escribieron ANTES que sus tests. Para que no quedara
  en «pasa porque lo escribí yo», la cobertura se midió por mutación (abajo): cada candado declarado se
  rompe a mano y se ve caer el test que lo nombra. Eso prueba que los tests muerden; no prueba que el
  orden fuera el de la norma, que no lo fue.
- **El nombre de la rama.** La creé como `scrum-1980f2-…`, que `arbol:mio` no reconoce como mía (espera
  `scrum-1980<letra>-`). La renombré en local a `scrum-1980b-factura-del-trabajo` antes del primer push,
  tras comprobar en el remoto que no había ninguna `scrum-1980*` viva.

**Fase 1, verificada en yaqu.app** (+qa, merchant 46): Jira SCRUM-1980 c.23289. Desviación encontrada
allí, y que es otro ticket: «Poner precios» no pone `tipoIva` y el PATCH lo exige en fracción mientras la
factura lo lee en porcentaje → **SCRUM-1998** (mío, después de F2).

### Autorización
- D1 y D2: GO del fundador SCRUM-1980 c.23246 / c.23258.
- ALTER `expenses.invoice_id` + índice en las TRES bases: aplicado por el fundador; botón `alter-f2` =
  «hecho-las-tres» (09:21Z), verificado y transmitido por el orquestador. DDL de
  `node scripts/preview-migracion.mjs --desde <schema de origin/main>` (control positivo ✔, aditiva).
- Origen `C7-trabajo` (camino de emisión): botón `go-c7-trabajo` = «adelante» (09:22Z), mismo canal. Va en
  un **commit AISLADO** (`d8addc886`) con sus tres recongelados: 523d (huella), 291 (SHA-256 del emisor,
  la anterior queda escrita) y 347 (orígenes distintos: 5 → 6).

### Obra (servidor)
- `src/modules/invoicing/domain/facturaDelTrabajo.ts` (NUEVO): gemela de `facturaDesdeParte` (1780c) para N
  partes + M gastos. Lo elegible lo decide `facturableDelTrabajo`, la misma regla que pinta la pantalla.
  Portones antes de pedir número (receipt → 409, líneas facturables, IVA emitible). **El candado es el
  WHERE, en la misma tx que emite**: partes `{estado:'firmado', invoiceId:null}`, gastos `{invoiceId:null}`
  y 0 albaranes de esos partes (SCRUM-1986). Si alguno cuenta distinto, se lanza y Postgres deshace factura
  y número → 409 `trabajo_algo_ya_facturado`. `emitInvoice` no se toca: solo se le pasa `origen`.
- `POST /admin/jobs/:id/facturar` en `jobs.routes.ts`, `requireRole('admin')`; en `ADMIN_ONLY_ROUTES`.
- `facturableDelTrabajo`: el gasto trae `facturadoEn` y su factura cuenta en «ya facturado del trabajo».
- `prisma/schema.prisma`: `Expense.invoiceId Int? @map("invoice_id")` + `@@index([merchantId, invoiceId])`.

### Lo que NO lleva esta rama
**La pantalla** (modo factura de «Presupuesto del trabajo», botón R1 en el «⋯», selector de IVA por
gasto, «Revisar y emitir» con R19/R21). Rótulos ya firmados (SCRUM-1656 c.23292). Va en rama propia
detrás de ésta: el orquestador pidió empujar al desbloquear y bajar consumo. Mientras tanto la ruta existe
y no la llama nadie.

### Pruebas
- `tests/scrum1980b-factura-del-trabajo.test.mjs` (12): router real + `emitInvoice` real sobre
  `_banco-emision-con-estado`. Puerta (técnico 403, ajeno 404, id 400), caso feliz (UNA F1, orden de
  líneas, total 281,60, sin cobro, origen en auditoría, todo marcado), portones, lo no elegible y
  ⑤ el candado ante lecturas viejas, con su SUELO.
- `tests/scrum1980-facturable-del-trabajo.test.mjs` ⑤b: gasto facturado sale con su factura y cuenta.
- Límite dicho en el propio test: el banco no deshace una tx que lanza; la carrera contra Postgres de
  verdad queda por escribir (pide la columna nueva en el banco desechable).
- Mutaciones: catálogo → `tests/scrum1980b-factura-del-trabajo.test.mjs` (4) y
  `tests/scrum1980-facturable-del-trabajo.test.mjs` (+1). Medidas una vez con la
  base en verde y restauradas: mueren las 5 (la del albarán, sobre su forma compilada, que tsc parte).
- Censos declarados: 389 (`facturaDelTrabajo.ts`, DOCUMENTO) y 619 (1 estrechamiento: la línea del gasto).

### Aceptación → dónde se ve

| aceptación (D1/D2 de la Fase 2) | dónde se ve |
|---|---|
| D1 · una factura del trabajo por el flujo de emisión existente | 1980b ② (origen `C7-trabajo`, `emitInvoice` real) |
| D2 · `expenses.invoice_id` aditivo bajo A5 | `schema.prisma` · DDL al orquestador · «hecho-las-tres» 09:21Z |
| candado 1986: parte en albarán → 409 | 1980b ④ (lectura) y ⑤ (dentro de la tx) |
| no se cobra dos veces (parte o gasto) | 1980b ⑤ · F1 ⑤b |
| regla 2 | 1980b ① y ④ (gasto ajeno) |
| pantalla de la factura | NO en esta rama (ver arriba) |
| verificación en yaqu.app | NO HECHO → tras el merge, solo la ruta, con +qa/46 |

**Verificado en yaqu.app tras el merge de #3606** (Jira SCRUM-1980 c.23300), por LECTURA y con +qa/46:
la columna existe en producción y el código está desplegado (`facturable` → `facturadoEn: null`). La
emisión no se probó en producción: el instrumento de QA solo hace GET.

---

## APÉNDICE F2c · la PANTALLA de la factura del trabajo (S1) · rama `scrum-1980c-factura-del-trabajo-pantalla`

**Medido contra:** `origin/main` = `847cf4c5cfc914ef72ca9a3bf243cc0f09590688` · 2026-12-09T10:28:28Z

**Skill UI:** cargada (yaqu-premium-ui). Una sola pantalla, la de la Fase 1 en un modo más, y un botón en
el «⋯». Sin clases ni tokens nuevos: las filas, el selector y la confirmación reutilizan `gastos-editor__*`,
`alert info`/`alert warning`, `alb-confirmar-fila` y `btn-primary`/`btn-ghost` con `job-toolbar-btn-44`
(objetivos de 44 px). El contenedor de la revisión (`presupuesto-trabajo__revision`) no lleva CSS propio.
Del AB6 faltan las capturas y la matriz de dispositivos: van con la verificación en yaqu.app.

A9: comprobación → `scripts/meta-guard-mutaciones.mjs`

Lo que salió mal (A9, contado por mí): la skill de UI la cargué DESPUÉS de escribir la pantalla, cuando
el guard de SCRUM-1340 me pidió declararla. Contrasté lo hecho con sus reglas y con el AB6 (arriba), y no
hubo que cambiar nada, pero el orden fue el equivocado.

### Obra
- `presupuestoDelTrabajo.js`, con `o.modo === 'factura'`:
  - Título R3 y vacío R23f.
  - Lo FACTURADO, sea parte o gasto, sale sin casilla y con «Facturado en {número}» como enlace a la factura.
  - Lo valorado en un presupuesto SÍ se elige: un presupuesto no cobra (DISEÑO-1980 §3).
  - Cada gasto lleva un selector de IVA con los tipos de `tiposDeIva`, preseleccionado el del documento.
  - «Revisar y emitir» (R18) esconde las listas y muestra las líneas, el pie, R19, «Emitir factura» y «Cancelar».
  - Emite `o.emitir(cuerpo)`, con el IVA en PORCENTAJE, y lleva a la factura.
  - Ante un 409 `trabajo_algo_ya_facturado`: R21, «Emitir» apagado, y «Cancelar» vuelve a CARGAR la lista.
  - En modo presupuesto, el gasto ya facturado tampoco se ofrece.
- `jobDetailView.js`: botón R1 en el «⋯», solo admin y solo con `appDocumentoSuelto === 'factura'`. La
  ficha le pasa a la pantalla el cargador y el emisor (SCRUM-366). `jobActionsRegistry.js`: `btnFacturaDelTrabajo` → overflow.
- `scripts/_sin-consumir-declarados.json`: la ruta pasa de `declaradas` a `retiradas`, porque ya la consume la pantalla.
- Textos: `docs/microcopy/2026-12-09-SCRUM-1980-factura-del-trabajo.md` (c.23292).

### Pruebas
- `tests/scrum1980c-factura-del-trabajo-front.test.mjs` (8), en el banco de vistas con la ficha real.
- Los 9 de la Fase 1 siguen en verde.
- Mutaciones: catálogo → `tests/scrum1980c-factura-del-trabajo-front.test.mjs` (4). Medidas una vez con la
  base en verde y restauradas: mueren las 4.

### Aceptación → dónde se ve

| aceptación (pantalla de la Fase 2) | dónde se ve |
|---|---|
| botón «Factura del trabajo», solo admin y solo en modo factura | 1980c ① |
| no se elige lo facturado; lo presupuestado sí; IVA por gasto | 1980c ② y «el IVA elegido… cuenta el pie» |
| revisar antes de emitir, sin poder tocar; pregunta R19 | 1980c ③ y «Cancelar en la revisión» |
| lo emitido es exactamente lo elegido, y lleva a la factura | 1980c ③ (cuerpo exacto del POST) |
| cruce: R21 y volver a cargar | 1980c ④ |
| verificación en yaqu.app (+qa/46) | NO HECHO → tras el merge. Emitir de verdad en +qa/46 pide el GO del orquestador |

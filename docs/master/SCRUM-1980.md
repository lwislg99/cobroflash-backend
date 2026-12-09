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
  `costeUnitario` (forma de 1898b) e IVA explícito del 21 % (el defecto del editor).
- **Anti-repetición de la Fase 1** (§3): el gasto ya valorado en un presupuesto no se vuelve a ofrecer
  («✓ en el presupuesto {N}»); los partes NO se marcan (un presupuesto no cobra), pero el facturado, el que
  salió a un albarán, el sin firmar, el sin precios y el de otro cliente no se eligen.

### Rótulos

Firmados por el orquestador por delegación, SCRUM-1656 c.23278 (R23 con su enmienda). Registro:
`docs/microcopy/2026-12-09-SCRUM-1980-presupuesto-del-trabajo.md`.

### Pruebas

- `tests/scrum1980-facturable-del-trabajo.test.mjs` — 12 casos, con la pila entera de la ruta sobre la base
  doblada. **Rojo primero**: 11 de 12 caían antes de montar la ruta (el 12.º, la declaración, ya estaba).
- `tests/scrum1980-presupuesto-del-trabajo-front.test.mjs` — 8 casos en el banco de vistas (la ficha real,
  con el «⋯» recogido al construirlo, patrón de SCRUM-1680).
- Mutaciones: catálogo → `tests/scrum1980-facturable-del-trabajo.test.mjs` (3) y
  `tests/scrum1980-presupuesto-del-trabajo-front.test.mjs` (2). Medidas una vez con base sin mutar: las
  cinco mueren y el árbol vuelve a 12/12 y 8/8.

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

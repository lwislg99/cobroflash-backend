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

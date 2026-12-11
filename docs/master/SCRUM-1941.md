# SCRUM-1941 · Deshacer una importación y borrar clientes en bloque (S2) · rama `scrum-1941-deshacer-importacion`

**Medido contra:** `origin/main` = `94ede414ab316817db4d97b279b9396dd1e07814` · 2026-12-04T16:07:45Z (cabecera `Date` de GitHub)

Versión: Tu IA (SCRUM-1936)

**Skill UI:** cargada (yaqu-premium-ui; tokens de `styles.css`/`tokens.css`, componentes que ya existen: la barra de
selección de SCRUM-1135 y el modal de «Eliminar cliente» de SCRUM-1868; ningún rediseño).

A9: sin fallo que generalice — tres rojos propios, los tres del INSTRUMENTO y no del producto: el test del 403 pedía el
rol `'technician'` (el arnés `reqDeSesion` se llama con `'tecnico'`); una mutación declarada contra un caso que no la
tumba (la segunda barrera de `borrarEnBloque` la cubre; se declaró contra el caso que sí cae, el del 404); y el aviso
«ninguno» con `class="alert"` a secas, que styles.css oculta (lo vio el banco visual; ahora `alert warning` y aserción).

Encargo del orquestador (cabecera del 4-dic): las dos mitades del ticket. Literal del fundador (4-dic, tras su primera
importación en staging): «no puedo borrar clientes de forma fácil desde fuera o en bloque por si lo he importado mal».

## Lo medido antes de tocar

- El importador **no dejaba rastro de lote**: `ejecutarImportacion` devolvía `clienteId` por fila y nada se guardaba.
- El criterio de «en uso» **ya existía y es único**: `contarLoQueSeBorra` (SCRUM-1868: facturas, presupuestos, trabajos,
  partes, mantenimientos), y `borrarClienteYSusDocumentos` ya lanza `BorradoBloqueado`. Se reutilizan; no hay criterio nuevo.
- La lista de Clientes **ya tenía selección múltiple** con su barra (SCRUM-1135, etiquetado en bloque).

## Obra

- **Esquema (aditivo, A5):** `Customer.importLote String? @map("import_lote")` + índice `(merchant_id, import_lote)`.
  DDL en `docs/sql/scrum-1941-import-lote.sql`, salido de `preview-migracion.mjs --desde` (✔ aditiva). Decisión de la
  columna (y no AuditLog): orquestador, 4-dic. **El ALTER no estaba aplicado al empujar**: el PR va con el auto-merge
  DESARMADO hasta el «hecho» del SQL (lo re-arma el orquestador).
- **Lote:** `ejecutarImportacion` genera un UUID por ejecución, lo escribe en cada alta y lo devuelve (`lote`; `null` si no
  creó ninguno). El `/import` VIEJO (csvImport.js) no lleva lote: no tiene resumen donde ofrecer deshacer.
- **Dominio** `src/modules/system/domain/borradoEnBloque.ts`: `previaEnBloque` (no escribe), `borrarEnBloque` (una
  transacción POR CLIENTE con `borrarClienteYSusDocumentos`; un cliente en uso no tumba a los demás y se devuelve con sus
  motivos), `idsDelLote` (`where: { merchantId, importLote }`). Comercio en todo (regla 2); el servidor contesta códigos.
- **Rutas** (`customersAdmin.routes.ts`, las cuatro `requireRole('admin')` como el borrado de uno):
  `POST /admin/customers/borrado-en-bloque/previa {ids}` · `POST /admin/customers/borrado-en-bloque {ids}` ·
  `GET /admin/customers/import/lote/:lote/previa` · `POST /admin/customers/import/lote/:lote/deshacer`.
  `ids`: 1-500 enteros positivos (400 `ids_no_validos`); lote con forma de UUID (400 `lote_no_valido`); un lote sin
  clientes de este comercio, 404.
- **Pantalla:** `public/dashboard/js/borradoEnBloque.js` (textos + frases puras + el modal: previa → «Eliminar» →
  borrado). Barra de selección de Clientes: «Eliminar seleccionados» (solo admin, con algo marcado, 44 px). Resumen del
  importador: «Deshacer esta importación» (solo con `lote`); tras deshacer, el aviso R11 y el botón se va.
- **Textos:** R1-R11, firma nº52 (SCRUM-1656 c.23198), registro `docs/microcopy/2026-12-04-SCRUM-1941-borrado-en-bloque.md`.
  «Cancelar», «Eliminar», «Cerrar», «Esto no se puede deshacer.», los motivos y el genérico son los de SCRUM-1868,
  leídos de `window.borrarCliente.TEXTOS`.

## Tests

- `tests/scrum1941-borrado-en-bloque.test.mjs` (por la ruta real con el doble de la casa; FK RESTRICT imitadas).
  **Rojo primero, medido sobre `origin/main` 94ede414a:** 6 de 7 en rojo (el control del banco, verde), entre ellos
  «🔴 en bloque NO borra un cliente con factura». Tras la obra: 7/7.
  Mutaciones: catálogo → `tests/scrum1941-borrado-en-bloque.test.mjs`
- `tests/scrum1941b-borrado-en-bloque-pantalla.test.mjs`: frases (singular/plural, 1000 sin millares, cero no se
  dice), cada texto con su firma en la línea y en el registro, y dónde se ofrece cada botón. 4/4.

## Aceptación → dónde se ve

| aceptación (literal) | dónde se ve |
|---|---|
| cada importación guarda su LOTE (qué clientes creó) | `tests/scrum1941-borrado-en-bloque.test.mjs` («ejecutar guarda el MISMO lote…») |
| el resumen post-importación ofrece «Deshacer esta importación» | `tests/scrum1941b-borrado-en-bloque-pantalla.test.mjs` · yaqu.app tras el ALTER y el merge: PENDIENTE |
| borra SOLO los creados por ese lote que sigan sin uso — los usados se listan y se quedan | `tests/scrum1941-borrado-en-bloque.test.mjs` («deshacer borra SOLO los del lote…») |
| en la lista de Clientes, selección múltiple + «Borrar seleccionados» con confirmación que dice cuántos y cuáles no se pueden (en uso) | `tests/scrum1941-borrado-en-bloque.test.mjs` (previa) · `tests/scrum1941b-…` · yaqu.app: PENDIENTE |
| Multi-tenant estricto (req.merchantId) | `tests/scrum1941-borrado-en-bloque.test.mjs` (trampas de B con el mismo número y la misma cadena de lote) |
| borrado solo de clientes SIN documentos | «🔴 en bloque NO borra un cliente con factura» |
| Textos nuevos → firma | firma nº52, `docs/microcopy/2026-12-04-SCRUM-1941-borrado-en-bloque.md` |

## 8-dic · la cola a verde (S3)

- Merge de `origin/main` (50787fcf7) con UN conflicto en `docs/legal/AUDITORIA_CAMINO_EMISION.md`,
  eslabón 8: las dos ramas movían la cita de `model VfSubmission` (1940 +7, 1941 +9). MEDIDA en el
  esquema mergeado: `prisma/schema.prisma:2048`; la cita de 1941 va encima de la de 1940. La del
  eslabón 4 (998-1004) se comprobó contra el esquema mergeado: mismas líneas que main citaba en 989-995.
- Rojos REALES de la rama:
  · **dashboard-colision** — `borradoEnBloque.js` en el índice y no en `SCRIPTS_DEL_DASHBOARD`: añadido.
  · **scrum1185** — las dos rutas de lote sin consumidor VISIBLE: `ofrecerDeshacer` las llamaba con la
    ruta en una variable («llamada opaca»). Ahora el literal va en cada `apiRequest`.
  · **scrum411** — `MAX_IDS_EN_BLOQUE` exportado y sin lector fuera de su módulo: deja de exportarse.
  · **scrum1955** (test nuevo de main) — al acabar la importación con `lote`, `ofrecerDeshacer` usaba
    `elemento.before(…)`, que el DOM del banco no tiene: la excepción caía en el `catch` y la lista no se
    recargaba. Ahora `insertAdjacentElement('beforebegin', …)`, mismo efecto en el navegador.
- Local tras el arreglo: los 4 que leen `importadorVistaPrevia` + colisión + 1185 + 411 + 652d + 683b + los de la rama: 96/96.

## 8-dic · los rojos que quedaban (S2, run 48122243053)

- **scrum582** — la barra ofrece TRES acciones en bloque, no dos. El test se AMPLÍA (no se afloja): la lista
  sigue siendo exacta, ahora `Añadir etiqueta · Quitar etiqueta · Eliminar seleccionados`. El sí de las dos de
  etiquetar sigue siendo SCRUM-1135 c.17449; la tercera la pidió el fundador el 4-dic («no puedo borrar clientes
  de forma fácil desde fuera o en bloque por si lo he importado mal») y su texto es R1 de la firma nº52
  (SCRUM-1656 c.23198; delegación registrada en c.23260). No envía mensajes: la regla 28 no aplica.
- **scrum698** — `renderCustomersView` 89 → 90: el `button.barra-seleccion-eliminar`, declarado por identidad.
- **scrum783** — `btnEliminarSeleccion.dataset.accion = "eliminar-seleccion"` caía en el detector de
  «selección colgada del DOM». Nadie leía ese atributo (los botones hermanos de 1135 no lo llevan): fuera.
- **scrum352** — el censo de clases de botón no leía `borradoEnBloque.js` (helper local `el` con la clase en
  variable). Los tres botones del modal se escriben ahora `createElement('button', 'btn …', texto)` con la
  clase LITERAL, la forma que el censo reconoce; mismo DOM.
- **guard:lista-trabajos** — «Clientes ha cambiado MÁS de lo declarado». Pieza nueva `PIEZAS_1941`: el botón
  exacto, una vez, citando c.23198 y c.23260. La pieza de SCRUM-1135 NO se toca (sigue exigiendo su bloque con
  sus dos botones y nada más dentro).
- **guard:portal-en-la-ficha** (no estaba en el diagnóstico) — su banco no cargaba `borradoEnBloque.js`, que
  la lista lee al pintar: la lista lanzaba y no pintaba «Portal». Se carga la dependencia REAL, antes de
  `customersView.js`, como en `index.html` (mismo arreglo que SCRUM-1905b con el importador).
- Local: los 6 tests (+ scrum1135*) 64/64; los dos guards de navegador, salida 0.
- **No es de esta rama:** `meta-guard · parte 3` cae por `scrum1925-ia-disponible` MUDO, y cae igual en el CI
  de `main` (run 48129430171) y en otras ramas. Avisado al orquestador.
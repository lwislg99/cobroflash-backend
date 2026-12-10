# SCRUM-2017 · El panel «+ Gastos de este trabajo» del editor ofrecía un gasto YA FACTURADO

**Medido contra:** `origin/main` = `b47621efcb772615fd55ac5e27d91c1cc408e602` · 2026-12-10T23:20:03Z (hora de GitHub; S2, worktree `C:/yaqu-wt/s2-11dic-2017`, rama `scrum-2017-gasto-facturado-en-editor`)

A9: comprobación → `tests/scrum1387-banco-nuevo-va-al-catalogo.test.mjs`

El primer `pre-push` salió ROJO por tres cosas mías: el guion de mutación llevaba su propia lista, el registro no tenía «Medido contra» y el test filtraba comentarios. Las cazaron ese guard, `tests/scrum267-ancla-de-medicion.test.mjs` y `tests/scrum700-filtros-de-comentario.test.mjs`. Se arreglaron en el código, no en los guards.

**Skill UI:** cargada (`yaqu-premium-ui`). Sin CSS nuevo: la fila facturada reutiliza `gastos-editor__fila--valorado` y `gastos-editor__valorado`, las de la fila «✓ en el presupuesto {N}».

## El defecto

Hallazgo de S4 verificando SCRUM-1980 (yaqu.app, +qa/46, trabajo 77): desde «Presupuesto del trabajo», el editor montaba el panel de SCRUM-1898b y ese panel ofrecía CON CASILLA el gasto 16, ya facturado en F260006. `public/dashboard/js/gastosEnElEditor.js` solo miraba `valoradoEn`. Riesgo: cobrar dos veces un gasto entrando por el editor. La pantalla de 1980 ya lo bloqueaba.

**PASO 0, corrido:** el test nuevo, antes del arreglo, en el banco de vistas: 7 de 10 en rojo. El panel pintaba «Tubería cobre 22 mm (QA-1980) · Coste 46,00 € · Precio al cliente» con su casilla, igual que la captura de S4. Commit del rojo: `e95e19bbe860cfb330dd04070ec838692c03150a`.

## Qué devuelve ya la API (leído, sin tocar `src/`)

- `GET /admin/jobs/:id/gastos` (la que alimenta el panel) devuelve la fila de `listExpenses`, y `CAMPOS_DE_LA_LISTA` proyecta `invoiceId` desde SCRUM-1980 F2. **El candado no necesitaba servidor.**
- Lo que esa ruta NO trae es el **número** de la factura. Lo trae `GET /admin/jobs/:id/facturable` (`facturadoEn.numero`, solo admin), la misma fuente que usa la pantalla de 1980. El panel solo se monta para `puedeVerEconomia` (que es `rol === 'admin'`), así que puede pedirla.

## El arreglo (solo `public/`)

- `sinFacturar(g)`: el gasto solo se ofrece si `invoiceId` viene y es `null`. Si falta, no se sabe y no se ofrece (fail-closed, como ya se hacía con `valoradoEn`).
- `estaFacturado(g)`: con `invoiceId` no nulo, la fila sale **sin casilla ni precio**, con el texto R8 de 1980 (`TEXTOS_PRESUPUESTO_DEL_TRABAJO.motivo.facturado` → «Facturado en {número}»). Va sin enlace a la factura: salir del editor dejaría el documento a medias.
- `/facturable` se pide **solo si hay algún gasto facturado**. Si falla, la fila sigue bloqueada y sale sin número. Lo que falta entonces es el número, no el candado.

**Textos:** ninguno nuevo. Se usa el R8 que ya pinta 1980 para el mismo caso (regla 39).

## Editor de factura (medido)

`renderDocumentoSueltoView` llama a `renderQuotesView(container, null, true)`: nace sin `template.deTrabajo`, así que **hoy no monta el panel ni pide los gastos**. Lo mide el test ③ al ejecutar el editor entero. Si un día lo monta, la pieza bloquea igual: el test ③ la monta a mano con `documentoSuelto: true`.

## Evidencias

| aceptación (literal) | dónde se ve |
|---|---|
| Un gasto con `facturadoEn` (invoice_id no nulo) NO sale con casilla en «+ Gastos de este trabajo», ni en el editor de presupuesto ni en el de factura. Se ve en un test del banco de vistas con un gasto facturado, y en yaqu.app (+qa/46, trabajo 77): el gasto 16 no se ofrece. | `tests/scrum2017-gasto-facturado-en-editor.test.mjs` ① (presupuesto) y ③ (factura: medido que no monta, y la pieza en modo factura bloquea). **yaqu.app: NO HECHO**, la rama no está empujada (falta el GO del fundador). Después del merge: QA en +qa/46, trabajo 77. |
| Si la lista no trae el dato `facturadoEn`, ese gasto no se ofrece (fail-closed, como ya hace con `valoradoEn`). Se ve en un test. | `tests/scrum2017-gasto-facturado-en-editor.test.mjs` ② |
| Que el servidor rechace en el guardado/emisión un gasto ya facturado: decidir si entra aquí o en ticket aparte (es camino de emisión, regla 40). | NO HECHO aquí → carril S1 (camino de emisión, regla 40). Lo decide el orquestador. |

**Tandas:** el test nuevo + vecinos (1898b, 1980 ×4, 1998, 370, 719): 9 ficheros, 126 pass, 0 fail. La fixture `G()` de 1898b gana `invoiceId: null`, que es lo que el servidor manda desde F2. Sin ese campo, el panel nuevo no ofrecería esas filas (fail-closed). No se toca ninguna aserción.

Mutaciones: catálogo → tests/scrum2017-gasto-facturado-en-editor.test.mjs
Mutaciones: una vez → docs/master/evidencias/SCRUM-2017/mutar-2017.mjs

Las tres mutaciones mueren, con la base sin mutar a 10/10: quitar `sinFacturar` de `ofrecibles` (4 fallos), tratar `invoiceId` ausente como «sin facturar» (1 fallo) y no pintar la fila facturada (4 fallos). El fichero queda restaurado.

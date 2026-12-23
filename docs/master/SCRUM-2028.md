# SCRUM-2028 · Editor de presupuesto: el panel «Estado del presupuesto» decía «DRAFT» en inglés

## SCRUM-2028 · S2 · el panel lee la etiqueta oficial de la lista · rama `scrum-2028-estado-presupuesto-editor`

**Medido contra:** `origin/main` = `daf32a0e9a438a13ef5b5b35914ca8ee72110f09` · 2026-12-21T18:52:01Z (cabecera `Date:` de GitHub)

**Skill UI:** cargada

A9: sin fallo que generalice — el defecto no es mío (SCRUM-820 no miraba el editor); lo que podía salir mal, la rama de aprobación cayendo a «—», lo vigila el caso ② de la prueba.

Mutaciones: catálogo → `tests/scrum2028-estado-del-presupuesto-en-el-editor.test.mjs`

### Qué pasaba

Hallazgo de la S6 (cuenta +qa, 11-dic): después de «Generar presupuesto», la columna derecha decía «Presupuesto #18 · DRAFT»,
y la lista decía «BORRADOR» del mismo presupuesto. `setResult` (`public/dashboard/js/quotesView.js`) pasaba el estado a
mayúsculas por su cuenta (`(data.status || "draft").toUpperCase()`) en vez de leer de `quoteStatusMeta` (`api.js`), la
etiqueta oficial que SCRUM-820 dejó en un solo sitio y que ya leen la lista, la ficha e Inicio. Los guards de SCRUM-820 no
lo vieron: miran cuatro pantallas con nombre (lista, Inicio, ficha y Equipo) y el editor no es ninguna de ellas.

Pasaba lo mismo tras enviar: «SENT». Y la rama de «pendiente de aprobación» mandaba al panel el rótulo ya escrito
(«Pendiente de aprobación»), no el estado. Salía en mayúsculas porque se le hacía `toUpperCase()` en el JS, no con el CSS.

### Qué cambia

- `setResult` lee `window.quoteStatusMeta(estado)` y pinta su `label` con su `pillClass`: el mismo rótulo y el mismo color que la
  lista. El CSS de `.status-pill` lo pone en mayúsculas («BORRADOR»), igual que en la lista.
- La rama de aprobación pasa el estado (`pending_approval`), no el rótulo. Si solo se hubiera cambiado la píldora, la pieza
  oficial habría pintado «—» en ese caso: un rótulo no es un estado. El caso ② de la prueba está para eso.
- Ningún texto nuevo: los rótulos son los de `quoteStatusMeta`, que ya están en producción. No cambia el CSS.

### Aceptación → dónde se ve

| aceptación | dónde se ve |
|---|---|
| tras «Generar», el panel dice lo que dice la lista («Borrador»), no «DRAFT» | `tests/scrum2028-estado-del-presupuesto-en-el-editor.test.mjs` ①; en rojo antes del arreglo («DRAFT»), en verde después |
| un presupuesto que nace pendiente de aprobación sigue diciéndolo, y no «—» | misma prueba, caso ② (antes: «PENDIENTE DE APROBACIÓN» escrito en el JS; después: el rótulo de la lista con su clase) |
| tras enviarlo, «Enviado» y no «SENT» | misma prueba, caso ③ |
| en yaqu.app, con la cuenta +qa, a 390 y 1440 px | QA tras el despliegue (en el comentario de Jira, con capturas) |

Antes del arreglo: 1 de 4 en verde (solo el suelo); después, 4 de 4. Vecinos: `scrum820-estados-en-castellano` 12 de 12 y
`scrum1274-presupuesto-desde-el-trabajo` 3 de 3. Mutaciones del catálogo, corridas a mano con la base en verde (población 4): 2 de 2
tumban su caso declarado.

### Otros sitios que enseñan el estado en crudo (apuntados, NO arreglados aquí)

Barrido de `public/dashboard/js/` el 21-dic sobre este árbol. Lo he **leído en el código, no lo he medido en pantalla**:

1. **Buscador global** (`globalSearch.js`, `pill()`): su diccionario no tiene `pending_approval` (presupuesto) ni `annulled`
   (factura). Esos dos caen a `|| status` y, con `text-transform: uppercase`, saldrían «PENDING_APPROVAL» y «ANNULLED».
   Además es una de las dos copias del diccionario que SCRUM-820 dejó censadas.
2. **Ficha del cliente, tabla de facturas** (`customerDetailView.js`, `STATUS_LABELS[inv.status] || inv.status`): no tiene
   `annulled`, así que una factura anulada saldría «ANNULLED». En la tabla de presupuestos de esa ficha no hay crudos, pero sí
   rótulos distintos de la lista: «Pend. aprob.» y «Caducada», donde la lista dice «Pendiente de aprobación» y «Caducado». Son
   las «tres formas vivas» que SCRUM-820 ya reportó para firma.
3. **Albaranes** (`albaranesView.js` en la lista, `albaranDetailView.js` en la ficha): pintan el valor del modelo tal cual
   (`borrador` · `emitido` · `firmado`). Está en castellano y es a propósito (lo dice su comentario), pero un estado nuevo
   saldría en crudo.
4. **Peticiones de presupuesto** (`quoteRequestsView.js`): cae a `req.status` si no lo conoce. Hoy cubre los tres valores del
   servidor (`pending` · `read` · `done`), así que hoy no se ve ninguno en crudo.
5. **`invoiceStatusMeta`** (`api.js`) y **`metaDelSemaforo`** (`invoicesView.js`): un estado desconocido sale con su código en
   mayúsculas. Es a propósito y está documentado: lo prefieren a disfrazarlo del estado más inocente.

Los dos primeros son del carril S2 y tienen víctima posible hoy (presupuestos pendientes de aprobación en el buscador y facturas
anuladas). Decide el orquestador si se abre ticket.

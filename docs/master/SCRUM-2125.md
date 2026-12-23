# SCRUM-2125 · Estados en crudo en el buscador global y en la ficha del cliente

## SCRUM-2125 · S2 · cada fila lee la etiqueta oficial de su documento · rama `scrum-2125-estados-en-buscador-y-ficha`

**Medido contra:** `origin/main` = `7c659f3dfc1c797292fe4b90848609278dab6dc2` · 2026-12-21T20:05Z (hora de la máquina)

**Skill UI:** cargada

A9: sin fallo que generalice — el defecto venía censado desde SCRUM-820. Lo que podía salir mal al arreglarlo, cruzar la pieza de presupuestos con la de facturas, lo vigilan los cuatro casos de la prueba.

Mutaciones: catálogo → `tests/scrum2125-estados-en-buscador-y-ficha-del-cliente.test.mjs`

Mutaciones: catálogo → `tests/scrum820-estados-en-castellano.test.mjs`

### Qué pasaba

`globalSearch.js` y `customerDetailView.js` llevaban cada uno su propio diccionario, uno solo para presupuestos y facturas:

- **Buscador:** sin `pending_approval` ni `annulled`. Un presupuesto pendiente de aprobación salía «PENDING_APPROVAL» y una
  factura anulada, «ANNULLED». Además decía «Pagada» y «Caducada» de un presupuesto.
- **Ficha del cliente:** una factura anulada, «ANNULLED»; una vencida, «Caducada». Y del presupuesto, «Pend. aprob.», «Caducada» y
  «Pagada», donde la lista dice «Pendiente de aprobación», «Caducado» y «Pagado».

### Qué cambia

- Los presupuestos leen `quoteStatusMeta` y las facturas `invoiceStatusMeta` (las dos en `api.js`): rótulo y clase de píldora.
- La píldora del buscador usa las clases `.status-pill` de la hoja en vez de un `style=` en línea con colores propios. Los trinquetes
  de SCRUM-1773 (563 → 562) y SCRUM-1866 (20 → 19 en ese fichero) se recongelan aquí, porque la cifra baja.
- **Ningún texto nuevo:** todos los rótulos ya estaban en producción en esas dos piezas.

### El suelo de SCRUM-820

Al quitar las dos últimas copias, el censo de copias del diccionario queda en cero, y su prueba de suelo exigía al menos una.
**Suelo sustituido por control positivo, aprobado por el orquestador el 21-dic (regla 41: el trinquete llegó a 0).**

- El mismo barrido corre sobre una copia sembrada (cuenta 1; con dos, 2) y sobre la copia dentro de un comentario (cuenta 0).
- Tiene que haber mirado al menos 90 ficheros; hoy mira 108. Mirar 0 es rojo.
- «Nadie estrena una copia NUEVA» no se toca y queda en 0 permitidas.
- El barrido pasa a `tests/_copias-del-diccionario.mjs` para poder mutarlo aparte. Romper su expresión, o hacer que no mire ficheros,
  tumba el control positivo: son las dos mutaciones del catálogo de `scrum820`.

### Aceptación → dónde se ve

| aceptación | dónde se ve |
|---|---|
| el buscador dice de un presupuesto lo que dice la lista, también pendiente de aprobación | `tests/scrum2125-estados-en-buscador-y-ficha-del-cliente.test.mjs` ① (8 estados) |
| el buscador dice «ANULADA» de una factura anulada, no «ANNULLED» | misma prueba, ② (4 estados) |
| la ficha del cliente, igual en sus dos tablas | misma prueba, ③ y ④ |
| las entradas del censo de copias se borran, no se ponen a 0 | `tests/scrum820-estados-en-castellano.test.mjs`, `CENSO_DE_COPIAS` vacío |
| en yaqu.app, con la cuenta +qa, a 390 y 1440 px | QA tras el despliegue (en el comentario de Jira, con capturas) |

Antes del arreglo: 1 de 5 en verde (solo el suelo). Después, 5 de 5.
- **Rojo del CI (21-dic, trozo 2):** SCRUM-262, el cliente de muestra del test llevaba un móvil de rango ordinario; pasa al rango imposible
  (`34000000001`). Solo cambia el dato del test.

## SCRUM-2125b · S2 · en el móvil, el estado y «Ver →» caben en la ficha del cliente · rama `scrum-2125b-pildora-estado-en-movil`

**Medido contra:** `origin/main` = `e7a71c1789201fbfdef36f2187be8a276b689776` · 2026-12-21T22:10Z (hora de la máquina)

Versión: mantenimiento (SCRUM-1859)

**Skill UI:** cargada

A9: sin fallo que generalice — la QA en yaqu.app del primer PR cazó el corte antes de cerrar el ticket, que es para lo que está; la prueba del primer PR ya decía que no medía el ancho.

Mutaciones: catálogo → `tests/scrum2125b-juzgar-estado-en-la-ficha.test.mjs`

### Qué pasaba

En la QA a 390, «PENDIENTE DE APROBACIÓN» salía cortado en la pestaña de presupuestos y «Ver →» quedaba fuera de la vista. Medido con
el panel real y un documento por estado (`scripts/guard-estado-en-la-ficha.mjs`):

| a 390 px | presupuestos | facturas |
|---|---|---|
| lo que la tabla sobra de su caja | 156 px | 156 px |
| dónde acaba «Ver →» (la vista acaba en 377) | 514 | 507 |

**Facturas también se salía**, y «Ver →» quedaba fuera en todas las filas, no solo en la del rótulo largo. La causa común es que la tabla
no baja de 520 px (`.table-scroll .table`) y sus celdas no parten en el móvil.

### Por qué no se parte la celda en dos líneas

Era el arreglo propuesto, y se midió: quitando el mínimo de 520 px y dejando partir la celda, la píldora se rompe letra a letra (51 px de
ancho y 131 de alto) y la tabla todavía sobra 8 px en presupuestos y 102 en facturas.

### Qué cambia

- Las dos tablas llevan `table--cards-mobile`, el patrón que ya usan las listas de Presupuestos y de Facturas, y cada celda, su clase
  (`cell-id`, `cell-date`, `cell-amount`, `cell-status`, `cell-actions`). Hasta 640 px cada documento es una tarjeta.
- Una regla de CSS y ningún texto nuevo. El cambio de arreglo lo aprobó el orquestador el 21-dic-2026, para las dos pestañas.
- A 390: la tabla sobra 0 px, el rótulo va entero en una línea y los botones siguen en 30 px de alto (SCRUM-1845 c.22728). A 1280, las posiciones de
  píldoras y botones son las mismas que antes.

### Aceptación → dónde se ve

| aceptación | dónde se ve |
|---|---|
| a 390 y a 1280, 0 desbordes en las dos pestañas | `scripts/guard-estado-en-la-ficha.mjs` ① y ②, por `guards:visuales` |
| «Ver →» y el estado, dentro de la vista | el mismo guard, ③. En rojo antes del arreglo: 18 hallazgos |
| en yaqu.app, con la cuenta +qa, a 390 | QA tras el despliegue (en el comentario de Jira, con capturas) |

- **Rojo del CI (21-dic, trozo 1; arreglado el 23-dic):** SCRUM-1850 c). La regla compartida de las tarjetas subía «Ver →» a 44 px y
  la decisión c.22728 lo deja en 30. Se acota en el CSS con `.c360-documentos`, la clase de estas dos tablas; el test no se toca.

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

# SCRUM-2180 — La columna «Estado» de los CSV dice lo mismo que la pantalla

**Rama:** `scrum-2180-estado-legible-en-csv` · 23-dic-2026
**Medido contra:** `origin/main` = `a47acd2554fdcd12721622b4906273450411fb05` · 2026-12-23T21:54:34Z
A9: sin fallo que generalice — era la clave guardada puesta a la vista, la misma familia que SCRUM-820 y SCRUM-2125.
Mutaciones: catálogo → `tests/scrum2180-estado-legible-en-los-csv.test.mjs`

## Qué pasaba

Facturas, cobros, trabajos y presupuestos exportaban el valor guardado: «paid», «pendiente_agendar», «pending_approval».

## Qué cambia

- La celda «Estado» de los cuatro CSV, sueltos y dentro del paquete ZIP, lleva el rótulo de la pantalla. Los mapas viven en un
  solo sitio del servidor, `src/modules/exports/domain/rotulosDeEstado.ts`.
- Facturas, presupuestos y trabajos copian `invoiceStatusMeta`, `quoteStatusMeta` y `jobStatusMeta` (`api.js`). La prueba ejecuta
  esas piezas y cae si una clave o un rótulo se separan, en cualquiera de los dos lados.
- Un cobro no tiene píldora propia en el panel. Se usan rótulos que ya estaban: «Pagado», «Pendiente» y «Caducado», los que la
  lista de Presupuestos pone al estado de su cobro; «Cobro cancelado», el de la ficha de la factura; «Pago fallido», el del recibo.
- **Ningún texto nuevo.** Un estado que no se conoce sale tal cual.

## Lo que se decidió con los estados que la pantalla calcula

- **«Cita pasada» (Trabajos):** no es un estado, es una marca junto a la fecha. El CSV dice «Por hacer» y la fecha va en su columna.
- **«VENCIDA» (Facturas):** es un estado guardado (`expired`), no se calcula por fecha. Se traduce sin más.
- **Presupuesto en borrador con cobro:** la lista lo pinta «Pagado», «Pendiente» o «Caducado» según el cobro; la ficha dice
  «Borrador». El CSV traduce lo guardado: «Borrador». Copiar lo de la lista pedía cambiar la consulta.

## Lo que no se toca

Ninguna otra columna, importe ni fila, ni el filtro `?status=`, que sigue buscando por la clave. Los libros fiscales y la copia de
portabilidad quedan fuera. Nada de YaQu vuelve a leer esta columna: los importadores no tienen campo de estado.

«Por hacer» junta `pendiente_agendar` y `agendado`, igual que la pantalla: en el CSV se distinguen por «Fecha prevista».

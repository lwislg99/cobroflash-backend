# Por qué el presupuesto del trabajo no entra en su factura

**Aprobado por el orquestador por delegación del fundador** el 2026-12-24 — SCRUM-1233 comentario 24821.

Los pinta «¿Qué entra en la factura?» (la factura del trabajo), en la fila del presupuesto que el servidor no deja
facturar por ahí. Fuente: `TEXTOS_FACTURA_DEL_TRABAJO` en `public/dashboard/js/presupuestoDelTrabajo.js`.

## Los nuevos, literal

> Se cobra por tramos: factúralo desde el presupuesto.

> Lleva suplidos y no puede ir en la factura del trabajo.

> Tiene una línea sin IVA que no puede ir en la factura del trabajo.

> Incluye un gasto que ya está facturado.

> Incluye un gasto de otro trabajo.

> No se puede añadir a esta factura.

Aprobado en el mismo comentario y aún sin aplicar: el añadido «(anulada)» detrás de «Facturado en {número}», cuando la factura
está anulada. Espera a que el servidor mande el estado de esa factura (SCRUM-1233u).

## Los que ya existían, sin cambiar una letra

«Facturado en {número}», «Otro cliente» y «Sin precios» (SCRUM-1656 comentario 23278), y la frase del descuento global con
varios tipos de IVA (SCRUM-887 comentario 15698).

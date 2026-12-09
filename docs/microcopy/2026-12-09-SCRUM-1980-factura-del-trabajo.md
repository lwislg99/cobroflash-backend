# SCRUM-1980 (Fase 2) · «Factura del trabajo» — textos de la pantalla

**Aprobado por el orquestador por delegación del fundador** el 9-dic-2026 — SCRUM-1656 comentario 23292,
sobre la lista literal que mandó S1 para la Fase 2 de SCRUM-1980. Todos tal cual.
Ninguno va en un documento al cliente: son textos del panel. La factura que se emite lleva las líneas
de los partes y los conceptos de los gastos, que escribe el profesional.

| id | texto | dónde |
|---|---|---|
| R1 | Factura del trabajo | botón del «⋯» de la ficha del trabajo (solo admin, solo en modo factura) |
| R3 | ¿Qué entra en la factura? | título de la pantalla |
| R18 | Revisar y emitir | primaria de la selección |
| R19 | ¿Emitir la factura de este trabajo? Una factura emitida no se puede cambiar. | pregunta de la revisión (en línea en `presupuestoDelTrabajo.js`, para el censo de SCRUM-601) |
| R21 | Algo de lo elegido se ha facturado mientras tanto. Vuelve a cargar la lista. | aviso al 409 `trabajo_algo_ya_facturado`; «Cancelar» vuelve a cargar la lista |
| R23f | Este trabajo no tiene partes firmados ni gastos por facturar. | vacío |

**Reutilizados, sin reescribir:**
- «Emitir factura», «Factura emitida» y el error al emitir: de `rotulosDelDocumento` (`accionPrimaria`, `avisoEmitido`, `errorAlEmitir`).
- «Cancelar»: la confirmación de la factura del parte (`parteDetailView.js`).
- «Facturado en {número}» (R8 de c.23278): ahora también en el gasto ya facturado.
- «IVA»: el rótulo de la columna de IVA de la factura, puesto al selector de IVA de cada gasto (tipos de `tiposDeIva`, con el del documento preseleccionado).
- Los textos del pie, del gasto (coste, «(ticket)», precio al cliente, «pon un precio») y de los motivos: los de la Fase 1 (c.23278 y SCRUM-1898b).

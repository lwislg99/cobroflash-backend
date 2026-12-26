# El cliente lee que el IVA del 10 % depende de cómo pague

**Aprobado por el fundador** el 2026-12-26 — SCRUM-1804 comentario 24939.

Lo escribió Luis en la ventana del orquestador el 2026-12-26T17:59:39Z (uuid cf5cc8ab-7063-4f72-a2c3-ffca49cbc2b0): «sí, avisa al
cliente del IVA del 10 % en el presupuesto con esos textos, y súbelo con sus pruebas».

**Dónde se pintan:**
- Página del cliente, antes de la firma: `src/modules/system/app/routes/quoteDecisionLanding.routes.ts` (`TEXTOS_IVA_10_CLIENTE`).
- «Así lo verá el cliente», en el editor: `public/dashboard/js/tiposDeIva.js` (`COPY_IVA_10_CLIENTE`), pintado por `quotesView.js`.
- La frase del profesional: debajo del aviso del 10 % en los ajustes de la línea, solo en presupuestos.

Solo negocios de España y solo con alguna línea al 10 %.

## Textos aprobados, literales

Con hueco (el guard no lo cruza):

> En reformas y reparaciones de vivienda, el 10 % solo se aplica si pagas con tarjeta, transferencia bancaria, cheque nominativo o ingreso en cuenta. Si piensas pagar en efectivo, háblalo antes con {Negocio}.

Fijos:

> El IVA del 10 % depende de cómo pagues

> Tu cliente también lo verá en el presupuesto, antes de firmar.

`{Negocio}` es la razón social, o el nombre, o «el profesional», como en el resto de esa página.

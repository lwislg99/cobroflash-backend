# El cliente lee que el IVA del 10 % depende de cómo pague

**Aprobado por el fundador** el 26-dic-2026 (17:59:39Z, ventana del orquestador, uuid
`cf5cc8ab-7063-4f72-a2c3-ffca49cbc2b0`) — SCRUM-1804, registrada en SCRUM-1656 comentario 25024. Su frase: «sí, avisa al cliente del IVA
del 10 % en el presupuesto con esos textos, y súbelo con sus pruebas».

El comentario 25024 lo escribe el orquestador y transcribe la frase con su hora y su uuid (leído en Jira el 26-dic); los tres textos
los transmitió con el encargo. El comentario 24939 de SCRUM-1804 es la propuesta del 24-dic y no la firma:
lo escribe el orquestador, espera la frase de Luis y no lleva los textos.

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

# SCRUM-2155 · el estado, con palabras, en las fichas de factura y presupuesto

**Aprobado por el orquestador por delegación del fundador** el 2026-12-23 — SCRUM-2155 comentario 24188.

**Aplicado en el mismo acto** (regla 30). Es una firma del orquestador (delegación general de SCRUM-1656 c.21978),
NO del fundador. Llegó por mensaje de sesión; el comentario 24188 es la copia, escrita por la S2. Salen del boceto
de SCRUM-2154, que el fundador aprobó en el panel, menos «Enviada por WhatsApp y por correo.», que es nuevo.

## Texto aprobado, literal

Rótulo del importe, en lugar de «Total»:

> Te falta por cobrar

> Cobrado

> Factura sin efecto

Frase de estado:

> No consta que la hayas enviado desde YaQu.

> No consta que lo hayas enviado desde YaQu.

> Enviada por WhatsApp.

> Enviada por correo.

> Enviada por WhatsApp y por correo.

> Vence el {fecha}.

> No hay que cobrarla. Sigue guardada, no se ha borrado.

> Cobrado {importe} de {importe}

## Condiciones de la firma

- Junto a «Te falta por cobrar» va lo pendiente. Si no llega del servidor, no se calcula en la pantalla: queda «Total».
- «Enviada…» solo con un envío registrado de ese documento que no haya fallado.
- «Vence el» solo sin cobrar y sin haber vencido.
- «No hay que cobrarla…» no sale en una rectificativa ni en un justificante.

## Dónde se pinta

- `public/dashboard/js/invoiceDetailView.js` y `public/dashboard/js/quotesDetailView.js`, bloque de resumen.

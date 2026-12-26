# Los textos del cliente cuando el negocio tiene las facturas apagadas

**Aprobado por el orquestador por delegación del fundador** el 2026-12-26 — SCRUM-1656 comentario 24917.

Salen sólo en modo `receipt`. Con las facturas encendidas siguen los de siempre: la ficha
`2026-09-21-SCRUM-967-enlace-del-portal.md` vale para ese modo. El del aviso de privacidad del parte lleva ficha propia,
`2026-12-26-SCRUM-2102-privacidad-del-parte.md`.

El fundador dio además su permiso para subirlos, en la ventana del orquestador, el 2026-12-26T17:58:46Z, uuid
`1f05c061-a1b5-48bf-8278-3c6ab75dc380`: «sí, sube los textos para negocios sin facturas, también el del aviso de
privacidad del parte, y cambia esas tres pruebas».

## Página de firma del presupuesto, tras firmar

`src/modules/system/app/routes/quoteDecisionLanding.routes.ts`, ranura `sinPago`:

> El profesional te dirá cómo pagar.

Sustituye a «El profesional te enviará la factura y las instrucciones de pago por su cuenta.», que firmó Javier el
21-sep-2026 (SCRUM-1001).

## Correo del presupuesto, debajo del botón

`src/modules/messaging/domain/email.service.ts`, `sendQuoteEmail`, ranura `bajoElBotonHtml`:

> Todos tus presupuestos con {negocio} están en tu portal de cliente.

## Pie de ese correo

`src/modules/messaging/domain/emailLayout.ts`, detrás de «Enviado con YaQu — »:

> presupuestos y firma por WhatsApp

## Pantalla «¡Parte firmado!»

`src/modules/jobs/app/routes/albaranPublic.routes.ts`, `portalLinea`:

> Ahí tienes tus presupuestos con {negocio}.

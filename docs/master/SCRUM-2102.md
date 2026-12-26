# SCRUM-2102 — Con las facturas apagadas se presupuesta y se firma, y nadie pide dinero

## SCRUM-2102 · S1 · la prueba de punta a punta · rama `scrum-2102-sin-facturas-no-cobra`

**Medido contra:** `origin/main` = `2fe073f12177d9b67656b9978e854b3102f465dd` · 2026-12-24T14:10:24Z

Versión: 5.0

A9: comprobación → `tests/scrum2102-sin-facturas-no-cobra.test.mjs`

Mutaciones: con base → `tests/scrum2102-sin-facturas-no-cobra.test.mjs` (`MUTACIONES_CON_BASE`, 5 de 5 vistas en rojo con el banco)

Sólo una prueba nueva: **no cambia producto ni ningún texto**. Un negocio de España con `INVOICING_ES_ENABLED`
apagado en su fila y encendido en el servidor (la excepción del 21-nov de la regla 24), con IBAN y Bizum puestos.

| Qué se recorre | Con las facturas apagadas | Control, encendidas |
|---|---|---|
| Enviar por WhatsApp y correo, abrir, firmar (sin condiciones, todo al aceptar, 50/50, señal 30/70) | firmado y sellado · 0 facturas · 0 cobros · ningún enlace ni dato de pago | 1 factura, 1 cobro y `payment_request_es` |
| Albarán firmado en su enlace, parte firmado, trabajo terminado | al cliente sólo le llegan los mensajes del albarán | — |
| Facturar o cobrar a mano por cinco puertas | 409 `facturacion_no_disponible` | — |

### Lo que NO cumple: frases que el cliente lee y nombran el pago o la factura

Sin cambiar, porque piden firma (regla 39). La prueba las lleva contadas en `FRASES_PENDIENTES` para que no entre
ninguna más; al quitar una del producto, se borra de esa lista.

| Frase | Dónde |
|---|---|
| Condiciones de cobro («Pago completo al aceptar: …», «Señal: … · Final: …») y «La señal no es reembolsable.» | `quoteDecisionLanding.routes.ts`, `condicionesDePago` y su píldora |
| «El profesional te enviará la factura y las instrucciones de pago por su cuenta.» (firmada el 21-sep-2026, SCRUM-1001) | `quoteDecisionLanding.routes.ts`, `sinPago` |
| «Todos tus presupuestos y pagos con … están en tu portal de cliente» | `email.service.ts`, `sendQuoteEmail` |
| «presupuestos, firma y cobro por WhatsApp» (pie de los correos) | `emailLayout.ts` |
| «…este parte de trabajo y su cobro» y «Ahí tienes tus … y pagos con …» | `albaranPublic.routes.ts` |
| «…el IVA y la factura se emitirán conforme a la normativa vigente.» | `albaranPublicVista.ts`, `albaranPdf.service.ts` |

### Leído y no ejecutado

Los recordatorios de factura (`invoiceReminder.service.ts`) no miran el interruptor. A un negocio que nace apagado no le
afecta, porque no tiene facturas. A uno que se apague DESPUÉS de haber emitido le seguirían saliendo.

## SCRUM-2102b · S1 · los textos del cliente con las facturas apagadas · rama `scrum-2102b-textos-sin-facturas`

**Medido contra:** `origin/main` = `281639e6c442a78d3ea39cf4a7cc89a78febb34d` · 2026-12-24T14:53:47Z

Versión: 5.0

A9: comprobación → `tests/scrum2102-sin-facturas-no-cobra.test.mjs`

Mutaciones: con base → `tests/scrum2102-sin-facturas-no-cobra.test.mjs` (`MUTACIONES_CON_BASE`, 11 de 11 vistas en rojo con el banco)

Sólo en modo `receipt`; con las facturas encendidas salen las frases de siempre, y la prueba mira los dos modos.
Textos firmados por el orquestador por delegación del fundador, SCRUM-1656 comentario 24917. Fichas:
`docs/microcopy/2026-12-26-SCRUM-2102-textos-sin-facturas.md` y `…-privacidad-del-parte.md`.

**Permiso de subida.** El fundador, en la ventana del orquestador, el 2026-12-26T17:58:46Z (uuid
`1f05c061-a1b5-48bf-8278-3c6ab75dc380`): «sí, sube los textos para negocios sin facturas, también el del aviso de privacidad
del parte, y cambia esas tres pruebas». Las tres: `scrum1001` (el literal de tras firmar), `scrum967b` (la frase del correo)
y `scrum419` (la prueba nueva, declarada en el inventario de las que piden base).

| Dónde | Antes | Con las facturas apagadas |
|---|---|---|
| Página de firma, tras firmar | «El profesional te enviará la factura y las instrucciones de pago por su cuenta.» | «El profesional te dirá cómo pagar.» |
| Correo del presupuesto | «Todos tus presupuestos y pagos con …» | «Todos tus presupuestos con …» |
| Pie de ese correo | «presupuestos, firma y cobro por WhatsApp» | «presupuestos y firma por WhatsApp» |
| Aviso de privacidad del parte | «…este parte de trabajo y su cobro.» | «…este parte de trabajo.» |
| Parte firmado | «Ahí tienes tus presupuestos y pagos con …» | «Ahí tienes tus presupuestos con …» |

**Se quedan a propósito** (lista `SE_QUEDAN` de la prueba): las condiciones de cobro de la página de firma, que son lo que
cliente y profesional pactan; «…el IVA y la factura se emitirán conforme a la normativa vigente.» y los dos avisos de que
el papel no es una factura, por legales.

**Carril:** `emailLayout.ts` es de S7 (diseño y marca, `dos-equipos.md` §3); se toca por encargo del orquestador, con un
campo opcional que sólo pasa el correo del presupuesto. El resto es de S1.

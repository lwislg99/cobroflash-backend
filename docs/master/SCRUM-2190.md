# SCRUM-2190 — Una factura anulada no se recuerda ni se vuelve a pedir por WhatsApp (servidor)

**Puesto:** S1 · **Rama:** `scrum-2190-anulada-no-se-recuerda` · 24-dic-2026
**Medido contra:** `origin/main` = `b92d000f11952e08adb6df6d75456cfec06f8b32` · 2026-12-24T00:35:13Z
A9: sin fallo que generalice — dos rutas y una reserva no preguntaban por el estado; lo cierra la pieza que ya usan las pasarelas.
Mutaciones: catálogo → `tests/scrum2190-anulada-no-se-recuerda.test.mjs`

**La sospecha era cierta.** Medido con la app real y una factura anulada, sin mandar nada fuera:

| Sitio | Antes | Ahora |
|---|---|---|
| Recordar pago (`send-reminder`) | salía el WhatsApp | 409 `invoice_annulled`, sin WhatsApp |
| Reenviar (`resend-whatsapp`) | creaba un cobro nuevo | 409 `invoice_annulled`, sin cobro ni WhatsApp |
| Recordatorio automático, anulada de antes | no entraba en el lote | igual |
| Recordatorio automático, anulada a mitad de pasada | se reservaba y salía | ni se reserva ni sale |

**Sin texto nuevo:** el 409 lleva solo su código, como ya hacía `invoice_already_paid`.

**Sigue igual:** pendiente, vencida y pagada, por las dos rutas. Los otros dos sitios que mandan una factura
(aceptar un presupuesto y cobrar el resto) llaman con la factura recién creada, que nunca está anulada.

**No se toca** ni el código que anula ni el que emite.

**La original con R1 no se ha cambiado.** Medido en una base desechable con
`docs/master/evidencias/SCRUM-2190/pendiente-con-r1.mjs`: una original de 121 € sigue contando 121 € pendientes en
Inicio, en la ficha del cliente y en el resumen semanal, tenga o no rectificativa y sea por el total o parcial. La
decisión se toma en el ticket.

| Aceptación | Dónde se ve |
|---|---|
| Con una anulada, las dos rutas contestan error, no crean cobro y no llaman a WhatsApp | `tests/scrum2190-anulada-no-se-recuerda.test.mjs`, los dos primeros |
| Pendiente, vencida y pagada siguen igual | los dos CONTROL del mismo fichero |
| La pantalla no ofrece esas acciones en una anulada | NO HECHO aquí → S2, `scrum-2190b-anulada-sin-acciones-en-el-trabajo` |
| Pruebas que fallan antes del arreglo | 3 de 6 en rojo antes del arreglo |

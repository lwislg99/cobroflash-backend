# SCRUM-2191 — El enlace de pago de una factura anulada no deja pagar

**Puesto:** S1 · **Rama:** `scrum-2191-anulada-no-se-paga` · 24-dic-2026
**Medido contra:** `origin/main` = `5e03aafc5798fdde268bf8b70652efbf486e83cf` · 2026-12-23T23:28:31Z
A9: sin fallo que generalice — la puerta de cobro no preguntaba por la factura; lo cierra una sola pieza.
Mutaciones: catálogo → `tests/scrum2191-anulada-no-se-paga.test.mjs`
Mutaciones: catálogo → `tests/scrum2191b-el-bot-no-ofrece-una-anulada.test.mjs`

**La sospecha era cierta.** Anular escribe el estado de la factura y no toca su cobro, que sigue pendiente. Medido
antes del arreglo, con la factura anulada y el enlace que el cliente ya tenía:

| Puerta | Antes | Ahora |
|---|---|---|
| `/pay/invoice` (elegir forma de pago) | 200, con los botones | 404 |
| `/pay/card` | abría un cobro en Stripe | 404, sin abrirlo |
| `/pay/bank` | 200, con el IBAN | 404 |
| `/pay/bizum` | 200, con el móvil | 404 |
| `/pay/mp` | creaba el cobro en Mercado Pago | 404, sin crearlo |
| `/recibo` con el cobro pendiente | 200, con botones de pago | 404 |
| «Pagar» en el bot de WhatsApp | ofrecía ese cobro (leído en el código, no medido) | no lo ofrece |

**Qué ve el cliente:** la página que ya existe, «Este enlace no corresponde a ningún documento activo. Si esperabas un
presupuesto o un cobro, pide al profesional que te reenvíe el enlace.» Ningún texto nuevo.

**Un pago que ya llegó no se esconde.** Los avisos de Stripe y Mercado Pago, y la confirmación de un Bizum por el
profesional, siguen como estaban: el cobro queda pagado y la factura sigue anulada (SCRUM-502). «He pagado por Bizum»
sigue avisando al profesional, y un cobro ya pagado enseña su recibo.

**Lo que queda abierto.** Si el cliente ya estaba dentro de la página de Stripe o de Mercado Pago cuando se anuló, puede
terminar ese pago: vive fuera de YaQu. Cerrarlo pide caducar la sesión al anular, y eso es tocar el código que anula (STOP).

**No se toca** ni el código que anula ni el que emite.

| Aceptación | Dónde se ve |
|---|---|
| Con una anulada no se puede empezar ningún pago por ninguna vía | los dos tests de arriba |
| Con pendiente y vencida, todo igual que hoy | el primero: cada puerta se pide también con esos dos estados |
| Pruebas que fallan antes del arreglo | 7 de 11 en rojo sobre `5e03aafc5` |
| Comprobado en yaqu.app | NO HECHO → no se anula nada de verdad para probar |

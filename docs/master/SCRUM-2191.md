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

## SCRUM-2191c — La página de Stripe caduca pronto y se cierra al anular

**Puesto:** S1 · **Rama:** `scrum-2191c-cerrar-pago-de-stripe` · 24-dic-2026
**Medido contra:** `origin/main` = `23fa5f7869b8e2350e44bc77927b27ff8ecd71a4` · 2026-12-24T05:04:27Z
A9: sin fallo que generalice — era lo que SCRUM-2191 dejó abierto y declarado.
Mutaciones: catálogo → `tests/scrum2191c-al-anular-se-cierra-stripe.test.mjs`

Permiso escrito del fundador, 2026-12-24T01:05:09Z (uuid 6c656b2c-8d95-4089-87ef-8434083e6540): «cierra la página de pago
abierta al anular una factura». Solo Stripe; Mercado Pago, sin tocar.

- **Caduca a los 31 minutos** (antes, 24 horas). Stripe no admite menos de 30 y los cuenta con su reloj: el minuto de más
  cubre el viaje y el desfase. Caducada, el enlace del cliente abre otra.
- **Al anular se cierran todas las que siguieran abiertas**, cada una en la cuenta donde se creó. Va después de anular y
  fuera de su transacción, y la respuesta no lo espera. El registro fiscal de la anulación no se toca.
- **Si Stripe falla**, la factura queda anulada igual y el fallo va al log del servidor (`[annul] SCRUM-2191c …`).
- Con otra factura viva en el mismo cobro no se cierra nada: ese pago se sigue debiendo.

**Lo que queda abierto:** quien abra la página en el instante en que se anula puede tenerla hasta 31 minutos. Al
rectificar no se cierran las páginas abiertas, solo al anular.

| Aceptación | Dónde se ve |
|---|---|
| Caduca a los 31 minutos | `tests/scrum2191c-al-anular-se-cierra-stripe.test.mjs` |
| Al anular se cierran, después de anular; si Stripe falla, queda anulada y se apunta | el mismo |
| Comprobado en yaqu.app | NO HECHO → no se anula ni se cobra de verdad para probar |

## SCRUM-2191h — Que caduque la página de Stripe no mata el cobro

**Puesto:** S3 · **Rama:** `scrum-2191h-pagina-caducada-no-mata-el-cobro` · 25-dic-2026
**Medido contra:** `origin/main` = `58ec8d230185a90b3bcd631135265adeaeb27c53` · 2026-12-25T06:28:49Z
**Skill UI:** no aplica
A9: sin fallo que generalice — 2191c acortó la vida de la página sin mirar qué hacía su caducidad con el cobro.
Mutaciones: catálogo → `tests/scrum2191h-pagina-caducada-no-mata-el-cobro.test.mjs`

**Corrige a 2191c.** Arriba dice «Caducada, el enlace del cliente abre otra». **No era cierto** donde Stripe avisa de la
caducidad por `/webhooks/stripe`: ese aviso pasaba el cobro entero a `expired`, y el enlace mandaba al recibo («Enlace
caducado»), sin tarjeta, Bizum ni transferencia. Ahora sí lo es.

**A quién le pasaba (leído en el código).** Solo a las páginas abiertas en la cuenta de plataforma, que desde SCRUM-130 son
las del comercio demo. Las de un comercio con cuenta conectada avisan por `/webhooks/stripe-connect`, que no atiende
`checkout.session.expired`: ahí el cobro ya seguía pendiente. Ningún documento del repo dice si ese evento está suscrito
en Stripe; en Stripe no se ha mirado.

**Qué cambia.** En `psp.routes.ts`, un `payment.expired` con método `card:stripe` se apunta como evento
`card_session_expired`, una vez por página, y el cobro se queda como está. Pagado o cancelado siguen sin tocarse; uno
fallido se queda fallido (antes pasaba a `expired`). Un `payment.expired` de otro origen sigue caducando el cobro, que es
lo que exige `scrum1292` ⑤; hoy solo lo manda el simulador de desarrollo.

**La Parte L** deja `expired` como valor «sin transiciones fijadas»: no establece `pending → expired`.

**Lo que queda abierto:** los cobros que ya están en `expired` no se recuperan solos.

| Aceptación | Dónde se ve |
|---|---|
| Página caducada → el mismo enlace ofrece tarjeta, transferencia y Bizum | `tests/scrum2191h-pagina-caducada-no-mata-el-cobro.test.mjs` |
| Pagado sigue pagado; aviso repetido, un apunte; anulada no se paga | el mismo |
| Lo mismo contra Postgres y la app entera | Corrido a mano en el banco desechable el 25-dic-2026: en verde. No queda en el repo → ver abajo |
| Comprobado en yaqu.app | NO HECHO → pide abrir y dejar caducar una página de pago de verdad |

**La prueba contra Postgres no se sube.** Añadirla obliga a apuntarla en la lista de `scrum419`, y eso pide el permiso escrito del
fundador. La de base simulada corre siempre y recorre el mismo camino.

# SCRUM-1580 · una clave escrita por otro no acierta con lo heredado de `Object.prototype`

**Medido contra:** `origin/main` = `4eb5fdca5f3513fa05034e5885018e1da9df3b5c` · 2026-12-23T06:40:43Z

A9: sin fallo que generalice — el defecto lo describía el ticket y salió rojo a la primera.
Mutaciones: catálogo → `tests/scrum1580-claves-de-object-prototype.test.mjs`

Las tres búsquedas del ticket, con los 12 nombres de `Object.prototype` (`constructor`, `__proto__`…):

- motivo del rechazo en la página pública (`quoteDecisionLanding.routes.ts`): se perdía, o viajaba un objeto vacío;
- recuento de motivos (`getFunnelMetrics`): salía un texto en vez de un número, o el motivo desaparecía;
- unidad que devuelve la IA (`normalizarUnidad`): salía algo heredado en vez de `ud`.

**De paso**, en el mismo `metrics.service.ts`: los servicios más pedidos de Inicio (`getHomeMetrics`) y la rentabilidad por
servicio (`getServiceMetrics`) usan de clave el concepto de la línea y además ESCRIBÍAN en lo que encontraban. Un
presupuesto con una línea llamada `__proto__` dejaba `count`, `revenue` y `quoted` puestos en `Object.prototype`: en todos
los objetos del servidor, de todos los negocios, hasta el siguiente reinicio. Bastaba con que su dueño abriera Inicio (con
el presupuesto aceptado) o el informe de servicios. Misma cura: mapa sin prototipo.

| aceptación | dónde se ve |
|---|---|
| los 12 nombres dan lo mismo que una clave desconocida, en rojo antes | `tests/scrum1580-claves-de-object-prototype.test.mjs`: 5 de 6 casos en rojo antes (el sexto es el suelo), 6 de 6 después |
| el test no va por número de línea | por la app real (`/pay/quote/:token/reject`, `/admin/metrics/…`) y por la función exportada `normalizarUnidad` |
| claves conocidas y desconocidas, igual que siempre | los controles de cada caso (`price`, `otro_codigo`, `Muy caro`, `horas`, `chorrocientos`, `Pintura`) |
| la página de rechazo no lleva texto nuevo | el diff no toca HTML ni literales |

**No mirado a fondo:** quedan otros `Record<string, …> = {}` en `src/` (por ejemplo `paidViaTotals`, por método de cobro). Por
el nombre, su clave la pone el programa y no una persona; no he seguido cada una hasta su origen.

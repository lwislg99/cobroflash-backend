# La palabra que faltaba: siete frases que decían «cotización» en España

**Aprobado por el orquestador por delegación del fundador** el 2026-12-30 — SCRUM-1762 comentario 25439.

Cambian donde el menú dice «Presupuestos» (España y Argentina). En México, Colombia, Perú y Chile se quedan como están hoy.

| Nº | Dónde | Antes | Después (España) |
|---|---|---|---|
| 1 | `homeView.js:1077`, presupuesto rápido | ¿Cómo quieres cotizar? | ¿Cómo quieres hacer el presupuesto? |
| 2 | `productsView.js:797`, catálogo vacío | Con tus servicios y precios guardados, montar una cotización es cuestión de segundos gracias al autocompletado. | Con tus servicios y precios guardados, montar un presupuesto es cuestión de segundos gracias al autocompletado. |
| 3 | `quotesDetailView.js:1805`, margen | Sin gastos asignados a esta cotización. | Sin gastos asignados a este presupuesto. |
| 4 | `quotesListView.js:395`, falla «Aprobar» | No se pudo aprobar la cotización. | No se pudo aprobar el presupuesto. |
| 5 | `app.js:362`, ficha abierta sin documento | Sin cotización seleccionada | Sin presupuesto seleccionado |
| 6 | `reportsView.js:1291`, rentabilidad por servicio | Qué servicios cotizas más y cuáles cierras mejor. | Qué servicios presupuestas más y cuáles cierras mejor. |
| 7 | `reportsView.js:1318`, cabecera de la tabla | Veces cotizado | Veces presupuestado |

El 6 y el 7 no venían en el encargo: son las mismas palabras sueltas, en Informes.

## Propuestos y NO aplicados

En Informes, «Del envío al cobro»: Enviadas, Aceptadas, Facturadas, Cobradas pasarían en España a Enviados, Aceptados, Facturados, Cobrados. Una
prueba de `main` cuenta «Facturadas» entre los textos del panel (`tests/scrum601-copy-del-documento-vs-flag.test.mjs`) y cae si se cambia.

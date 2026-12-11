# «Aún no hay facturas.» en la pestaña Facturas del trabajo · SCRUM-2014e

**Aprobado por el orquestador por delegación del fundador** el 2026-12-11 — SCRUM-1656 comentario 23448.

Es una firma del orquestador (delegación general de SCRUM-1656 c.21978, con el fundador «fuera»), NO del fundador.
La propuso S2 tras medir yaqu.app (cuenta +qa/46, trabajo 112, solo GET): la pestaña «Facturas» de un trabajo sin
facturas enseñaba el botón «Factura del trabajo» y nada más (S6, SCRUM-2014 c.23394 ③). Lo escribe aquí la sesión
que lo aplica (S2).

## Texto aprobado, literal

> Aún no hay facturas.

`public/dashboard/js/jobDetailView.js`, `ROTULOS_PARTES.vacioFacturas`: el estado vacío de la sección «Facturas» de
la ficha de un trabajo, cuando el trabajo no tiene ninguna factura. Va DEBAJO de la barra de «Factura del trabajo»,
con el mismo `parrafoVacioDeSeccion` que «Aún no hay albaranes.». Es el gemelo de los dos vacíos N7 que firmó el
fundador, «Aún no hay partes.» y «Aún no hay albaranes.» (SCRUM-1686 c.21471).

No crea la sección: sin facturas y sin «Factura del trabajo» (sin facturación, o el técnico) sigue sin haber pestaña
«Facturas» (SCRUM-319).

Lo que NO dice, a propósito: dónde se factura lo aceptado del presupuesto. Eso es SCRUM-2014 c.23394 ②, que toca el
camino de emisión y necesita el GO del fundador.

# Eliminar un presupuesto: la ficha, su confirmación y los motivos del servidor · SCRUM-1897b

**Aprobado por el orquestador por delegación del fundador** el 2026-12-02 — SCRUM-1656 comentario 23106.

**Firmado por el orquestador** el 2-dic-2026 con la delegación general de firma del fundador
(**SCRUM-1656**, uso **nº28**, c.23106; la delegación en c.21978). Los propuso S2 en la obra de
SCRUM-1897b; el orquestador los firmó «tal cual». Lo escribe aquí la sesión que los aplica (S2, relevo
del 3-dic): es quien los aplicó contando que se firmaron, no la firma; la firma es el registro del uso nº28.

El comportamiento que dicen lo decidió el fundador: «1 vale» (SCRUM-1897 c.23101).

Se pintan en `public/dashboard/js/quotesDetailView.js` (`TEXTOS_ELIMINAR`) y el rótulo del botón en
`public/dashboard/js/quoteActionsRegistry.js` (`QUOTE_ACTION_ROTULOS.btnEliminar`). El servidor
(`DELETE /admin/quotes/:id`, SCRUM-1897, S1) contesta CÓDIGOS; cada código tiene aquí su frase.

## Textos aprobados, literales

T1 · el botón de la cabecera de la ficha, junto a «Archivar» (`QUOTE_ACTION_ROTULOS.btnEliminar`):

> Eliminar presupuesto

T2 · la confirmación en la página (`TEXTOS_ELIMINAR.confirmar`, en `.alert.info`):

> Se borra este presupuesto y no se puede deshacer. Si se lo enviaste a tu cliente, su enlace dejará de funcionar. Sus gastos y mantenimientos se quedan, sin presupuesto.

T3 · los dos botones de la confirmación (el primero en `btn-danger`; es el rótulo de T1):

> Eliminar presupuesto

> Cancelar

T4 · el aviso al borrar (204), antes de volver a la lista:

> Presupuesto eliminado.

T5 · 409 `presupuesto_facturado`:

> No se puede eliminar: tiene una factura.

T6 · 409 `presupuesto_aceptado`:

> No se puede eliminar: tu cliente ya lo aceptó.

T7 · 409 `presupuesto_con_cobro`:

> No se puede eliminar: tiene un cobro en marcha.

T8 · cualquier otro fallo (500, red, código desconocido):

> No se pudo eliminar el presupuesto. Inténtalo de nuevo.

T9 · 404 `quote_not_found`:

> Este presupuesto ya no existe.

## Lo que NO dicen, a propósito

- Tras un 409 NO se ofrece archivar: lo aceptado y lo facturado aún no se pueden archivar
  (`archivado.ts` solo deja draft/rejected/expired). Esa promesa se cumple en SCRUM-1917 (S1).
- T5–T7 son para la carrera: el botón solo se ofrece cuando el servidor lo va a aceptar (admin, estado
  borrable, sin facturas, sin cobro, sin aceptación).

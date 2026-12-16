# Las tres dudas de texto del editor de factura del trabajo · SCRUM-2040

**Aprobado por el orquestador por delegación del fundador** el 2026-12-15 — SCRUM-2040 comentario 23636.

Lo aplica la S4 el 2026-12-16, en `public/dashboard/js/presupuestoDelTrabajo.js`
(`TEXTOS_FACTURA_DEL_TRABAJO`). Las tres salen del editor de factura que abre «Factura del trabajo»
(SCRUM-2014 Pieza 2).

## Textos aprobados, literales

> Esta factura tiene que ir al mismo cliente que el trabajo. Cambia el cliente o factura desde el trabajo correcto.

a) · respuesta 409 `cliente_distinto_del_trabajo` de `POST /admin/jobs/:id/facturar`
(`TEXTOS_FACTURA_DEL_TRABAJO.clienteDistinto`). Sale en el aviso de siempre del editor, en lugar del
rótulo genérico; «Emitir factura» sigue encendido para reintentar con el cliente cambiado.

> Del trabajo {título} · {m} gastos

b) · la tira T2 con 0 partes elegidos: se omite el tramo de partes, igual que ya se omitía el de gastos
con 0 gastos (`TEXTOS_FACTURA_DEL_TRABAJO.delTrabajo`). Ejemplo: «Del trabajo Reforma baño · 1 gasto».

> Del trabajo · 1 parte

c) · la tira sin título de trabajo: se queda como estaba.

## Lo que queda sin firmar en esta pantalla

Nada nuevo.

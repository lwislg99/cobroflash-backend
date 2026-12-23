# SCRUM-2177 · el aviso de importe distinto, sin jerga interna

**Aprobado por el orquestador por delegación del fundador** el 2026-12-23 — SCRUM-2177 comentario 24411.

Es una firma del orquestador (delegación general de SCRUM-1656 c.21978). Solo cambian los dos finales: se quita la
referencia a un documento interno y «sigue» pasa a minúsculas. El principio de las dos frases, con las cifras, es el
que ya había.

## Texto aprobado, literal

> La factura sigue pendiente — decide: esperar el resto o ajustar con el cliente.

> Anota la devolución manual de la diferencia antes de marcarla pagada.

## Dónde se pinta

- `src/modules/system/app/routes/invoicesAdmin.routes.ts`, `POST /admin/invoices/:id/payment-anomaly`: el aviso que ve
  el profesional en la factura y en el trabajo.
- La misma frase queda en el historial del cliente. Lo ya guardado no se reescribe.

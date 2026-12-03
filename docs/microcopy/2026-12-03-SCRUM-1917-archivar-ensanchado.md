# Archivar ensanchado: el 409 del servidor

**Aprobado por el orquestador por delegación del fundador** el 3-dic-2026 — SCRUM-1656 comentario 23122
(uso nº31 de la delegación), sobre la propuesta de S1 para SCRUM-1917.

Desde SCRUM-1917 se archivan también los presupuestos enviados, pendientes de aprobación y aceptados, con
factura o con cobro. El T10 de SCRUM-1273 («sólo un borrador, uno rechazado o uno caducado») dejaba de ser
verdad; el 409 ya sólo sale para un estado que la FSM no conoce.

## Texto aprobado, literal

T10 (SCRUM-1917) · el `message` del 409 `no_archivable` de `POST /admin/quotes/:id/archivar`:

> Este presupuesto no se puede archivar.

## Dónde se pinta

- `src/modules/quotes/domain/archivado.ts`, `COPY_NO_ARCHIVABLE`, que devuelve
  `src/modules/system/app/routes/quotesAdmin.routes.ts` (parte de S1).
- La ficha del presupuesto lo enseña al fallar, por `mensajeParaPersona`, como cualquier `data.message` (parte de S2).

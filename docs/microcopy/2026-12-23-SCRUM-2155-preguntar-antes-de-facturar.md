# SCRUM-2155 ③ · preguntar antes de hacer una factura

**Aprobado por el orquestador por delegación del fundador** el 2026-12-23 — SCRUM-2155 comentario 24188.

**Aplicado en el mismo acto** (regla 30). Es una firma del orquestador (delegación general de SCRUM-1656 c.21978).
El comentario 24188 es la copia, escrita por la S2. El cambio de rótulo de «Cobrar ahora» lo decidió el fundador:
SCRUM-2155 comentario 24185.

## Texto aprobado, literal

> Generar factura

> Generar 2ª factura

> Una factura generada no se puede editar ni borrar. Repasa el importe antes de seguir.

## Dónde se pinta

- `public/dashboard/js/quotesDetailView.js`: el botón de «Siguiente paso» y la hoja que se abre al pulsarlo.
- `public/dashboard/js/quoteActionsRegistry.js`: `QUOTE_ACTION_ROTULOS.btnCobrar`, que decía «Cobrar ahora».

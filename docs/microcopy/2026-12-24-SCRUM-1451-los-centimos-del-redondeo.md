# Los céntimos entre el presupuesto y sus facturas

**Aprobado por el orquestador por delegación del fundador** el 2026-12-24 — SCRUM-1451 comentario 24765.

## Texto aprobado, literal

> Las facturas pueden sumar 1 o 2 céntimos más o menos que el presupuesto, porque cada una se redondea por separado.

## Dónde se pinta

- `public/dashboard/js/quotesDetailView.js`, `TEXTO_REDONDEO_DE_FACTURAS`: ficha del presupuesto, debajo de la lista de
  Facturas. Solo la ve el profesional.

Sale con todas las facturas del plan hechas y una diferencia de 1 o 2 céntimos. Con 0, o con 3 o más, no sale.

# Archivar un presupuesto aceptado: su confirmación

**Aprobado por el orquestador por delegación del fundador** el 3-dic-2026 — SCRUM-1656 comentario 23130
(uso nº32 de la delegación), sobre la propuesta de S2 para SCRUM-1917b.

Desde SCRUM-1917b la ficha ofrece «Archivar» en los seis estados. La confirmación T2 de SCRUM-1273 termina
con «y si tu cliente llega a aceptarlo volverá a salir», y eso no es verdad en un presupuesto que ya está
aceptado. En `accepted` se pregunta con la T2 sin esa última frase, sin ninguna palabra nueva. En los demás
estados la T2 sigue igual.

## Texto aprobado, literal

T2 para `accepted` (SCRUM-1917b), lo que pregunta la ficha antes de archivar un aceptado:

> ¿Archivar este presupuesto? Dejará de salir en tu lista. Podrás desarchivarlo cuando quieras.

## Dónde se pinta

- `public/dashboard/js/quotesDetailView.js`, `TEXTOS_ARCHIVO.confirmarAceptado`, en el `confirm` de «Archivar»
  cuando el presupuesto está en `accepted`.

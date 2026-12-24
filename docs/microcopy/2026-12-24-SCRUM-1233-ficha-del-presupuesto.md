# SCRUM-1233p · los avisos de la ficha del presupuesto no enseñan un código

**Aprobado por el orquestador por delegación del fundador** el 2026-12-24 — SCRUM-1656 comentario 24696.

Es una firma del orquestador, NO del fundador. El texto existía ya en la aplicación.

## Texto aprobado, literal

Detrás de lo que ha fallado, cuando el servidor no manda una frase:

> inténtalo de nuevo

## Dónde se pinta

- `public/dashboard/js/quotesDetailView.js`: enviar, marcar como pagada, y aceptar o rechazar.

Si el servidor manda una frase, se enseña la suya. Construido en el PR #3948.

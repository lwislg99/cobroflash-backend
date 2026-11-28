# El dictado del parte: cuando la IA no contesta, se dice que se reintente

**Aprobado por el orquestador por delegación del fundador** el 26-nov-2026 — SCRUM-1656 comentario 22854.

Registro nº 11 de la delegación general (SCRUM-1656, comentario 21978). **Aplicado** el 28-nov-2026
(regla 30), en la rama `scrum-1856b-aviso-dictado`. Ticket: SCRUM-1856, tramo (b).

## Texto aprobado, literal

> No se ha podido transcribir ahora. Inténtalo de nuevo en unos segundos.

Con punto final en las dos frases y sin raya larga: así se firmó. Estilo pedido en la firma: aviso
suave.

## Dónde se pinta

`public/dashboard/js/parteDetailView.js`, `TEXTOS.noContesto`, en el sitio del aviso del dictado
(`[data-dictado-aviso]`, bajo «Ordenar en líneas»), como `.alert.warning` (DESIGN.md «Aviso») con
`role="status"` y la marca `data-dictado-no-contesto`.

Sale SÓLO cuando la ruta `POST /admin/partes/:id/dictado` contesta con `noContesto: true`, y la ruta lo
pone SÓLO si el error que queda al agotar la lista de modelos es un 5xx transitorio de Google
(`esCaidaTransitoria`, `src/integrations/gemini.ts`). Con cuota agotada, sin red o sin clave NO sale.

## Por qué en `TEXTOS` de la vista y no en `AVISOS_DEL_DICTADO`

`tests/scrum683-parte-dictado.test.mjs` exige raya larga `—` en todos los textos de
`AVISOS_DEL_DICTADO`, y éste no la lleva. Cambiar el literal para que la lleve sería cambiar lo firmado.
Lo fija `tests/scrum1856b-aviso-no-contesto.test.mjs`, letra a letra.

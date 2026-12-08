# Las fotos del trabajo (añadir y quitar desde su pestaña) · SCRUM-1974

**Aprobado por el orquestador por delegación del fundador** el 2026-12-08 — SCRUM-1656 comentario 23245.

**Firmado por el orquestador** el 8-dic-2026 con la delegación general de firma del fundador
(**SCRUM-1656**, registrado en c.23245; la delegación en c.21978). Los propuso la sesión que los aplica
(S2), con el literal exacto, antes de empujar. Lo escribe aquí esa sesión: es quien los aplicó contando que
se firmaron, no la firma.

Se pintan en `public/dashboard/js/parteFotos.js` (`TEXTOS_FOTOS_DEL_TRABAJO`) y el 409 lo manda el
servidor (`MENSAJES_FOTOS_DEL_TRABAJO`, `src/modules/jobs/domain/fotosDelParte.ts`).

## Textos aprobados, literales

> Del trabajo

Rótulo del grupo de fotos que cuelgan del TRABAJO (subidas cuando no había parte en borrador), en la
pestaña «Fotos» de la ficha del trabajo. Misma etiqueta que las tareas heredadas en el parte (SCRUM-1943).

> ¿Quitar esta foto del trabajo?

La confirmación antes de quitar una de esas fotos.

> Máximo 20 fotos por trabajo.

409 `max_fotos` de `POST /admin/jobs/:id/fotos`.

## Reutilizados (no estrenan microcopy)

- «📷 Hacer foto», «Aún no hay fotos.» — SCRUM-1938 (c.23182, nº48).
- «Quitar» — el de los tramos del parte (SCRUM-1939, c.23182); «¿Quitar esta foto del parte?» — SCRUM-1945
  (c.23193, nº51), para las fotos de un parte en borrador.
- 413 / 415 / 400 del cuerpo de la foto: los literales del albarán, vía `MENSAJES_FOTOS_DEL_PARTE`.

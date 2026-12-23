# Archivar trabajos · SCRUM-2127

**«Archivar» · «Archivados» · «Desarchivar»** y el T5 completo: aprobados por el fundador, SCRUM-2006 comentario 23354.
**El resto:** aprobado por el orquestador por delegación del fundador (SCRUM-1656 c.21978) el 2026-12-23 — SCRUM-1656
comentario 23925. Es una firma del orquestador, NO del fundador. Lo escribe aquí la sesión que lo aplica (S2).

## Textos aprobados, literales

> Archivar

> Archivados

> Desarchivar

> ¿Archivar este trabajo? Dejará de salir en tu lista. Podrás desarchivarlo cuando quieras.

> Trabajo archivado. No sale en tu lista de trabajos.

> Trabajo archivado.

> Trabajo desarchivado.

> No se pudo archivar el trabajo. Inténtalo de nuevo.

> No se pudo desarchivar el trabajo. Inténtalo de nuevo.

> No tienes trabajos archivados.

> Este trabajo ya tiene documentos y no se puede eliminar. Puedes archivarlo.

Viven en `public/dashboard/js/jobsView.js` (pestaña y vacío), `public/dashboard/js/jobDetailView.js` (ficha) y
`src/modules/jobs/domain/borradoTrabajo.ts` (T5, el 409 de borrar).

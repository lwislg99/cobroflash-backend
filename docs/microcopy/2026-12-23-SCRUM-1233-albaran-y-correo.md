# SCRUM-1233 · cuando algo falla y el servidor no dice por qué

**Aprobado por el orquestador por delegación del fundador** el 2026-12-23 — SCRUM-1656 comentario 24236.

Es una firma del orquestador, NO del fundador. Los dos textos existían ya en la aplicación.

## Textos aprobados, literales

En la ficha del albarán, al fallar una acción:

> No se ha podido completar la acción. Vuelve a intentarlo.

Al fallar el envío de un correo:

> No se pudo enviar el email. Puedes reintentarlo.

## Dónde se pinta

- `public/dashboard/js/albaranDetailView.js` (`TEXTO_ERROR_GENERICO`, de `patronDetalleAcciones.js`).
- `public/dashboard/js/api.js` (`TEXTO_CORREO_NO_SALIO`, en `waFallbackBar`).

Solo cuando el servidor no manda motivo. Si lo manda, se enseña el motivo.

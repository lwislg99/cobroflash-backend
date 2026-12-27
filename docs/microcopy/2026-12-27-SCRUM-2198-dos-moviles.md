# Dos móviles con el mismo parte, y las treinta fotos

**Aprobado por el orquestador por delegación del fundador** el 2026-12-27 — SCRUM-2198 comentario 25139.

## 1 · Los dos contestaron el mismo punto de otra forma

En `public/dashboard/js/parteLista.js`, dentro del punto, encima de las dos respuestas.

> Este punto ha cambiado mientras lo contestabas. Mira lo que hay y elige.

La respuesta que aún no está en YaQu lleva «Solo en este móvil», que ya estaba firmado (`estadoFirma.js`, SCRUM-356) y se lee de allí.

La que ya está en YaQu lleva encima este rótulo — SCRUM-2198 comentario 25154.

> Guardado en YaQu

Los mismos dos rótulos salen en `parteDetailView.js` cuando choca un campo o una línea (2198r); en el parte ya firmado, el segundo va sobre lo que no llegó a guardarse.

## 2 · El tope de fotos de un parte con lista

En `src/modules/jobs/domain/fotosDelParte.ts`. Sin lista sigue «Máximo 10 fotos por parte.».

> Máximo 30 fotos por parte.

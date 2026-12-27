# Dos móviles con el mismo parte, y las treinta fotos

**Aprobado por el orquestador por delegación del fundador** el 2026-12-27 — SCRUM-2198 comentario 25139.

## 1 · Los dos contestaron el mismo punto de otra forma

En `public/dashboard/js/parteLista.js`, dentro del punto, encima de las dos respuestas.

> Este punto ha cambiado mientras lo contestabas. Mira lo que hay y elige.

La respuesta que aún no está en YaQu lleva «Solo en este móvil», que ya estaba firmado (`estadoFirma.js`, SCRUM-356) y se lee de allí.

## 2 · El tope de fotos de un parte con lista

En `src/modules/jobs/domain/fotosDelParte.ts`. Sin lista sigue «Máximo 10 fotos por parte.».

> Máximo 30 fotos por parte.

## 3 · Lo escrito en el parte, y otro ha cambiado lo mismo (2198r)

En `public/dashboard/js/parteDetailView.js`, encima de lo que ya está en YaQu — SCRUM-2198 comentario 25154.

> Guardado en YaQu

Sale cuando choca un campo o una línea del parte. Lo que no está en YaQu lleva «Solo en este móvil». En la lista de
comprobación todavía no sale.

## 4 · Al elegir, y con el parte ya firmado (2198r)

En `public/dashboard/js/parteDetailView.js` — SCRUM-2198 comentario 25174. El primero va encima de las dos versiones, detrás del nombre del campo; el
segundo, en la cabecera de un parte firmado, encima de lo que se escribió y no llegó.

> Esto ha cambiado en YaQu mientras lo escribías. Mira lo que hay y elige.

> El parte ya está firmado. Esto que escribiste no se ha guardado.

## 5 · Al cerrar sesión con cosas de un parte sin subir (2198t)

En `public/dashboard/js/app.js`, al pulsar «Salir», detrás de las preguntas de las firmas y del «Parar» — SCRUM-2198 comentario 25174. Es la
pregunta del navegador, con sus dos botones de siempre: no lleva ninguno nuestro.

> Hay cosas de un parte sin subir. Si cierras sesión, se pierden.

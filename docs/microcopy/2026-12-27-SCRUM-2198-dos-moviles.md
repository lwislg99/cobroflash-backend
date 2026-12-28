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

Sale cuando choca un campo o una línea del parte. Lo que no está en YaQu lleva «Solo en este móvil». Desde 2198w sale
también en la lista de comprobación (`parteLista.js`), con el sí del fundador del apartado 6.

## 4 · Al elegir, y con el parte ya firmado (2198r)

En `public/dashboard/js/parteDetailView.js` — SCRUM-2198 comentario 25174. El primero va encima de las dos versiones, detrás del nombre del campo; el
segundo, en la cabecera de un parte firmado, encima de lo que se escribió y no llegó.

> Esto ha cambiado en YaQu mientras lo escribías. Mira lo que hay y elige.

> El parte ya está firmado. Esto que escribiste no se ha guardado.

## 5 · Al cerrar sesión con cosas de un parte sin subir (2198t)

En `public/dashboard/js/app.js`, al pulsar «Salir», detrás de las preguntas de las firmas y del «Parar» — SCRUM-2198 comentario 25174. Es la
pregunta del navegador, con sus dos botones de siempre: no lleva ninguno nuestro.

> Hay cosas de un parte sin subir. Si cierras sesión, se pierden.

## 6 · El primer aviso sin cobertura (2198w)

En `public/dashboard/js/parteDetailView.js`, debajo del campo o del punto que no se ha podido mandar.

> Sin conexión. Se queda en este móvil y se guardará solo cuando vuelva.

**Aprobado por el fundador**, con «Guardado en YaQu» en la lista de comprobación, el 2026-12-27T15:49:17.728Z (uuid
517362aa-29ad-427f-9d18-af2b5a9cb497, copiado en SCRUM-2198 comentario 25195): «sí, cambia esos dos textos del parte sin cobertura y las pruebas que
los comprueban, y súbelo».

Sale solo si no hay red, si la copia ha quedado de verdad en el móvil y si se reintenta sola. Un fallo de YaQu, una petición que caduca, el móvil lleno,
un número a medio escribir, «Quitar» un punto y los botones del tiempo siguen con «No se ha podido guardar el cambio — vuelve a intentarlo».

## 7 · El aviso sin cobertura, también en las líneas (2198z)

En `public/dashboard/js/parteDetailView.js`, detrás de la línea corregida o nueva que no se ha podido mandar.

> Sin conexión. Se queda en este móvil y se guardará solo cuando vuelva.

**Aprobado por el orquestador por delegación del fundador** el 2026-12-27 (delegación: SCRUM-1656 comentario 21978). La frase del fundador del
apartado 6 no cubría las líneas. Es el mismo texto con la misma condición: sin red y con la copia guardada de verdad en el móvil. Si falla otra cosa, o
al quitar una línea con la «×», sigue «No se han podido guardar las líneas — vuelve a intentarlo».

## 8 · Lo que se quedó a medio teclear (2198z)

En `parteDetailView.js`, junto al rótulo de entrada, salida, desplazamientos y kilómetros, y bajo la descripción de una línea. Es el rótulo que ya
estaba firmado (`estadoFirma.js`, SCRUM-356), y se lee de allí.

> Solo en este móvil

## 9 · Más filas en la caja de un parte ya firmado (2198z)

La caja «El parte ya está firmado. Esto que escribiste no se ha guardado», sin cambios, enseña también lo dictado y el punto sin
añadir. Sin texto nuevo: cada fila lleva el rótulo que ya tiene su casilla, «Cuéntalo con tu voz» y «Qué hay que hacer».

## 10 · Los avisos de siempre en dos sitios más (2198aa)

Sin texto nuevo. En `public/dashboard/js/parteFotos.js`, bajo las fotos del parte, cuando no se puede quitar una o guardar su texto y YaQu no dice por qué. Se
lee de `parteDetailView.js`, donde ya sale para los demás cambios del parte.

> No se ha podido guardar el cambio — vuelve a intentarlo

Y en el tiempo a mano de un parte ya firmado sale la frase que manda el servidor (`parteTrabajo.ts`), la misma que ya sale al quitar una foto:

> el parte está firmado: su contenido es lo que el cliente firmó y no se puede cambiar

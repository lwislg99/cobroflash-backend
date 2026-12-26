# Importador de clientes: escribir a mano el NIF que no vale

**Aprobado por el orquestador por delegación del fundador** el 2026-12-24 — SCRUM-1656 comentario 24963.

El fundador pidió poder «ponerlo a mano o con la sugertencia» (SCRUM-1936 comentario 23340). Los textos los propuso un
ayudante del orquestador y los firmó el orquestador con la delegación general del 17-nov; no es firma del fundador.

`{nif}` es el NIF/CIF sugerido; el resto es literal. Se pintan en `public/dashboard/js/importadorVistaPrevia.js`
(`TEXTOS_NIF`), en la lista «Fila a fila» de la vista previa, debajo del aviso del NIF. Para quien usa lector de
pantalla, el nombre del campo y de los botones se completa con el «Fila N» que ya se ve, sin texto nuevo.

## Etiqueta del campo, literal

> NIF/CIF correcto

## Botón del campo, literal

> Guardar NIF

## Botón de la sugerencia, literal

> Usar {nif}

## Junto a la sugerencia, cuando lo que cambia es la letra, literal

> Por el número, la letra sería esta. Compruébalo antes de usarlo.

## Junto a la sugerencia, cuando lo que cambia es el último dígito, literal

> Por el número, el último dígito sería este. Compruébalo antes de usarlo.

## Si lo que se escribe tampoco vale, literal

> Ese NIF/CIF tampoco es válido. Revísalo.

## En la fila ya corregida, literal

> NIF/CIF corregido por ti

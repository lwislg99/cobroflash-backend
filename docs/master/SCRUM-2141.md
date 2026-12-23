# SCRUM-2141 — Un parte que ya está en un albarán no deja cambiar sus precios

**Puesto:** S1 · **Rama:** `scrum-2141-precios-parte-en-albaran` · 23-dic-2026
**Skill UI:** cargada
**Medido contra:** `origin/main` = `e129c34fb14382fddf4910de59697ab5ce4ad82b` · 2026-12-23T10:41:15Z (cabecera `Date:` de `gh api -i zen`)
A9: comprobación → `tests/scrum2141-precios-de-un-parte-en-albaran.test.mjs`
Mutaciones: catálogo → `tests/scrum2141-precios-de-un-parte-en-albaran.test.mjs`

Decisión del orquestador en el ticket, con la delegación de SCRUM-1656 c.21978. El albarán copia las líneas y los
precios del parte al nacer, y desde SCRUM-1695 la factura sale del albarán: un precio cambiado después en el parte no
llegaba a ningún documento.

## Lo que cambia

- **La regla:** `puedeEditarPrecios` da `{ok: false, motivo: 'en_albaran'}`. Un parte facturado conserva su motivo.
- **Lo que se sirve a la oficina:** el parte, su vista de oficina, la lista de partes, «Partes por valorar» y la ficha del
  trabajo. En las listas es una sola consulta para todos los partes.
- **El guardado por API:** un `PATCH` con `precios` da 409 `parte_locked` y no escribe. Si no se puede leer si hay
  albarán, falla y tampoco escribe.
- **La pantalla:** sin «Guardar precios» y con las casillas cerradas. No pinta «Este parte ya está facturado…», que ahí
  sería falso. Sin texto nuevo.
- **«Hacer presupuesto» no cambia:** se decidía por el candado de los precios y habría desaparecido con él.

De paso: en la lista de partes, la fila de un parte en albarán deja de ofrecer «+ Nueva factura» y «Poner precios». Esa
lista no manda `situacionAlbaran`, y la regla de SCRUM-1695 no la alcanzaba.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Test que cae con el código de hoy y pasa con el arreglo, con su mutación | `tests/scrum2141-…test.mjs`: 6 de 10 en rojo antes, 10 de 10 después |
| El servidor rechaza el guardado directo por API | caso ③ |
| Control: un parte firmado sin albarán sigue dejando valorar | controles ①, ②, ③ y ④ |
| Medido en yaqu.app (+qa) sobre el parte 12 | NO HECHO → el orquestador, cuando esté desplegado |

## Queda fuera

- **«Partes por valorar» sigue listando un parte sin precios que ya está en un albarán**, y ya no se puede valorar: la fila
  no sale nunca. No se toca por orden del orquestador, que abre el ticket.
- **La carrera:** si el albarán nace mientras vuelve un guardado de precios ya comprobado, el precio se escribe. La misma
  ventana existía ya con la factura. Leído en el código, no reproducido.
- **La skill de interfaz se cargó tarde:** con el cambio ya escrito, no antes, y se contrastó entonces. El cambio quita un
  botón y un aviso; no añade estilos, textos ni componentes. Sin capturas antes/después: lo sujeta el caso ④.

## Apéndice · 23-dic-2026 · el guard de 1780i se había quedado mudo

**Rama:** `scrum-2141-mutaciones-de-1780i`
**Medido contra:** `origin/main` = `c8f6b38456094fb072f2777bb04040db4e3c019a` · 2026-12-23T11:25:58Z (cabecera `Date:` de `gh api -i zen`)
A9: comprobación → `tests/scrum1780i-invoiceid-en-partes.test.mjs`
Mutaciones: catálogo → `tests/scrum1780i-invoiceid-en-partes.test.mjs`

La segunda barrera del `PATCH` que puso este ticket también recibe `invoiceId`. Al quitar la primera, que es el defecto
que vigila SCRUM-1780i, la segunda rechazaba igual y con el mismo motivo: dos de sus seis mutaciones ya no tumbaban nada.
El producto no estaba mal: los precios de un parte facturado seguían cerrados, por dos sitios.

El caso del `PATCH` de 1780i pide ahora además el mismo rechazo con los albaranes sin poder leerse. Ahí sólo queda la
primera barrera: la factura tiene que cerrar los precios por sí sola. Lleva su control de que esa lectura falla de verdad.
No cambia `src/`, ninguna declaración de mutación ni el meta-guard, y lo que el caso ya comprobaba sigue.

| meta-guard sobre ese fichero | vivas | mudas | ciegas |
|---|---|---|---|
| `main` sin el arreglo | 4 | 2 | 0 |
| con el arreglo | 6 | 0 | 0 |

## Apéndice · 23-dic-2026 · el caso ② chocaba con SCRUM-2143 y dejó main en rojo

**Medido contra:** `origin/main` = `5a14df7f956873c97c28f27e5bfc84c4261c808b` · 2026-12-23T11:58:53Z (cabecera `Date:` de `gh api -i zen`)
A9: comprobación → `tests/scrum2141-precios-de-un-parte-en-albaran.test.mjs`
Mutaciones: catálogo → `tests/scrum2141-precios-de-un-parte-en-albaran.test.mjs`

El caso ② esperaba que «Partes por valorar» enseñara el parte que está en un albarán, cerrado por `en_albaran`.
SCRUM-2143 lo quita de esa lista, por decisión del orquestador en su ticket. Las dos ramas iban en verde por separado y
se fusionaban sin conflicto: el choque era de significado. Al entregar 2143 se dijo que las pruebas no se habían corrido
sobre la fusión, y no se corrieron.

El caso cambia lo que espera de esa lista porque lo cambió una decisión, no para que pase:

- «Partes por valorar» **no** enseña el parte en albarán y sí los otros dos.
- El parte, su vista de oficina y la lista de partes siguen diciendo `en_albaran`.
- Las lecturas de albaranes siguen fijadas, ahora con tres partes. «Partes por valorar» hace dos, no una: la que marca
  cada parte (2141) y la que lo quita de la lista (2143). No crece con los partes, pero la segunda sobra. Queda dicho al
  orquestador; no se toca `src/` aquí.

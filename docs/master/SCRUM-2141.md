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

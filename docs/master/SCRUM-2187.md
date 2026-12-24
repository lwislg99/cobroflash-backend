# SCRUM-2187 · Un negocio de España sin zona guardada ve la hora de Madrid en el parte y en el albarán

**Puesto:** S1 (hecho por un ayudante) · **Rama:** `scrum-2187-hora-de-madrid-al-pintar` · 24-dic-2026
**Medido contra:** `origin/main` = `d464de9b625375aba074036a49e3d20ccd88e5d9` · 2026-12-24T01:00:43Z
A9: comprobación → `tests/scrum2187-hora-de-madrid-al-pintar.test.mjs`
Mutaciones: catálogo → `tests/scrum2187-hora-de-madrid-al-pintar.test.mjs`

Decisión del orquestador en el ticket (c.24450), con la delegación de SCRUM-1656 c.21978: camino 2, suponer Madrid
solo al pintar, empezando por el parte y el albarán. Lo guardado ya estaba bien y no se toca.

## Lo que cambia

`src/core/zonaAlPintar.ts` llama a `zonaDeLaFranja` (SCRUM-2051): el criterio está en un solo sitio. Lo usan:

- **La ficha del parte:** la fecha y la hora de las dos firmas, y «Enviado por WhatsApp el…».
- **El PDF del parte:** la fecha del parte y las dos firmas. Es también el que se manda al cliente.
- **El PDF del albarán:** «Emitido», «Entrega/ejecución» y «Firmado el…».

Las consultas del negocio piden también `country`.

## Lo que NO cambia, y por qué

- **Los tramos del parte**, ni al guardar ni al pintar (tampoco en el PDF). La misma zona sirve para guardar lo que se
  escribe a mano: cambiar solo la de pintar sacaría un «09:00» como «10:00». Lo fija un caso de la prueba.
- **El año del número del parte** (`POST /admin/partes`) y el del albarán.
- **Los albaranes por cliente y mes** (`albaranes.routes.ts`, dos rutas): esa zona reparte los albaranes por mes en la
  factura recapitulativa. Es emisión.
- `ZONA_POR_DEFECTO` y `zonaDelMerchant`: los usa la emisión.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| España sin zona: el PDF y la ficha dan la hora de Madrid, en invierno y en verano, con rojo primero | casos FICHA, PDF DEL PARTE y PDF DEL ALBARÁN: los 3 en rojo antes, en verde después |
| Canarias guardada y fuera de España no cambian | caso CONTROL, en verde antes y después |
| La emisión fiscal da lo mismo | no se ha tocado ningún fichero de emisión |
| Visto en yaqu.app con +qa | NO HECHO → el orquestador, cuando esté desplegado |

## Queda fuera

- **La hora de un tramo fichado con «Empezar» / «Parar»**: en un negocio sin zona sigue saliendo en UTC, 1 hora antes en
  invierno y 2 en verano. En el mismo PDF, la firma sale en la hora de Madrid y ese tramo no.
- **Fin de año:** un parte abierto entre las 00:00 y la 01:00 de Madrid del 1 de enero lleva el número del año anterior
  (UTC) y la fecha del nuevo. Antes las dos cosas salían del año anterior.
- Un negocio canario sin zona guardada ve la hora de la península (límite ya registrado en SCRUM-2051).
- Presupuesto, factura, recibo, portal y resumen semanal: siguen como estaban.

# SCRUM-2187c · El sello del PDF del albarán pinta la hora del negocio

**Medido contra:** `origin/main` = `5d961faea3dc062d712c11bca036562fc12b9f70` · 2026-12-24T05:38:01Z

A9: sin fallo que generalice — la regla del sello ya existía para el presupuesto; el albarán no la usaba.

Mutaciones: catálogo → `tests/scrum2187-hora-de-madrid-al-pintar.test.mjs`

S3 lo vio en yaqu.app (comentario 24585): el albarán 61 se firmó a las 15:43 de Madrid y su sello decía «14:43:02 (hora
del servidor)». Ahora lo pinta `selloTemporal`, la función que ya usa el presupuesto firmado (SCRUM-1726), con la zona que
este PDF ya usaba para sus fechas: un negocio peninsular, o de España sin zona guardada, lee la hora de Madrid y
«(hora peninsular)».

- **No cambia:** la huella, lo que se guarda de la firma, ni `selloTemporal`. Con Canarias guardada, o fuera de España, el
  sello sigue en la hora del servidor y lo dice: para ellos no hay texto firmado.

| aceptación | dónde se ve |
|---|---|
| España sin zona: el sello da la hora de Madrid, en invierno y en verano | `tests/scrum2187-hora-de-madrid-al-pintar.test.mjs`, caso SCRUM-2187c |
| La huella y lo guardado, igual | el mismo |
| Visto en yaqu.app | NO HECHO → al servirse, S3 |

**El censo de fechas sin zona y su prueba.** `generateAlbaranPdf` pasa de `USO` a `RETIRADAS` en
`scripts/_censo-fecha-sin-zona.mjs`. Con esto el PDF del albarán ya no tiene ninguna llamada de esa familia, y el caso ④ de
`tests/scrum1093h-censo-fecha-sin-zona.test.mjs` se quedaba sin ejemplo. Además miraba las líneas 132 a 134, donde `fmtQty`
ya no está, y `fmtQty` delega desde SCRUM-743. Ahora el ejemplo es el fichero real con dos cambios en memoria: un número con
`toLocaleString`, que no se acusa, y una fecha sin zona al lado, que sí.

**Permiso para cambiar esa prueba y subirlo:** escrito por el fundador en la ventana del orquestador, 2026-12-24T12:34:24.724Z,
uuid `ffd8d628-1ed7-4b32-bdfe-422aab2b165d`: «sí, sube la hora del albarán y cambia su prueba». También en el «sí a las siete»
de las 12:34:17Z, uuid `5ed139b9-4bdb-43dc-bee2-339d51bf9b49` («… la hora del albarán … con sus pruebas»). Alcance: tarjeta
`hora-albaran-24dic`. Ninguna otra prueba existente cambia de exigencia.

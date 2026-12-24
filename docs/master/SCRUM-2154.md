# SCRUM-2154 — ⑤ El aspecto nuevo de la ficha de factura

**Puesto:** S2 · **Rama:** `scrum-2154-aspecto-ficha-factura` (encima de la de 2166) · 23-dic-2026
**Skill UI:** cargada
**Medido contra:** `origin/main` = `b186d22cd639b67e1d279239f488478040293842` · 2026-12-23T21:07:38Z
A9: comprobación → `tests/scrum2154-aspecto-de-la-ficha-de-factura.test.mjs`
Mutaciones: catálogo → `tests/scrum2154-aspecto-de-la-ficha-de-factura.test.mjs`
Mutaciones: catálogo → `tests/scrum1787e-conceptos-en-movil.test.mjs`

## Lo que cambia

Solo la ficha de FACTURA y solo la forma, según el boceto que aprobó el fundador (c.24160). Ningún botón cambia de rótulo,
de sitio en el DOM ni de lo que hace; el bloque de CSS cuelga de `.detail-page--factura`, que solo pinta esta vista.

- **Ancho:** tope de 1120 px (a 1920 medía 1624).
- **Pesos:** una tarjeta por bloque, como la ficha del Trabajo; importe a la izquierda y estado a su derecha; títulos en
  Tinta sin versalitas; dentro de la tarjeta, raya fina; secundarias con relleno.
- **Título una vez:** el número sale solo en el título, y bajo él, el cliente en vez de «Detalle y acciones de la factura.».
- **Lo vacío sin ocupar:** Cliente, Etiquetas y Responsable van en una columna lateral en escritorio y detrás de los
  conceptos en móvil. El orden del foco no cambia.
- **De paso, en la misma tabla:** a 768 px el concepto largo empujaba las columnas fuera de la vista; ahora parte en líneas.

## Medido en navegador

`scripts/capturas-2154-factura.mjs`: panel real, datos inventados y servidor local que no manda nada. 6 estados (pendiente,
sin teléfono, cobrada, anulada, rectificativa y vencida con textos largos, 9.999,99 € y marca DEMO), 14 fotos. Sin desborde.

| factura pendiente | antes | después |
|---|---|---|
| Conceptos empieza, a 390 px | 1.090 px | 673 px |
| Conceptos empieza, a 1280 px | 843 px | 649 px |
| ancho de la ficha a 1920 px | 1.624 px | 1.120 px |

El único control por debajo de 44 px es «← Volver a facturas» (30 px, exento por SCRUM-1845). No medido: móvil real ni
lector de pantalla.

## Lo que el boceto enseña y aquí no está

La línea de pasos sigue (quitarla exige cambiar lo que pide `guard-ficha-de-factura.mjs`); la hoja de cobro es ④; plegar
anular y rectificar, ⑥; base e IVA los tiene que dar el servidor. «Emitida el …» no se ha puesto: sería un texto nuevo.
La tabla de conceptos en móvil conserva su rejilla de cuatro columnas, que fija `scrum1787e`.

## Una comprobación cambia lo que exige: `scrum1787e` ③

Pedía que a 1280 px la tabla de conceptos fuera «la de hoy», y el boceto aprobado la cambia. Sigue prohibiendo que el apilado
de móvil salga de su `@media` y ahora exige además la tabla nueva: cabecera sin fondo, raya en la fila, cifras a la derecha y
tabulares, concepto a la izquierda y que parta en líneas, y ninguna columna escondida. Las pruebas ① y ②, de móvil, no cambian.
Siete mutaciones nuevas en su catálogo.

**GO del fundador** para subir y para ese cambio: «sube el 2154», escrito en la ventana del orquestador (transcripción
`ed676fd1-feb4-4658-bda2-01f4bf9fb3fc.jsonl`, uuid `80684149-e2f1-4f4c-b0dc-0c4ee11041df`, 2026-12-23T21:15:13.739Z,
origen humano), leído en su origen por S2. No incluye la línea de pasos.

# SCRUM-2154b — ④ La hoja de cobro de la factura

**Puesto:** S2 · **Rama:** `scrum-2154b-hoja-de-cobro-factura` (encima de la de ⑤) · 23-dic-2026
**Skill UI:** cargada
**Medido contra:** `origin/main` = `d34b95b16e641a405b6486a917be52a48d60e0b7` · 2026-12-23T22:11:14Z
A9: comprobación → `tests/scrum285-censo-cobro-factura.test.mjs`
Mutaciones: catálogo → `tests/scrum2154b-hoja-de-cobro.test.mjs`
Mutaciones: catálogo → `tests/scrum1316l-medio-de-cobro-con-iva-10.test.mjs`

**GO del fundador** para subir (toca el cobro): «sube la hoja de cobro», escrito en la ventana del orquestador
(uuid `56bd96e3-4ce8-436d-8724-278a3191e22e`, 2026-12-23T22:28:50Z), con su cita en SCRUM-2154 c.24448.

## Lo que cambia

En la ficha de FACTURA, «Marcar como cobrada» abre una hoja (desde abajo en móvil, centrada en escritorio) con el importe,
la fecha y el medio. Sustituye a la ventanita del navegador, y los dos campos ya no van sueltos en la página. El servidor
no se toca y las rutas y los datos son los de siempre:

- Importe igual al total: `PUT /admin/invoices/:id/status`, con medio y fecha solo si se dan. La fecha nace vacía.
- Importe distinto: `POST /admin/invoices/:id/payment-anomaly`. La factura sigue pendiente; nunca se marca cobrada.
- Si el servidor dice que no, el error sale en la hoja y no se pierde lo escrito. Doble toque: una petición.
- Un justificante cobrado se deshace como antes, sin hoja.

## Lo que cambia y conviene saber

- **Cómo se lee el importe.** Antes «1.350,90» daba «Importe no válido.» y «1.350» se leía como 1,35 €. Ahora el punto de
  millares se entiende: 1.350,90 € y 1.350 €.
- Con un importe distinto se anota solo el importe: la fecha y el medio no viajan. Ya era así.
- Un fallo de red ya no enseña el texto del navegador: «Error actualizando estado: inténtalo de nuevo».
- La regla `.j1-prog ~ .detail-next > div > .form-group > .input` de SCRUM-1864 se queda sin uso. No se quita porque
  `scrum1864` ② la exige.

## Medido

| qué | resultado |
|---|---|
| `scrum2154b` (① a ⑨; ⑨ en navegador, 390 y 1280) | 9 de 9 |
| Mutaciones de `scrum2154b` y `scrum1316l` y «los campos no están en la hoja» contra 1316l y 1864 | mueren 10 de 10 |
| Capturas: igual, distinto, no válido, IVA al 10 % y error, a 390 y 1280, antes y después | 20, sin desborde ni errores |

La prueba ⑨ fallaba a veces a 1280 («43 px»): medía con la hoja a media animación de entrada. Ahora espera a que acabe.
Banco: `docs/master/evidencias/SCRUM-2154/capturas-hoja.mjs` (servidor local de mentira). No medido: móvil real ni lector
de pantalla.

## Tres pruebas cambian

`scrum1316l` y `scrum1864` abren la hoja antes de mirar, y nada más. `scrum1257-p8` suma a su censo los tres textos
nuevos con la palabra «justificante» (de 10 a 13); los cinco de la regla 29, intactos. Autorizado: SCRUM-1656 c.24405.

| aceptación | dónde se ve |
|---|---|
| Cobrar pregunta en una hoja propia, sin ventanita del navegador | `tests/scrum2154b-hoja-de-cobro.test.mjs` ① a ④ |
| Visto en yaqu.app | NO HECHO → al servirse, S3 |

**24-dic-2026, al traer main** · `scrum837` cayó con `guardarEstado` como decisión nueva encerrada en la vista: comparaba el estado con 'paid' sin hacerle falta, porque los dos ayudantes (medio y fecha) devuelven el cuerpo igual cuando no reciben nada. Se quita la comparación; lo que se manda al servidor es idéntico y la lista declarada del guard no se toca.

# SCRUM-2154c — la etiqueta de WhatsApp no se sale de la tarjeta

**Medido contra:** `origin/main` = `1645031220352c18d632d13c7b314213939e3cf3` · 2026-12-24T03:54:54Z (hora de GitHub). Lo vio S3 (c.24630).

A9: sin fallo que generalice — el banco de capturas no tenía ningún caso con la etiqueta y su fecha; ya los tiene.

**Skill UI:** cargada

A 390 px, junto a un importe grande, «WhatsApp: Entregado · 20 dic» se salía de la tarjeta y de la pantalla. Ahora baja a dos
líneas dentro de la etiqueta. Una regla de CSS, solo en la ficha de factura; ni un texto.

| caso, con 9.999,99 € | antes | después |
|---|---|---|
| «Entregado» con fecha, a 390 | se sale | dentro |
| «No entregado» con fecha, a 390 | se sale | dentro |
| los dos, a 1280 | dentro | dentro |

Banco: `node scripts/capturas-2154-factura.mjs <carpeta>`, con esos dos casos nuevos. Mide si la etiqueta asoma por los lados
de su tarjeta y falla si lo hace: 18 fotos, 0 problemas. No medido: móvil real.

| aceptación | dónde se ve |
|---|---|
| A 390 la etiqueta cabe en la tarjeta | el banco, casos «entregada» y «no-entregada» |
| Visto en yaqu.app | NO HECHO → S3, al servirse |

# SCRUM-2154d — la «×» de la hoja de cobro ya recibe el toque en 44 px: no hay nada que cambiar

**Medido contra:** `origin/main` = `9083ea019c680f0f33c40f0c647f3520cd5dd14d` · 2026-12-24T04:22:20Z (hora de GitHub).

A9: sin fallo que generalice — los 30 px eran la caja, no el área de toque; el árbitro de la casa ya existía para esto.

**Skill UI:** cargada

Los 30 px son lo que se dibuja. El área que recibe el toque la amplía desde antes el bloque de SCRUM-962d, para todas las
cabeceras de hoja del panel. **No se toca ni el CSS ni la pantalla.**

| ancho | dibujo | toque, alto | toque, ancho | control: alto sin el área de 962d |
|---|---|---|---|---|
| 360 | 30×30 | 45 | 44,5 | 30,8 |
| 390 | 30×30 | 45 | 44,5 | 30,8 |
| 1280 | 30×30 | 45 | 44,5 | 30,9 |

Se repite con `node docs/master/evidencias/SCRUM-2154d/medir-cerrar.mjs`. No medido: móvil real.

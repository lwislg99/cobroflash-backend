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

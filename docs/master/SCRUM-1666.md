# SCRUM-1666 · la tabla del parte valorado cabe en el móvil (S1, 23-dic-2026)

**Medido contra:** `origin/main` = `d752694bd228e7e35a126a4b99bd0e72013cea13` · 2026-12-23T03:52:48Z
A9: sin fallo que generalice — era maquetación de una tabla de cinco columnas en 308 px.
Mutaciones: catálogo → `tests/scrum1667-pagina-de-firma-legible.test.mjs`

**El fallo.** A 390 px, 5 de 25 celdas se salían del hueco de la tarjeta: la columna del importe entera. A 320 y 360, 10 de 25.

**Arreglo.** Por debajo de 492 px (donde la tarjeta empieza a encoger), el concepto ocupa su línea y cantidad, unidad, precio e
importe van debajo, alineados con su cabecera. Cuelga de una caja nueva, `.lines-valorado`, que solo lleva el parte CON precios: el que
va sin ellos sale byte a byte como salía (`tests/scrum468-firma-ve-lo-que-firma.test.mjs`).

**Medido** con cuatro líneas, una de 12.345,67 €: 0 de 25 celdas fuera a 320, 360, 390 y 1280, midiendo la caja y también el texto.
Banco y capturas en `docs/master/evidencias/SCRUM-1667/`. En yaqu.app, sin mirar todavía.

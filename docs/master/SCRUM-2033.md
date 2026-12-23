# SCRUM-2033 · S4 · El total de cada línea del presupuesto dice que lleva el IVA

**Medido contra:** `origin/main` = `9b60e40b03704a4ebfeec002e44d8d9ff02e8197` · 2026-12-23T13:45:19Z (hora de GitHub).

A9: sin fallo que generalice — el defecto se reprodujo en el banco antes de tocar nada; el descuadre de columnas salió al medir en navegador, antes de subir.

**Skill UI:** cargada

**El defecto, hoy.** Una línea de 350 € enseñaba «Total 423,50 €» y nada decía que el IVA iba dentro.

**Qué entra.** El rótulo firmado «Total · IVA incluido» (c.24151) en la línea del editor y en la columna de la vista previa. Lo decide la cuota de la propia línea, que ya se calculaba. En la fila de escritorio el rótulo se parte en dos renglones (tope de 96 px, el que ya usa «Total del apartado»): sin él, una línea con IVA corría sus columnas 43 px a 1920 respecto a la de al lado sin IVA.

**Qué no cambia.** Ninguna cuenta ni importe. «Total del apartado», tampoco. El editor es el mismo para el documento suelto, así que allí el rótulo sale igual. En escritorio, una línea con IVA mide 18-19 px más de alto.

**Medido en navegador** a 390, 768, 1024, 1280, 1440, 1920 y 2560, con una línea con IVA y otra sin él: ningún rótulo se corta, ninguna fila desborda y las columnas de las dos cuadran.

Mutaciones: catálogo → tests/scrum2033-total-con-iva.test.mjs

| aceptación (literal) | dónde se ve |
|---|---|
| «Total · IVA incluido» en el total de cada línea del editor y en la columna de «Así lo verá el cliente» | `tests/scrum2033-total-con-iva.test.mjs`, casos 1 y 3 |
| Solo si hay IVA; al 0 % o en un suplido sigue «Total» | el mismo test, caso 2 |
| «Total del apartado» no cambia. Ninguna cuenta cambia | el mismo test, casos 4 y 1 |

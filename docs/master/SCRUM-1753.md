# SCRUM-1753 · S4 · A 1280 y con precios, el Concepto del albarán se lee entero

**Medido contra:** `origin/main` = `368d4e8b539abb2ab9c690ce80245ffcbff751b7` · 2026-12-23T13:34:24Z (hora de GitHub).

A9: sin fallo que generalice — el defecto se reprodujo en el banco antes de tocar nada y el arreglo salió a la primera.

**Skill UI:** cargada

**El defecto, hoy.** La hoja «Editar albarán» mide 520 px de ancho. Con «Incluir precios», Concepto, cantidad, unidad, precio, IVA y «✕» iban en un solo renglón: el Concepto enseñaba 94 px de un texto que pide 198 (medido con Inter en el banco; en yaqu.app, en noviembre, 118 de 204).

**Qué entra.** Solo CSS, en `styles.css`, a partir de 769 px y solo con los precios a la vista: el Concepto y el «✕» arriba; cantidad, unidad, precio e IVA debajo. Es el reparto que el móvil ya tiene desde SCRUM-1745. El orden del teclado y del lector no cambia. Alcanza también a la hoja de alta, que usa el mismo editor (no medida aparte).

**Qué no cambia.** Sin precios, a 1280, la captura es idéntica byte a byte. A 390 y a 320 las medidas del guard son las mismas. Ningún texto, ningún importe, ningún `.js` del panel. La línea con precios ocupa ahora dos renglones.

**Rojo primero.** `npm run guard:hojas-del-trabajo-44` estrena el control H (a escritorio y con precios, el Concepto se lee entero). Sobre la hoja de `main`: 2 casos de 18 en rojo, los dos con precios a 1280. Con el arreglo: 18 de 18. Es un control de más; ninguno de los que había se ha relajado.

| aceptación (literal) | dónde se ve |
|---|---|
| A 1280 con precios, Concepto conserva un ancho que deje leer un concepto normal (≥ su proporción sin precios) | `docs/master/evidencias/SCRUM-1753/despues-1280.png` y el control H del guard |
| El bloque móvil de 1745 no cambia (guard 18/18 sigue) | `npm run guard:hojas-del-trabajo-44`, 18 casos |
| Capturas antes/después; rojo-primero con la acción del banco | `docs/master/evidencias/SCRUM-1753/antes-1280.png` y `despues-1280.png` |

# SCRUM-1921 · La hoja de ejemplo del logo (parte 1: sin base de datos y sin tocar la factura)

**Medido contra:** `origin/main` = `a53ee69ce7912ca0e6b01d53a3b4bb472e81bfb5` · 2026-12-26T22:04:40Z

**Skill UI:** cargada (yaqu-premium-ui). Una pantalla (Ajustes › Marca), con tokens de `tokens.css`, sin tokens nuevos y sin `style=`.

**Permiso del fundador**, en la ventana del orquestador, 2026-12-26T18:55:47Z, uuid `bb6e126c-7432-47fd-a156-242c94e8142c`:
«sí, prepara el tamaño del logo en tres medidas, también en la factura, y enséñame el cambio de la base de datos antes de
aplicarlo». Esta parte no toca ni la base ni ningún generador de PDF.

## Lo que había

Una miniatura de la CABECERA del presupuesto (SCRUM-1896). No se veía una hoja entera ni la factura, y un logo con mucho
margen blanco salía pequeño en el papel sin que nada lo dijera.

## Lo que se hizo

- **Hoja A4 entera** de presupuesto y de factura, con el logo recién elegido, antes de guardar. Se cambia con el control
  de pestañas de la casa (botones, no radios: no es un ajuste). La cabecera y la caja del logo siguen siendo las de SCRUM-1896; el resto es un SVG en puntos.
- **La factura de ejemplo es un dibujo.** No llama al servidor, no pide número y no guarda nada. Lleva «Ejemplo» cruzado
  y «Nº EJEMPLO».
- **Quien no puede facturar no ve la hoja de factura.** Con `appDocumentoSuelto` distinto de `factura` sale sólo el
  presupuesto, sin pestañas: la misma señal que usa el resto del panel.
- **Recorte del margen vacío** al subir la imagen: transparente si el borde lo es y, si no, blanco. Un fondo de color se
  queda, porque es del logo. Los logos ya guardados no se tocan: se recortan si se vuelven a subir.

## Medido

- **La hoja contra el PDF:** `tests/scrum1921-hoja-de-ejemplo-del-logo.test.mjs` genera los dos PDF con los datos de la hoja
  y escucha dónde coloca pdfkit cada cosa (`tests/_posiciones-del-pdf.mjs`). Los 24 textos del presupuesto y los 28 de la
  factura, y la raya de la tabla, caen a 1 punto o menos. El logo, igual en ancho y alto con cuatro formas.
- **En navegador** (panel real y servidor de pega, con un guion que no se sube), a 390 y 1280: la página no desborda, los botones miden
  44 px y un logo de 900×700 con margen se queda en 463×166.
- La letra de la pantalla es Inter y la del PDF es Helvetica: coincide el sitio y el tamaño, no el ancho exacto de cada palabra.

Mutaciones: catálogo → `tests/scrum1921-hoja-de-ejemplo-del-logo.test.mjs`

A9: comprobación → `tests/scrum1921-hoja-de-ejemplo-del-logo.test.mjs`

## Lo que falta

- Verlo en yaqu.app tras el despliegue.
- El tamaño elegible: parte 2, con su cambio de base de datos.

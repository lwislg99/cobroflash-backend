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

---

# Tramo 2 · Una barra para el tamaño del logo

**Medido contra:** `origin/main` = `44522189bb9dab96c19f25cd6d122f73207a29fb` · 2026-12-27T05:10:02Z

**Skill UI:** cargada (yaqu-premium-ui). La misma pantalla, sin tokens nuevos. La barra es el primer `type="range"` del
panel: control nativo, con `accent-color: var(--green-700)` (con `--brand`, Chrome pinta casi negro el tramo sin rellenar).

**Permiso:** el fundador, 26-dic-2026 18:55:47Z, ventana del orquestador, uuid `bb6e126c-7432-47fd-a156-242c94e8142c`:
«sí, prepara el tamaño del logo en tres medidas, también en la factura, y enséñame el cambio de la base de datos antes de
aplicarlo». El 27-dic, en el panel (SCRUM-1921 comentario 25104), pidió una barra en vez de tres medidas: «no se podria en
vez de elegir estandares poder en el visor elegir tu el tamaño con un slider mas grande o mas pequeño».

**El sí al cambio:** se le pidió en SCRUM-1921 c.25123 (la base, el tamaño en el PDF de la factura y una prueba que cambia
dónde mira). El fundador contestó en la ventana del orquestador, 2026-12-27T03:41:35Z, uuid
`c0dc41ee-46ae-4bbf-b036-7388dd0bcbd6`, copiado en SCRUM-1921 c.25136 y anotado en SCRUM-1656:

«sí, aplica el cambio de la base de datos del tamaño del logo, que salga también en la factura, corrige esa prueba y apúntalo en las listas, y súbelo»

**La base:** en staging, aplicado y comprobado por el orquestador. En producción va con
`docs/sql/despliegue/0007-scrum-1921-tamano-del-logo.sql`, que entró
en `main` antes que esta rama.

## Lo que hace

- Una barra en Ajustes › Marca, del 70 al 150 % del tamaño de siempre, de 5 en 5. La hoja de ejemplo cambia mientras se arrastra.
- Se guarda sola al soltar, medio segundo después, y una vez; con las flechas, al parar. Los guardados van de uno en uno
  y manda lo último. Si falla, se dice y la barra vuelve a lo guardado. «Guardar cambios» no manda el tamaño.
- Vale para presupuesto, factura, albarán y parte, sin deformar. El porcentaje es sobre la caja de cada documento
  (110 × 40 pt; la factura, 120 × 44). Al 100 pinta la línea de siempre de cada documento.
- El logo no tapa datos: si es alto, lo de debajo baja; si una línea de la derecha es larga, se parte.

**Por qué 70 y 150.** Caben entre los extremos que se midieron con los tres tamaños (76 × 28 y 180 × 70 pt) en los
cuatro documentos: al 150 la factura llega justo a 180 pt de ancho. Los otros tres llegan a 165.

## La factura no necesita columna

Al emitir se guarda su PDF y no se vuelve a generar (SCRUM-665e y SCRUM-2117). Las dos casillas van en el negocio:
`logo_tamano` (entero; vacío = 100) y `logo_tamano_historial` (JSON: cada elección con su fecha; vacío = ninguna).

## Lo firmado conserva su tamaño (SCRUM-1921 comentario 25118)

- Un documento emitido o firmado se pinta con el tamaño que regía ese día; uno abierto, con el de hoy. Sin historial, con
  uno ilegible o antes de la primera elección, al 100. Pintar nunca falla por esto (regla 29).
- **El historial no crece por jugar con la barra.** Si desde la última elección no se ha emitido ni firmado nada, esa
  elección no la usa nadie y la nueva ocupa su sitio. Se quedan las 100 últimas; si una cuenta pasara de ahí, lo firmado
  con las más antiguas volvería al 100.
- **Dos guardados a la vez** van uno detrás de otro: la primera escritura bloquea la fila y el segundo lee lo que dejó
  el primero.
- **Datos:** son ajustes, no datos personales. La supresión no los toca y el borrado de la cuenta se los lleva con la fila
  del negocio. La descarga completa no incluye la ficha del negocio (`modelosDelMerchant`), tampoco el logo ni su color.

No se toca numeración, huella, registros de VeriFactu ni datos fiscales. Sí se toca `generateInvoicePdf` (dónde va el
logo y cuánto baja lo de debajo), y por eso caen a propósito las pruebas que vigilan esa función.

## Medido

- 100 = main: 24 PDF (4 documentos × sin logo y 5 formas de logo), con el reloj parado, idénticos byte a byte.
- Los 17 pasos de la barra × 5 logos (larguísimo, ancho, cuadrado, altísimo y diminuto) × 4 documentos: ni tapa, ni
  deforma, ni falta texto, y crece en cada paso.
- En un Postgres local desechable, con el esquema de main y el cambio encima: los datos de antes no cambian, y factura,
  presupuesto, albarán y parte cerrados antes salen al 100 y los de después al 150. Al cambiar luego a 70, la
  factura emitida conserva PDF, huella y fila. Firmados al 150, siguen al 150 tras elegir 70 y luego 120.
- En esa misma base, ocho guardados a la vez, veinte veces: no se pierde ninguna elección ya usada.
- En navegador, a 390 con el dedo y a 1280 con el ratón: un arrastre guarda una vez, cuatro flechas guardan una vez.
- En ese mismo panel, dentro de `.view-container`, la hoja contra el PDF con logos cuadrado, alto, altísimo y ancho, al 70, 100
  y 150, en presupuesto y factura: 48 de 48 coinciden y ninguno tapa texto. Sin el arreglo de SCRUM-1535c caían 36.

## Límites

- Se recuerda el tamaño, no la imagen: si se cambia el logo, cambia también en los firmados, como hoy.
- Una firma que entra en el mismo instante en que se guarda otro tamaño puede quedarse con el nuevo.
- El PDF de un albarán que ya está en disco no se rehace sólo por cambiar el tamaño.

Mutaciones: catálogo → `tests/scrum1921b-tamano-del-logo.test.mjs`

A9: comprobación → `tests/scrum1921b-tamano-del-logo.test.mjs`

---

# Tramo 3 · 1921d: un logo ancho no tapa nada y la barra parte de lo que se ve al 100

**Medido contra:** `origin/main` = `c6f6ba2d3fe7f11563ccff9af169d8bd102a7fd7` · 2026-12-27T15:23:42Z

**Skill UI:** cargada (yaqu-premium-ui). La misma pantalla, sin textos ni tokens nuevos.

**Permiso:** se le pidió al fundador en SCRUM-1921 c.25146, porque toca `generateInvoicePdf` y cuatro comprobaciones que ya
estaban. Contestó en la ventana del orquestador, 2026-12-27T15:05:05Z, uuid `0f99bd29-eec9-45cc-971d-1691b323db19`, anotado en
SCRUM-1656:

«sí, arregla los logos anchos en los documentos, también en la factura, cambia esas cuatro comprobaciones del logo y súbelo»

**Las cuatro comprobaciones:** `_cambios-autorizados-de-la-factura.mjs` (las huellas), `_posiciones-del-pdf.mjs` (calcula como
pdfkit), `scrum1921-hoja-de-ejemplo-del-logo.test.mjs` y `scrum1921b-tamano-del-logo.test.mjs` (miden el logo de verdad).

## El fallo

La línea de siempre lleva `{ height: 40, fit: [110, 40] }`. Con `height`, pdfkit no mira `fit`: al 100 el logo mide 40 pt de
alto (44 en la factura) y lo que dé de ancho. Leído en PDF de verdad: un logo 4:1 mide 160 pt al 100 y 116 al 105, y uno 10:1
mide 400 y tapa «Presupuesto» y «Válido hasta…». Las pruebas no lo veían porque `tests/_posiciones-del-pdf.mjs` calculaba con `fit`.

## Lo que se hizo

- **Los tamaños parten de lo que hoy se ve al 100**, y hay un tope de ancho: presupuesto 280 pt, factura 250, albarán 225 y
  parte 320. Es la hoja (495) menos el texto más largo de cada cabecera (202, 231, 255 y 162) y 12 de aire.
- **Al 100 sólo cambia el logo que hoy tapa algo en ESE documento**: pasa a medir el tope. El resto, idéntico byte a byte.
- **Un logo que ya mide el tope no crece más** al subir la barra. Al bajarla, encoge en proporción.
- La hoja de ejemplo hace la misma cuenta. «Cambiar logo» y «Quitar» pasan de 30 a 44 px de alto.

## Lo emitido o firmado no cambia (regla 29), y sin tocar la base

`LOGO_CON_TOPE_DESDE` es una hora fija, 2026-12-27T19:00:00Z, posterior al despliegue. Hasta esa hora todo se pinta como antes. Después, manda cuándo
se cerró cada documento: el cerrado antes conserva la forma antigua y su tamaño (al 100 o al que tuviera); el cerrado después
lleva tope. Si esa hora ya hubiera pasado al subir la rama, una prueba cae y obliga a poner otra. Una vez servido, no se toca.

Un documento que alguien vio abierto antes de esa hora y firma después sale con la forma nueva, como cualquier cambio de un
documento abierto.

Mutaciones: catálogo → `tests/scrum1921d-logo-ancho.test.mjs`

A9: comprobación → `tests/scrum1921d-logo-ancho.test.mjs`

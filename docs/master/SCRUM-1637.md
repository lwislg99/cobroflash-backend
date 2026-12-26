# SCRUM-1637 · Content-Security-Policy — PASO 1: sólo en modo informe

**Medido contra:** `origin/main` = `70eefc40cba2eb9636992b733223bf1555c1755f` · 2026-11-02T20:07:24Z

A9: comprobación → `tests/scrum1637-csp-solo-informe.test.mjs`

## 2-nov-2026 · S1 · `Content-Security-Policy-Report-Only` global, sin `'unsafe-inline'`

**Decisión del orquestador (2-nov), que cambia el ticket:** el paso con `'unsafe-inline'` NO entra. Una CSP
con `'unsafe-inline'` no habría parado el XSS de SCRUM-1632c, que era exactamente script en línea
inyectado: sería una cabecera puesta y cero protección contra lo único que nos ha mordido. Entra sólo
`Content-Security-Policy-Report-Only`, con la política ESTRICTA que se quiere aplicar.

**Medido antes (sesión S1 del 29-oct / 2-nov, no repetido):** 24 páginas públicas o servidas con `<script>`
en línea y `style=` (la de firma: 3 scripts y 23 `style=`); CERO scripts de CDN (fuera sólo hay enlaces:
wa.me, mercadopago, aepd). Con `script-src 'self'` aplicada se rompen TODAS.

| qué | dónde |
|---|---|
| la política, la cabecera y el middleware | `src/core/http/csp.ts` (carril S1) |
| montado global, antes de cualquier ruta, junto a `Referrer-Policy` | `src/app.ts` (S1, contenedor) |
| el test, por la ruta de verdad (`dist/app.js` con el doble del banco) | `tests/scrum1637-csp-solo-informe.test.mjs` |

Política: `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self';
connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`.

**Test:** 2/2 en verde (firma `/albaran/<token falso>`, `/pay/quote/<token falso>`, `/admin/me` sin sesión,
`/login.html`). Mutantes sobre `dist`, restaurados: quitar el `app.use` · añadir `'unsafe-inline'` a
`script-src` · cambiar la cabecera a la que BLOQUEA → los tres lo tumban.

⚠️ **Lo que esto NO es:** no protege de nada. Report-Only sólo hace que el navegador diga en la consola lo
que habría bloqueado. No se puede contar como protección hasta el paso 3.

**Fuera de este tramo, declarado:**
- **El colector (`report-uri`) NO está.** Una ruta pública nueva de POST arrastra la declaración de acceso
  público y el límite de peticiones, y el informe trae `document-uri` con el TOKEN de la página de firma
  dentro: guardarlo tal cual es un secreto en el log. Es el tramo siguiente, con la URL recortada antes de
  escribir nada. Hasta entonces la población de quejas se lee en la consola del navegador.
- **El paso 2 (quitar los `on*=` y los scripts en línea) es su propio ticket**, con el reparto por carril:
  firma y albarán S1; `payBank`/`payBizum`/`payInvoice` J2; `invoicesAdmin` J1; `login.html` J3.
- **Cloudflare:** no se ha mirado si añade o quita cabeceras por delante. Lo dice la aceptación 1
  (`curl -sI` contra yaqu.app) cuando esto entre.
- **Aceptación 3 (recorrido en yaqu.app sin errores de CSP en consola)** no aplica tal cual en Report-Only:
  los informes SALDRÁN (son la medida). Lo que se mira tras el merge es que las páginas siguen funcionando
  y cuántos informes da cada una.

## 24-dic-2026 · S4 · SCRUM-1637c · la ficha del parte, sin estilos en línea

**Medido contra:** `origin/main` = `d3c56dfb62ab5310e35eb0f7b4cbb2cff1e0986b` · 2026-12-24
**Skill UI:** cargada
A9: comprobación → `tests/scrum1637c-parte-sin-estilos-en-linea.test.mjs`

17 de los 19 `style="…"` de `parteDetailView.js` pasan a `styles.css` (bloque S4) con los mismos valores. La pantalla no cambia.

**Quedan 2, a la espera de la frase de Luis:** los del aviso «No salía en lo dictado» (`data-no-dictado` y su texto). `scrum1266b`
busca esas reglas dentro del HTML, y sacarlas obliga a cambiar lo que comprueba esa prueba, que solo lo autoriza él.

| medido en navegador, antes → después | 390 | 1280 |
|---|---|---|
| píxeles distintos · estilos calculados distintos, en 7 estados | 0 · 0 | 0 · 0 |
| avisos CSP del parte, sin firmar, sin líneas | 5 → 0 | 5 → 0 |
| avisos CSP del parte, sin firmar, con una línea marcada «No salía en lo dictado» | 5 → 2 | 5 → 2 |
| avisos CSP del parte, sin firmar con esa línea y propuesta de dictado | 23 → 2 | 23 → 2 |
| avisos CSP del parte, firmándose, con esa línea | 5 → 2 | 5 → 2 |
| avisos CSP del parte, firmado | 6 → 0 | 6 → 0 |

Con la propuesta vacía, 6 → 2; firmado sin líneas, 7 → 0. Sin una línea marcada no queda ninguno. A 768 y 1024 px, lo mismo.
Controles del banco: el mismo código en los dos lados da 0 diferencias; con dos reglas sembradas (un píxel de margen y una
regla quitada) da rojo. Las ocho clases nuevas salen pintadas en algún estado. Banco y medidas: `docs/master/evidencias/SCRUM-1637/`.

**Quedan 6 avisos con el recuadro de firma abierto: son de `signaturePad.js`**, que no es de este tramo.
Los `el.style.x = …` de la vista se quedan: la política no los bloquea.

`scrum1773` baja el tope de este fichero de 19 a 2 (total 549 → 532), autorizado por el orquestador el 24-dic-2026.

Mutaciones: catálogo → tests/scrum1637c-parte-sin-estilos-en-linea.test.mjs

# SCRUM-1637d · la página del panel y el recuadro de firma, sin estilos en línea

## 24-dic-2026 · S2 · `dashboard/index.html` y `signaturePad.js`

**Medido contra:** `origin/main` = `cd1c10438c8ea4161453d00af58b8c51bb1fd9ee` · 2026-12-24T10:14:24Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1637d-panel-sin-estilos-en-linea.test.mjs`

- `index.html`: sus 8 `style="…"` (tres insignias del menú, cuatro piezas del buscador y su desplegable) pasan a `styles.css` con
  los mismos valores.
- `signaturePad.js`: sus 5 `style="…"` por `innerHTML` (título, pista, concepto, cantidad y «Sin líneas.») pasan a clases.

| medido en navegador, antes → después, en 11 estados | 390 | 1280 |
|---|---|---|
| píxeles distintos · estilos calculados distintos | 0 · 0 | 0 · 0 |
| avisos CSP que causa la propia página | 9 → 1 | 9 → 1 |
| avisos CSP del recuadro de firma con dos líneas | 6 → 0 | 6 → 0 |
| avisos CSP del recuadro sin líneas · con la pista · sin pista | 3, 2, 1 → 0 | 3, 2, 1 → 0 |
| `/sw.js` se registra una vez por carga | sí → sí | sí → sí |

**Control del banco:** el mismo código en los dos lados da 0 diferencias en las 22 pasadas. Con el dibujado por defecto salían de 15 a
58 píxeles sueltos en 5 pasadas sin un solo estilo calculado distinto; con el raster fijado (`--disable-gpu`,
`--num-raster-threads=1`) no sale ninguno en ninguno de los dos casos. Banco y medidas: `docs/master/evidencias/SCRUM-1637/`.

**Queda 1 aviso de la propia página, a la espera de la frase de Luis:** el script en línea que registra el service worker. `scrum670`
exige que haya uno, y cambiar lo que espera esa prueba solo lo autoriza él. La pieza está preparada en local (SCRUM-1637f).

Los `el.style.x = …` y `style.cssText` se quedan: la política no los bloquea. Los avisos que quedan al abrir Inicio son de
`homeView.js` (tramo e) y, con el buscador abierto, de `globalSearch.js` (fuera de este tramo).

`scrum1773` baja `signaturePad.js` de 5 a 0 (total 532 → 527, con la 1637c ya en main), autorizado por el orquestador el 24-dic-2026.
`scrum1866` se recongela con la tabla que imprime la prueba: solo bajan `index.html` (8 → 0 estilos) y `signaturePad.js` (5 → 0).

Mutaciones: catálogo → tests/scrum1637d-panel-sin-estilos-en-linea.test.mjs

## 24-dic-2026 · S2 · SCRUM-1637e · el Inicio, sin estilos en línea

**Medido contra:** `origin/main` = `c3b199299ed0311f7397d5e8e09cadefba35d928` · 2026-12-24T11:05:43Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1637e-inicio-sin-estilos-en-linea.test.mjs`

107 de los 108 `style="…"` de `homeView.js` (portada, presupuesto rápido y «Personalizar») pasan a `styles.css` con los mismos
valores, y su único `onclick="…"` (el «Ir →» de «Completa tu configuración») a `addEventListener`. La pantalla no cambia.

**Queda 1: el ancho de la barra de cada fila de «Top servicios»**, un porcentaje que se calcula en marcha. En su atributo queda solo
`width:N%`; ponerlo con `el.style.width` sería un estilo nuevo desde JS. Con la política estricta esa barra saldría llena.

| medido en navegador, antes → después, en 19 estados | 390 | 768 | 1280 |
|---|---|---|---|
| píxeles distintos (página entera) · estilos calculados distintos | 0 · 0 | 0 · 0 | 0 · 0 |
| estilos distintos forzando :hover, :focus y :active | 0 | 0 | 0 |
| avisos CSP de `homeView.js`, cuenta nueva | 80 → 0 | 80 → 0 | 80 → 0 |
| … medio lleno, con dos servicios | 150 → 2 | 150 → 2 | 150 → 2 |
| … muy lleno, con cinco servicios | 229 → 5 | 229 → 5 | 229 → 5 |
| … operario · sin red | 59 → 0 · 14 → 0 | 59 → 0 · 14 → 0 | 59 → 0 · 14 → 0 |
| … presupuesto rápido con dos líneas | 113 → 0 | 113 → 0 | 113 → 0 |

A 640 y 1024 px, también 0. **Controles:** el mismo código en los dos lados da 0 en las 57 pasadas; con dos reglas sembradas (un píxel de
margen, y un «Ir →» que solo pierde su color en :hover) da rojo en 14 de 19. Todas las clases nuevas salen pintadas en algún estado.
Banco (`ESTADOS=inicio`) y medidas: `docs/master/evidencias/SCRUM-1637/`.

**Defecto que ya estaba y se conserva:** «Top clientes» y «Top servicios» se dibujan en rejilla mientras carga y, al aplicar las
preferencias, quedan una debajo de otra: `applyHomePrefs` les vaciaba el `display:grid` en línea. Arreglarlo cambia la pantalla.

`scrum1773` baja `homeView.js` de 108 a 1 y su `on*=` de 1 a 0 (total 527 → 420 y 6 → 5). `scrum1866` se recongela con lo que imprime la
prueba: solo baja `homeView.js`.

Mutaciones: catálogo → tests/scrum1637e-inicio-sin-estilos-en-linea.test.mjs

## 24-dic-2026 · S2 · SCRUM-1637g · los Top siguen en rejilla y su barra no lleva estilo en línea

**Medido contra:** `origin/main` = `c3b199299ed0311f7397d5e8e09cadefba35d928` · 2026-12-24T12:14:43Z (sale de la 1637e, `8405b4714`)
**Skill UI:** cargada
A9: comprobación → `tests/scrum1637g-top-en-rejilla.test.mjs`

- **«Top clientes» y «Top servicios»** van en rejilla también con datos: la pone su regla en `styles.css` y `applyHomePrefs` ya solo
  oculta o devuelve el bloque. Corrige el defecto que declaró la 1637e.
- **La barra de «Top servicios»** es un `<svg>` con `<rect width="N%">`: el ancho es un atributo, no un estilo. Era el último
  `style="…"` de `homeView.js`.

| medido en navegador, antes → después, en 19 estados | 390 | 768 | 1280 |
|---|---|---|---|
| fuera del bloque: píxeles distintos (con el bloque oculto en los dos lados) · estilos calculados | 0 · 0 | 0 · 0 | 0 · 0 |
| las dos tarjetas, con datos | debajo, pegadas → debajo, a 14 px | debajo → al lado | debajo → al lado |
| … tras quitarlas y devolverlas en «Personalizar» | igual que arriba | al lado | al lado |
| la barra, donde el bloque no cambia de sitio (cinco servicios): píxeles distintos, en sus puntas redondas | 33 | 33 | 28 |
| avisos CSP de `homeView.js`, muy lleno | 5 → 0 | 5 → 0 | 5 → 0 |

Banco: `BLOQUE='#top-grids' ESTADOS=inicio`, medida en `docs/master/evidencias/SCRUM-1637/medida-1637g-inicio-390-768-1280.json`. En ese
modo no se comparan los estilos con :hover, :focus y :active forzados.

**Cambia la prueba de la 1637e** (aún no está en main): su caso ⑥ exigía perder la rejilla y se va; el ② pasa de un estilo en línea a
ninguno, y tres reglas dicen lo de ahora.

`scrum1773` quita la fila de `homeView.js` (total 420 → 419) y `scrum1866`, la suya.

Mutaciones: catálogo → tests/scrum1637g-top-en-rejilla.test.mjs
# SCRUM-1637f · el registro del service worker, fuera de línea

## 24-dic-2026 · S2

**Medido contra:** `origin/main` = `7587d8976e5578031c7c44619ad0f05cb5661ccc` · 2026-12-24T10:42:41Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1637f-registro-sw-fuera-de-linea.test.mjs`

El script en línea del final de `dashboard/index.html` pasa a `js/registroServiceWorker.js`, en la misma posición: el último,
después de `app.js`. Alta en `public/sw.js` y en `tests/_banco-vistas.mjs`. Con él, los avisos CSP de la propia página pasan de 1 a 0.
Medido en navegador el 24-dic junto con el tramo d: 0 píxeles distintos y `/sw.js` registrado una vez por carga.

**Lo que falta, SIN APLICAR:** `tests/scrum670-un-solo-extractor.test.mjs`, caso «hoy el índice no tiene aplazados, ni módulos, ni
remotos, ni ilegibles», línea 188. Hoy: `assert.equal(r.inline, 1, …)`, «era 1: el registro del service worker». Quedaría en
`assert.equal(r.inline, 0, …)`, con el mensaje a juego. Es más estricta: cualquier script en línea nuevo la tumbaría. Hasta que
Luis lo autorice, esa prueba cae en esta rama y la rama no se empuja.

Mutaciones: catálogo → tests/scrum1637f-registro-sw-fuera-de-linea.test.mjs

# SCRUM-1637i · los tres trozos juntos, con el permiso de Luis

## 24-dic-2026 · orquestador

**Medido contra:** `origin/main` = `3a53d0bf0759fa20dd4c31d32a105387f10bcacc` · 2026-12-24T12:35:00Z
A9: comprobación → `tests/scrum1266b-aviso-no-salia-en-lo-dictado.test.mjs`

Sube la 1637g (los Top en rejilla), la 1637f (el registro del service worker en su fichero) y los dos últimos estilos en línea de
`parteDetailView.js`: el aviso «No salía en lo dictado» lleva clase, con los mismos valores. La política estricta NO se enciende aquí.

**Permisos del fundador, escritos en la ventana del orquestador el 24-dic-2026:**
- 12:29:47Z, uuid 9572d566-0ace-4738-ad24-756b272c79f3: «sí, sube lo de copiar el enlace y los Top de Inicio lado a lado, y cambia sus
  pruebas». Con él cambia `scrum1637e`, como dice la 1637g.
- 12:30:45Z, uuid 6f0500ca-c5ac-446b-915c-c57d85c0fafd: «sí, cambia las dos pruebas del blindaje del panel y sube esos dos trozos». Con él,
  `scrum670` pasa de exigir un script en línea a exigir ninguno, y `scrum1266b` («una lista LARGA…») busca las mismas tres reglas en
  `styles.css` y las clases en la ficha.

`scrum1773` quita la fila de `parteDetailView.js` (total 419 → 417) y `scrum1866`, la suya y la de `index.html`.

## 24-dic-2026 · S2 · SCRUM-1637h · las tarjetas de «Resumen» caben en el móvil

**Medido contra:** `origin/main` = `6e91ab9b5e312788f84845f2c46d98259de61ed4` · 2026-12-24T13:20:20Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1637h-resumen-cabe-en-el-movil.test.mjs`

En el Inicio a 390 px, «Cobrado este mes» y «Beneficio neto» acababan en 396 px y se les cortaba el borde. Causa: la rejilla iba en dos
columnas `1fr`, que no bajan de su contenido más ancho, y un importe no se parte. No hacían falta importes grandes: bastan
«2.065,66 €» y «-1.993,06 €». A 1280 px el mismo importe largo se salía de su tarjeta.

Ahora van de dos en dos y la que no cabe se lleva el renglón entero. Por debajo de 1100 px el importe baja de 26 a 22 px y la tarjeta gana
12 px por dentro. Solo cambia `styles.css`.

| borde derecho de la última tarjeta, antes → después (tope) | 320 (308) | 360 (348) | 390 (378) |
|---|---|---|---|
| «2.065,66 €» y «-1.993,06 €» | 396 → 308 | 396 → 348 | 396 → 378 |
| importes de seis cifras | 461 → 308 | 461 → 348 | 461 → 378 |
| importes de ocho cifras | 539 → 308 | 539 → 348 | 539 → 378 |

A 1280, con seis cifras se salían de su tarjeta tres importes; ahora ninguno. Con importes cortos, las tarjetas de 1280 quedan donde estaban
(a menos de 2 px). 40 casos (320, 360, 390, 768, 820, 1024, 1280 y 1920): 0 cifras cortadas o partidas.

Mutaciones: catálogo → tests/scrum1637h-resumen-cabe-en-el-movil.test.mjs

## 24-dic-2026 · S2 · SCRUM-1637j · los esqueletos de carga, Proveedores y Facturas recibidas sin estilos en línea

**Medido contra:** `origin/main` = `281639e6c442a78d3ea39cf4a7cc89a78febb34d` · 2026-12-24T14:59:57Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1637j-esqueletos-proveedores-recibidas-sin-estilos.test.mjs`

Lo que `uiSkeletonRows` y `uiSkeletonCards` (`api.js`), `providersView.js` y `facturasRecibidasView.js` metían en `style="…"` pasa a
clases de `styles.css`, con los mismos valores. No cambia nada en pantalla.

Medido con `docs/master/evidencias/SCRUM-1637/banco-local-sin-estilos.mjs`, un banco sin sesión y con datos inventados. 18 estados
a 390, 768 y 1280 (`medida-1637j-390-768-1280.json`): 54 pasadas, 0 píxeles distintos, 0 estilos calculados distintos, 0 ciegas. Los avisos de la política en
los tres ficheros, a 0 en todos los estados. Control: cambiando cuatro valores de la hoja en 1 px o 1 % (`control-1637j-sembrado-1280.json`),
12 de los 18 estados dan diferencias.

`scrum1773`: 414 → 396 (`api.js` 10 → 6; los otros dos, a 0). Los 6 de `api.js` que quedan son la barra de cobrado, no los esqueletos.

**Visto y no tocado:** a 390, en Clientes y en Proveedores, el hueco gris de carga mide 0 de ancho: se ven tarjetas vacías con su borde. Ya pasaba
antes. La tabla se apila y la celda no tiene ancho propio.

Mutaciones: catálogo → tests/scrum1637j-esqueletos-proveedores-recibidas-sin-estilos.test.mjs

## 24-dic-2026 · S2 · SCRUM-1637k · en el móvil, Clientes y Proveedores enseñan líneas grises mientras cargan

**Medido contra:** `origin/main` = `984a2527c76ecfdf22410645df7a4fe86e706edd` · 2026-12-24T15:11:50Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1637k-carga-visible-en-movil.test.mjs`

Lo que quedó «visto y no tocado» en la 1637j. La celda apilada ocupa ahora el renglón entero y cada tarjeta de carga lleva tres líneas grises,
con el esqueleto y los anchos que ya había. Solo cambia `styles.css`, dentro de la regla de hasta 640 px.

Medido con `banco-local-sin-estilos.mjs`, los 11 estados de carga a 390, 768 y 1280: cambian dos de 33, Clientes y Proveedores a 390.
Los otros 31, 0 píxeles y 0 estilos distintos. La tarjeta de carga de Proveedores pasa de 38 a 82 px; la real de la muestra mide 152.

Mutaciones: catálogo → tests/scrum1637k-carga-visible-en-movil.test.mjs

## 24-dic-2026 · S2 · SCRUM-1637l (1 de 3) · Informes: rentabilidad, IVA y resumen del trimestre sin estilos en línea

**Medido contra:** `origin/main` = `2deb0a93227f2a80921f5e2bf5691ba2d99e4807` · 2026-12-24T15:26:50Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1637l-informes-sin-estilos-en-linea.test.mjs`

45 de los 161 `style="…"` de `reportsView.js` pasan a clases `.inf-*` de `styles.css`, con los mismos valores. No cambia nada en pantalla.
El color que se decide con el dato (cifras grandes, beneficio y margen) lo pone `ponColores`, que la política deja. Se queda en línea la
celda del tipo de IVA: su texto exacto es un ancla de `scrum1636b`.

Medido con `banco-local-sin-estilos.mjs`, que ahora monta Informes entero, con el borrador del 111 y el 115: 7 estados a 390, 768 y 1280
(`medida-1637l-390-768-1280.json`), 21 pasadas, 0 píxeles y 0 estilos distintos, 0 ciegas. Control sembrado con tres cambios
(`control-1637l-sembrado-1280.json`): 5 de 7 dan diferencias.

`scrum1773`: 396 → 351. Faltan dos entregas: «Cómo te pagan», WhatsApp y plataforma; embudo, servicios y empleados.

Mutaciones: catálogo → tests/scrum1637l-informes-sin-estilos-en-linea.test.mjs

## 24-dic-2026 · S2 · SCRUM-1637m (2 y 3 de 3) · Informes, sin ningún estilo en línea

**Medido contra:** `origin/main` = `70e6e4874e13a2308ff7d7906c699c71b879bd4c` · 2026-12-24T15:34:52Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1637m-informes-resto-sin-estilos.test.mjs`

Los 116 `style="…"` que quedaban en `reportsView.js` pasan a clases `.inf-*`, con los mismos valores. El ancho de las barras y el color de
cada tramo los pone `ponBarras`. No cambia nada en pantalla.

Medido con `banco-local-sin-estilos.mjs`, Informes entero, con el borrador del 111 y el 115: 7 estados a 390, 768 y 1280
(`medida-1637m-390-768-1280.json`), 21 pasadas, 0 píxeles y 0 estilos distintos, 0 ciegas. Avisos de la política en `reportsView.js`: de 196
con datos a 0. Control sembrado con tres cambios (`control-1637m-sembrado-1280.json`): 5 de 7 dan diferencias.

En la primera pasada el banco cazó un aviso perdido: la regla que esconde las `.alert` sin color se llevaba «Aún no hay suficientes envíos
para calcular esto». La clase nueva lleva el id de la vista para ganarle.

`scrum1636b`: con el visto bueno del orquestador (24-dic-2026), las líneas 27 y 28 (`de:` y `a:` de una mutación) buscan ahora
`class="inf-fuerte"` en vez del estilo. Ni aserciones ni cifras. Vuelta a ver en rojo: aplicada, cae «SCRUM-1636 ① · Informes».

`scrum1773`: 351 → 235. `reportsView.js` sale de la tabla.

Mutaciones: catálogo → tests/scrum1637m-informes-resto-sin-estilos.test.mjs

## 24-dic-2026 · S2 · SCRUM-1637n · «Descargar datos» y Productos, sin estilos en línea

**Medido contra:** `origin/main` = `35d61f6e2e0418a56701fe23302a2d0c1fc1d445` · 2026-12-24T15:48:28Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1637n-descargas-y-productos-sin-estilos.test.mjs`

Los 32 `style="…"` de `exportView.js` y los 21 de `productsView.js` pasan a clases `.desc-*` y `.prod-*` de `styles.css`, con los
mismos valores. No cambia nada en pantalla ni en los textos.

Medido con `banco-local-sin-estilos.mjs`, que ahora monta también Descargas (con y sin el paquete del trimestre) y Productos (con datos,
vacío, elegir oficio y editar): 31 estados a 390, 768 y 1280 (`medida-1637n-390-768-1280.json`), 93 pasadas, 0 píxeles y 0 estilos
distintos, 0 ciegas. Control sembrado con cuatro cambios de 1 px (`control-1637n-sembrado-1280.json`): 5 de 6 estados dan diferencias.

`scrum1773`: 235 → 182. Los dos ficheros salen de la tabla.

Mutaciones: catálogo → tests/scrum1637n-descargas-y-productos-sin-estilos.test.mjs

## 24-dic-2026 · S2 · SCRUM-1637o · Solicitudes y el buscador de arriba, sin estilos ni `on*=` en línea

**Medido contra:** `origin/main` = `84a831ed429de9e618fcc8224db1f5640e4c2c85` · 2026-12-24T16:02:22Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1637o-solicitudes-y-buscador-sin-estilos.test.mjs`

Los 16 `style="…"` de `quoteRequestsView.js` y los 14 de `globalSearch.js` pasan a clases `.sol-*` y `.gs-*` de `styles.css`, con los
mismos valores. El fondo de la fila del buscador al pasar el ratón iba en `onmouseenter`/`onmouseleave`; ahora son dos oyentes que hacen
lo mismo. No cambia nada en pantalla ni en los textos.

Medido con `banco-local-sin-estilos.mjs`, que ahora monta también Solicitudes (con datos, vacía y con error) y el buscador (con hallazgos y
sin nada): 36 estados a 390, 768 y 1280 (`medida-1637o-390-768-1280.json`), 106 pasadas, 0 píxeles y 0 estilos distintos, 0 ciegas. El
buscador se mide a 768 y 1280: por debajo de 601 px no existe. Control sembrado con dos cambios de 1 px
(`control-1637o-sembrado-1280.json`): cada uno sale en su pantalla con datos (2 de 5 estados).

`scrum1773`: 182 → 152, y `on*=` 5 → 3. Los dos ficheros salen de las tablas.

Mutaciones: catálogo → tests/scrum1637o-solicitudes-y-buscador-sin-estilos.test.mjs

## 24-dic-2026 · S2 · SCRUM-1637p · Plantillas, el editor de presupuestos, «Sugerir con IA» y Revisiones, sin estilos en línea

**Medido contra:** `origin/main` = `9afd0aa64b028abbb3e3304efc6d45976c5a6860` · 2026-12-24T16:30:50Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1637p-plantillas-y-presupuestos-sin-estilos.test.mjs`

Los 9 `style="…"` de `templatesView.js`, los 13 de `quotesView.js`, los 11 de `aiQuoteAssistant.js` y los 10 de `quoteRevisiones.js`
pasan a clases `.plant-*`, `.pq-*`, `.ia-*` y `.revi-*` de `styles.css`, con los mismos valores. El `onclick=` de «+ Nuevo presupuesto»
en Plantillas pasa a un oyente que hace lo mismo. No cambia nada en pantalla ni en los textos.

La negrita de la versión abierta, en Revisiones, se elegía al pintar entre dos valores fijos: ahora se elige entre tener o no una clase.
El aviso de la hoja de la IA traía `display:none`; se quita, porque un aviso sin texto ya lo esconde la hoja de estilos.

Medido con `banco-local-sin-estilos.mjs`, que ahora monta también Plantillas, el editor (tramos, buscador de conceptos y las dos hojas de
plantillas), la hoja de la IA y Revisiones en la ficha: 52 estados a 390, 768 y 1280 (`medida-1637p-390-768-1280.json`), 154 pasadas,
0 píxeles y 0 estilos distintos, 0 ciegas. Control sembrado con cuatro cambios de 1 px (`control-1637p-sembrado-1280.json`): 12 de 16
estados dan diferencias; los otros 4 no pintan lo cambiado.

`scrum1773`: 152 → 109, y `on*=` 3 → 2. Los cuatro ficheros salen de las tablas.

Mutaciones: catálogo → tests/scrum1637p-plantillas-y-presupuestos-sin-estilos.test.mjs

## 24-dic-2026 · S2 · SCRUM-1637q · La ficha del Trabajo, Partes por valorar, «Trabajo nuevo» y el armazón, sin estilos en línea

**Medido contra:** `origin/main` = `ec0adde904239a018293d6e487844095fdabdde9` · 2026-12-24T16:57:51Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1637q-trabajos-y-armazon-sin-estilos.test.mjs`

Los 18 `style="…"` de `jobDetailView.js`, los 11 de `parteOficinaView.js`, los 7 de `jobNuevoModal.js`, 5 de los 6 de `api.js` y los 2 de
`app.js` pasan a `styles.css` con los mismos valores. No cambia nada en pantalla ni en los textos. Los cuatro campos de «Trabajo nuevo»
no estrenan clase: la hoja ya les daba el mismo ancho.

Se queda uno: el ancho de la barra de cobrado (`progressBar`, `api.js`), que es el dato. Hoy no la llama ninguna pantalla.
El aviso que sale tras facturar parte de un albarán no se toca (es de J1); lo que cambia ahí son las filas de la hoja, antes de facturar.

Medido con `banco-local-sin-estilos.mjs`, que ahora monta también la ficha del Trabajo (cargando, tipo, consolidar, dictar y facturar lo
entregado, sin pulsar nada que facture), Partes por valorar, «Trabajo nuevo», la barra y el aviso de pago: 65 estados a 390, 768 y 1280
(`medida-1637q-390-768-1280.json`), 193 pasadas, 0 píxeles y 0 estilos distintos, 0 ciegas. Control sembrado con seis cambios de 1 px
(`control-1637q-sembrado-1280.json`): 11 de 13 estados dan diferencias; los otros 2 no pintan lo cambiado.

`scrum1773`: 109 → 66.

Mutaciones: catálogo → tests/scrum1637q-trabajos-y-armazon-sin-estilos.test.mjs

## 24-dic-2026 · S2 · SCRUM-1637r · El alta de un gasto, el albarán y el estado de la firma, sin estilos ni `on*=` en línea

**Medido contra:** `origin/main` = `a1be3cfb75ed6605883b314c81f23eddca1ec202` · 2026-12-24T17:50:27Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1637r-gastos-albaran-y-firma-sin-estilos.test.mjs`

Los 27 `style="…"` de `expensesView.js` y el único de `albaranDetailView.js` y de `estadoFirma.js` pasan a `styles.css` con los mismos
valores. El `onerror=` que quitaba la foto que no carga es ahora un oyente que hace lo mismo. No cambia nada en pantalla ni en los textos.

Lo que se ve al abrir el gasto depende de si ya trae foto: esos seis `display` los pone la vista con `el.style.display`, que es donde ya
los cambiaba al elegir o quitar la foto. La política no lo bloquea.

Medido con `banco-local-sin-estilos.mjs`, que ahora monta también el gasto (alta, con foto, quitarla, sin ticket, error, desde un trabajo y
editar con foto buena y rota) y la firma (albarán y parte): 76 estados a 390, 768 y 1280 (`medida-1637r-390-768-1280.json`), 226 pasadas,
0 ciegas, 0 píxeles y 0 estilos distintos en 225. La otra es «plantillas-renombrar» a 1280, y es del banco: con el mismo código en
los dos lados daba diferencias 4 de 6 veces, porque a veces quitaba el foco antes de que la ventana lo pusiera. Ahora lo espera: 5 de 5
sin diferencias. Avisos de la política con el gasto abierto: de 29 o 30 a 0. Control sembrado con cuatro cambios de 1 px y sin el oyente
de la foto (`control-1637r-sembrado-1280.json`): 11 de 11 estados dan diferencias.

`scrum1773`: 66 → 37, y `on*=` 2 → 1.

Mutaciones: catálogo → tests/scrum1637r-gastos-albaran-y-firma-sin-estilos.test.mjs

## 24-dic-2026 · S2 · SCRUM-1637s · La ficha del presupuesto, sin estilos ni `on*=` en línea

**Medido contra:** `origin/main` = `110813a9176a1cc8ab0f78aa54b92a39d3a7e506` · 2026-12-24T18:10:27Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1637s-ficha-del-presupuesto-sin-estilos.test.mjs`

Los 36 `style="…"` de `quotesDetailView.js` pasan a clases `.pfic-*` de `styles.css` con los mismos valores. El `onclick=` de «+ Añadir gasto
a este trabajo» es ahora un oyente que hace lo mismo. No cambia nada en pantalla ni en los textos. Los colores que se elegían al pintar
entre valores fijos (opción elegida o recomendada, margen en positivo o en negativo) se eligen ahora por clase.

Medido con `banco-local-sin-estilos.mjs`, los estados que abren esa ficha (cuatro nuevos y los tres de Revisiones que la usan, más el
título suelto) a 390, 768 y 1280 (`medida-1637s-390-768-1280.json`): 24 pasadas, 0 píxeles y 0 estilos distintos, 0 ciegas. Avisos de la
política en la ficha más llena: de 42 a 0. Control sembrado con cuatro cambios de 1 px (`control-1637s-sembrado-1280.json`): 4 de 4
estados dan diferencias.

En la primera pasada el banco cazó la imagen de la firma, que crecía de 120 a 128 px: `.view-container img` ganaba a la clase. Su regla
lleva ahora `.sig-row img`. «Aún sin decisión registrada.» no se ha visto pintado: la ficha siempre pone antes las condiciones de pago.

`scrum1773`: 37 → 1, y `on*=` 1 → 0. En `public/dashboard/js` solo queda el ancho de la barra de cobrado (`api.js`), que es el dato.

Mutaciones: catálogo → tests/scrum1637s-ficha-del-presupuesto-sin-estilos.test.mjs

El título «Notas internas» no lleva clase nueva: `scrum427` lo lee por su etiqueta exacta. Su margen lo pone la cabecera que lo envuelve.

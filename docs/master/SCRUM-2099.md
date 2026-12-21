# SCRUM-2099 · importador: la vista previa dice qué hoja ha leído y qué hace una columna «de baja» (S2) · rama `scrum-2099-importador-avisos-vista-previa`

**Medido contra:** `origin/main` = `603cde978d423f8e5a8a5c13221591e666b98fde` · 2026-12-21T01:26:22Z (la rama salió de ahí y sigue siendo el `main` a esa hora, comprobado con `git ls-remote`; antes de empujar se vuelve a traer con merge).

**Skill UI:** cargada · yaqu-premium-ui, por S2 en su sesión (consta en su transcript: 2 llamadas a la skill); QA local a 390 y 1280.

A9: sin fallo que generalice — son dos huecos de SCRUM-2096 (varias hojas y columna leída al revés), que el motor ya resolvía sin decirlo.

**Qué pasaba:**
1. Con un libro de varias hojas, el importador lee la primera que sirve (SCRUM-2096), pero no decía cuál: con una portada delante, la persona no sabía de dónde salían las filas.
2. Una columna «Descatalogado» / «Baja» se lee al revés («Sí» = no activo, SCRUM-2096), pero en el desplegable seguía rotulada «Activo».

**Qué hace ahora** (solo se AÑADEN campos al plan; lo que se importa no cambia, y se mide):
1. El plan trae `hoja: {nombre, total}` (null en CSV/pegado). Si el libro tiene más de una hoja, encima del recuento, en clientes, productos y proveedores: «Hemos leído la hoja “{nombre}”, de las {n} que tiene el archivo. Si tu lista está en otra, ponla la primera y vuelve a subirlo.» El nombre se ESCAPA (lo escribe quien hizo el archivo).
2. Cada columna del catálogo trae `alReves`. En la que lo lleva (solo productos; la lista sigue en UN sitio, `productos.ts`), la opción `activo` del desplegable dice «De baja (“Sí” = no activo)». Solo el rótulo: el valor y el dato, igual.

**Textos:** los dos, firmados por el orquestador por delegación del fundador (SCRUM-1656 comentario 23779); ficha en `docs/microcopy/2026-12-21-SCRUM-2099-hoja-leida-y-de-baja.md`. Ningún otro texto nuevo.

**Ficheros:**
- Servidor: `importadorClientes/motor.ts` (`HojaLeida`, `Tabla.hoja`, `Plan.hoja`; `hojaQueSirve` devuelve también el índice), `importadorClientes/odsYDocx.ts` (`nombresDeHojasXlsx` y los nombres de las hojas `.ods`), `importadorCatalogo/motor.ts` (`Ficha.alReves`, `Columna.alReves`, `Plan.hoja`), `importadorCatalogo/productos.ts` (`alReves`), `saxen.d.ts` (tipo del tercer argumento de `openTag`).
- Pantalla: `public/dashboard/js/importadorVistaPrevia.js` (`textoHoja`, exportado en `.comun` y `.textos`), `public/dashboard/js/importadorCatalogo.js` (aviso de la hoja y `ROTULO_DE_BAJA`). Sin CSS nuevo: el aviso usa `csv-guia`.
- Pruebas: `tests/scrum2099-importador-avisos-vista-previa.test.mjs` (servidor ①②, pantalla ③④, ficha ⑤); `tests/_xlsx-de-prueba.mjs` acepta `{nombre, filas}` para nombrar una hoja (compatible con lo de antes).

**Defecto de paso, cazado por la prueba de pantalla y arreglado aquí (era de este mismo PR, sin empujar):** saxen entrega los atributos SIN decodificar, así que una hoja «P&L» se decía «P&amp;L». Ahora se decodifica con el `decodeEntities` que saxen pasa a `openTag`, en `.xlsx` y en `.ods`. Lo cubre ① con una hoja «P&L <x>» y una mutación.

**Medido:**
- `scrum2099`: 9 de 9 en verde. Antes de la pantalla, ③④ en rojo (no existía `#imp-hoja`); la parte del servidor, 4 de 4 en rojo antes y en verde después (commit `e0d5f0bdb`).
- Mutaciones (`docs/master/evidencias/SCRUM-1807/mutar-un-catalogo.mjs`): `scrum2099` **7 de 7 caen** (hoja dicha ≠ leída, sin `alReves`, nombre sin decodificar, nombre sin escapar, aviso con una sola hoja, catálogo sin aviso, rótulo «Activo» en la columna al revés).
- Mutaciones AJENAS que anclaban a `hojaQueSirve`: dos de `scrum2096` dejaron de anclar con el cambio de firma; **reancladas al mismo defecto** (mismas `a` con el nuevo retorno) y `scrum2096` **7 de 7 caen**. Barrido de las 2359 declaraciones del censo: ninguna otra queda sin anclar (las de «2 veces» son auto-referentes, como siempre).
- Vecinas del importador y de microcopy (38 ficheros: 2050*, 1905*, 2096, 2085, 1956*, 836*, 1194d, 2087, 1975, 1927, 709, 710, 726): 274 en verde, 0 en rojo, 1 saltado ajeno.
- QA local a 390 y 1280 px: ver abajo.
- QA en yaqu.app: la hace el orquestador tras el merge.

## QA local (390 / 1280)

En navegador real (Playwright), con los CSS y JS del panel de esta rama y los planes sacados del motor REAL de `dist/`
(un `apiRequest` falso los devuelve; todo sintético, sin BD ni yaqu.app). Seis cargas: clientes xlsx de 3 hojas,
productos xlsx de 2 hojas y productos CSV, cada una a 390×844 y a 1280×800.

| Medida | Clientes xlsx | Productos xlsx | Productos CSV |
|---|---|---|---|
| Aviso de la hoja | sí, «…la hoja “Precios <b>&”, de las 3…» | sí, «…de las 2…» | no sale (plan con `hoja: null`) |
| Nombre literal, sin `<b>` real | sí | sí | — |
| Aviso encima del recuento (`bottom` < `top`) | sí | sí | — |
| Desborde horizontal (`scrollWidth`/`clientWidth`) | 390/390 · 1280/1280 | 390/390 · 1280/1280 | 390/390 · 1280/1280 |
| Opción `activo` | (clientes no tiene ese rol) | «Activo» en col. 0 y 1; «De baja (“Sí” = no activo)» en Descatalogado | igual |
| Errores de consola / `pageerror` | ninguno | ninguno | ninguno |

Mirado a ojo, la captura de clientes a 390: el aviso va en gris (`csv-guia`), sobre la caja del recuento, en tres líneas y sin cortes.
No se pudo medir «De baja» en clientes porque ese importador no tiene el rol `activo`, y no le hace falta.

# SCRUM-2110 · importador: el desplegable «De baja (“Sí” = no activo)» se leía cortado a 390 px (ayudante del orquestador) · rama `scrum-2110-desplegable-de-baja-390`

**Medido contra:** `origin/main` = `7245127dbb4df1e5b87fef3124bc7b43a449cc09` · 2026-12-21T03:09:36Z

**Skill UI:** cargada · yaqu-premium-ui, antes de tocar `public/` (cambio de CSS en un componente: el desplegable de columna de la vista previa del importador).

A9: comprobación → `docs/master/evidencias/SCRUM-2110/medir-2110.mjs`
A9: comprobación → `tests/scrum553-etiquetas-pegadas.test.mjs`

**Qué pasaba** (yaqu.app, 21-dic-2026, reproducido en local en navegador antes de tocar nada): en la vista previa del
importador de productos, el desplegable CERRADO de la columna «Descatalogado» se leía «De baja (“Sí” = …» a 390 px.
El texto es firmado (SCRUM-1656 c.23779; ficha `docs/microcopy/2026-12-21-SCRUM-2099-hoja-leida-y-de-baja.md`) y
**no se ha tocado**. La causa es de maquetación: `.imp-rol` iba a `width:100%` de su celda, y un ancho en porcentaje
no empuja a la columna de una tabla. A 390 la celda se queda en su mínimo (150 px menos el relleno: 130 px de
desplegable) y ese rótulo pide 203. Con seis columnas pasaba también a 1280 (150 px), y otras opciones también se
cortaban («Precio sin IVA» por 3 px, «Referencia (SKU)»).

**Qué hace ahora:** `.imp-rol { width:100%;min-width:max-content }`. El ancho natural de un `<select>` es el de su
opción MÁS ancha, así que la columna crece hasta que cualquier opción se lee entera: la elegida y la que se elija
después. La tabla ya vive en `.imp-tabla-scroll` (scroll horizontal): crece la tabla dentro de su caja, la página no.
Es el CSS del componente compartido, así que vale para los tres importadores (clientes, productos, proveedores).
A 390 se ve una columna y media en vez de dos y cuarto; a cambio, ninguna se lee cortada.

**Ficheros:**
- `public/dashboard/css/styles.css` — una declaración en `.imp-rol`, con su comentario.
- `tests/scrum2110-desplegable-de-baja-390.test.mjs` — sin gate: ① `.imp-rol` declara `min-width: max-content`;
  ② ninguna regla que alcance al desplegable le pone tope ni otro mínimo; ③ las dos vistas lo pintan con `imp-rol`.
- `docs/master/evidencias/SCRUM-2110/medir-2110.mjs` — el banco de navegador (Edge por puppeteer-core): panel real
  de este árbol, plan del motor REAL de `dist/`, `.xlsx` sintético con columna «Descatalogado». Mide, por cada
  desplegable, si su ancho alcanza al que el navegador da a una copia suya con `width:auto` (① la opción elegida,
  ② la más ancha), y que la página no desborde. Segunda sonda independiente: el texto elegido en un `<span>` con
  la letra computada contra la caja de contenido. Control positivo sembrado en cada página (un gemelo forzado a
  60 px que ① tiene que ver recortado). Población: productos 3 y 6 columnas, y la vecina de clientes, a 390 y 1280.
  Espera a que acabe la animación de apertura del modal antes de medir y capturar.

**Medido:**
- Test nuevo, ANTES del arreglo: ① en rojo («`.imp-rol` no declara `min-width: max-content`»), ② y ③ en verde.
  Después: 3 de 3 en verde.
- PASO 0, banco sobre `origin/main` sin tocar (productos): salida 1, 22 hallazgos; en «Descatalogado», 130 px
  contra 203 a 390 con 3 columnas. A 1280 con 3 columnas cabía, como decía el aviso; con 6, no.
- **Fallo mío, corregido:** ese primer banco medía sin esperar a la animación de apertura del modal, y a 1280 los
  anchos salían escalados (148,4 contra 200,8, en vez de 150 contra 203). El veredicto no cambiaba (la escala es la
  misma para el desplegable y para su copia), pero las cifras sí, y las capturas dejaban ver el fondo. El banco
  ahora espera a que acaben las animaciones finitas antes de medir y capturar; todas las cifras de abajo son de
  después de esa espera.
- Banco con la cura QUITADA (la mutación ① aplicada a mano sobre el commit, `git diff --numstat` = 1/1, y
  `git restore --source=HEAD` después): salida 1, 30 hallazgos (los 22 de productos y 8 de ② en clientes, cuya
  opción más ancha pide 215 px y el desplegable medía 130 a 390 y 187,5 a 1280). «Descatalogado»: 130 contra 203 a
  390 (3 y 6 columnas) y 150 contra 203 a 1280 con 6. Salida en
  `docs/master/evidencias/SCRUM-2110/antes.txt`.
- Banco DESPUÉS: salida 0, 0 hallazgos, 0 ciegos, los 6 controles sembrados vistos; «De baja (“Sí” = no activo)»
  mide 203 de 203 a 390, 256,7 de 203 a 1280 con 3 columnas y 203 de 203 con 6; página 390/390 y 1280/1280 en los
  6 casos. Salida en
  `docs/master/evidencias/SCRUM-2110/despues.txt`.
- Mutaciones del catálogo del test (`docs/master/evidencias/SCRUM-1807/mutar-un-catalogo.mjs`): base limpia 3 de 3;
  **3 de 3 caen** (cura quitada → ①; tope `max-width` en móvil → ②; productos sin la clase `imp-rol` → ③). Salida en
  `docs/master/evidencias/SCRUM-2110/mutaciones.txt`.

- **Segundo fallo mío, cazado por la tanda:** el caso ③ del test nuevo buscaba `'<td><select …` con el `>` pegado
  a la etiqueta, y `scrum553-etiquetas-pegadas` subió de 20 a 21 y cayó. Arreglado en el test (`<td[^>]*>`), no en
  el guard; los dos en verde después (19 de 19).
- Tanda entera en local (`node --test` sobre `tests/*.test.mjs`, 2046 ficheros, TAP fuera del árbol), sobre el
  primer commit: 16324 tests · 16049 pass · **2 fail** · 273 saltados. Los dos rojos: el de `scrum553` de arriba
  (mío, arreglado) y `scrum351-topologia-node-modules` «CONTROL NEGATIVO: sobre el árbol de verdad», que cae por 30
  `node_modules` de OTROS worktrees de esta máquina que existen y no se pueden resolver (ENOENT; enlaces rotos en
  `.claude/worktrees/*` y `C:\yaqu-wt\s5-11dic-h6-punta`). No lo toca este cambio: mide la máquina, y en el CI no
  hay otros worktrees. Se reporta al orquestador, no se arregla aquí.

Mutaciones: catálogo → `tests/scrum2110-desplegable-de-baja-390.test.mjs`

**QA local (390 / 1280), capturas** en `docs/master/evidencias/SCRUM-2110/`, `antes-*` (cura quitada) y
`despues-*` de cada caso: `productos-3col-390`, `productos-3col-1280`, `productos-6col-390`,
`productos-6col-1280`, `clientes-4col-390` y `clientes-4col-1280` (`.png`). Mirado a ojo: a 390, antes
«De baja (“Sí”» y «Precio sin IVA» cortados; después, «De baja (“Sí” = no activo)» entero y la tabla con scroll
dentro de su caja. A 1280 con 3 columnas, igual antes y después. Todo sintético (productos «QA … 2110»; clientes
con teléfonos +34000000xxx y correos @example.com); sin BD, sin red, sin yaqu.app.

**QA en yaqu.app:** la hace el orquestador tras el merge.

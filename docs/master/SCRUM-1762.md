# SCRUM-1762 · Lavado de cara pantalla a pantalla

## PR-1 · FICHA del trabajo + lo transversal de styles.css (S2 · 20-nov-2026)

**Medido contra:** `origin/main` = `cde9d2f04da5567dc45233cd9356ddcbf5f7cb9e` · 2026-11-20T11:23:11Z (hora del `Date` de yaqu.app; el reloj de esta máquina va adelantado) — el mismo build que sirve yaqu.app hoy
**Fecha:** 20-nov-2026
**Rama:** `scrum-1762b-hallmark-ficha`
**Skill UI:** cargada (`yaqu-premium-ui` + `impeccable`, ANTES de tocar CSS. AB6: sin componente, sin texto y sin color
nuevos; todo sale de tokens que ya existían —`--brand-tint`, `--brand-tint-ink`, `--brand`, `--brand-ink`,
`--neutral-600`, `--danger-ink`, `--ring`—; los 44 px de la barra y el anillo de foco, intactos; iconos dibujados
con máscara en `currentColor`, con su salida para `forced-colors`.)

A9: comprobación → `tests/scrum836-ancla-de-mutacion-viva.test.mjs`

La primera tanda entera cazó cuatro defectos de FORMA míos en el test y el registro nuevos, todos por guards que ya
existían: `soloEjecutable` a pelo sin suelo (`tests/scrum719-el-suelo-de-los-doce.test.mjs`), `fichero` de las
mutaciones como identificador y no como literal (scrum757), `cae` con un nombre parecido y no el título EXACTO del test
(scrum836) y el ancla de medición sin hora (scrum267). Arreglados antes del push; la tanda se repitió entera.

**Orden del fundador (20-nov, cabecera del orquestador -25):** «con esta nueva skill darle otra lavada de cara... y lo
que se pueda mejorar dale». El plano es la auditoría hallmark de S2 de esa mañana
(`sondas-s2\evid-hallmark-20nov\`: `auditoria.json` + `sloplint-static.txt`), no una auditoría nueva.

### Qué se cambia (ropa, no función)
1. **La pestaña ABIERTA de la ficha se ve abierta** (hallazgo de más impacto). Era `btn-secondary` contra
   `btn-ghost`: dos grises. Ahora lleva la receta de «elegido» que ya usaban `#po-lista … [aria-current]` y el selector
   de cliente (`[aria-pressed]`): Verde Tinte + filete de `--brand` + texto `--brand-tint-ink`; el hover no se la quita
   y el foco suma `--ring` al filete.
2. **«+ Nuevo parte» a tamaño de botón normal.** En EN CURSO es la rellena de la ficha (SCRUM-1749, c.22041: sin
   `btn-sm`, y su clase NO se toca: `scrum1749` l.106 sigue exigiéndolo) pero heredaba los 18,66 px del primario
   grande (SCRUM-368) y salía el doble que sus vecinas. Regla acotada a `.detail-page--trabajo [data-abrir-parte]`:
   13,5 px, 44 px de alto, fondo `--brand-tint-ink` (blanco encima 5,48:1, AA por la vía normal). El CTA de la
   cabecera (`data-accion="cta"`) no se toca.
3. **Emojis → iconos del set del menú** (trazo de `.nav-icon`: 24×24, stroke 2, `currentColor`), dibujados por CSS
   con el patrón `--parte-icono` del parte: clases `con-icono con-icono--{hecho,telefono,whatsapp}`. ✅ de «Marcar
   terminado» (cabecera), 📞 y 💬 del bloque Cliente del lateral (`jobRailBlocks.js` pasa el NOMBRE del icono, no el
   emoji).
4. **Transversal (`styles.css`):** `.btn` sin `transition: all` (lista explícita) · `.progress-fill` ya no anima
   `width` (se va también su `reduce-motion`, que quedaba sin objeto) · **foco instantáneo**: los 12 selectores del
   sloplint (regla 15) dejan de transicionar `box-shadow`, que es su anillo de foco · pills a ≥4,5:1:
   `status-pill-draft` 4,25→6,89 (`--neutral-600`) y `status-pill-rejected` 4,41→7,60 (`--danger-ink`); las hermanas
   ya pasaban (accepted 4,57 · pending 6,84 · approval 6,88).

### Declarado (no entra)
- **«▶ Empezar» de la LISTA:** vive en `jobsView.js`, carril de S4, y lo vigila además `guard-lista-trabajos-917`
  por su literal. No es trivial desde S2: queda para S4. El «▶» del CTA de la ficha sale de `jobNextAction.js`, que
  comparte rótulo con esa lista: tampoco se toca para no partir el literal en dos.
- El toast «✅ Trabajo terminado» es texto: no entra en esta ronda.
- Sin tocar (según el encargo): textos (el subtítulo con eco), lo que pide decisión de DESIGN.md (gates 67 y F19), y
  los colores literales masivos (323 del sloplint).

### Huella de función
Idéntica salvo lo encargado, y se declara: el `textContent` de «Marcar terminado» pierde el «✅ » y el de las líneas
de teléfono/WhatsApp del lateral pierde «📞 »/«💬 ». Ninguna petición, ruta, estado ni orden de nodos cambia.

### Tests
- NUEVO `tests/scrum1762b-hallmark-ficha.test.mjs` (5): ① tinta de la pestaña · ② «+ Nuevo parte» · ③ iconos del
  lateral pintando la ficha en el banco · ④ transversal · ④ pills. **Rojo-primero: 5/5 rojos con los fuentes de
  `origin/main`**; verdes con la rama.
- CAMBIA `tests/scrum1680-ficha-terminar-y-cerrar.test.mjs` l.75-78 (busca «Marcar terminado» sin emoji y exige
  `con-icono--hecho`) y l.106 (el control de «no se ofrece» sin emoji, que si no quedaba ciego). Rojo contra main.
  Autorización del orquestador cobroflash-backend-25 (mensaje entre sesiones del 20-nov tarde; Jira caído, la pega él
  al volver), copiada LITERAL:
  «AUTORIZO (delegación c.21978, 20-nov tarde) cambiar exactamente estas exigencias y ninguna más, porque el requisito cambió con la lavada hallmark ordenada por el fundador (emojis→iconos), rojo-primero visto contra main: tests/scrum1680-ficha-terminar-y-cerrar.test.mjs L75-78 → busca «Marcar terminado» SIN emoji y exige la clase con-icono--hecho; L106 → el control «no se ofrece» también sin emoji (el assert viejo quedaba ciego al quitarlo). El literal «Marcar terminado» NO cambia de palabras: solo pierde el ✅, que pasa a icono.»

Mutaciones: catálogo → `tests/scrum1762b-hallmark-ficha.test.mjs`

Las 5 del catálogo, aplicadas una a una sobre la rama: **5/5 ROJO**.

### Capturas (fuera de git, A8)
`D:\MILLONARIO\cobroFlash\capturas\SCRUM-1762\b-ficha\{antes,despues}\` — antes = prod build cde9d2f04 (auditoría de
la mañana) · después = el mismo build con `styles.css`, `jobDetailView.js` y `jobRailBlocks.js` de la rama servidos
en local (sonda `sondas-s2\capturar-1762.mjs`, solo GET), admin a 390 y 1280. Medido después: 0 emojis visibles,
0 px de desborde, «+ Nuevo parte» 13,5 px × 44 px sobre rgb(4,120,87), pestaña abierta sobre rgb(236,253,245).

---

## PIEZA d · EL PARTE DE TRABAJO en escritorio aprovecha el ancho + pasada hallmark (S4 · 20-nov-2026)

**Medido contra:** `origin/main` = `5d6114fb18010482abcb7172882b5c0cf8b35760` · 2026-11-20T11:57:35Z
**Fecha:** 20-nov-2026
**Rama:** `scrum-1762d-hallmark-parte`
**Skill UI:** cargada (`yaqu-premium-ui` + `impeccable`, ANTES de tocar la hoja. AB6: sin texto, sin acción y sin color
nuevos; todo sale de tokens que ya existían (`--brand-tint-ink`, `--brand-ink`, `--ring`); una clase nueva,
`.parte-lateral`, que es solo contenedor; objetivos de 44 px y anillo de foco medidos por la sonda; capturas
antes/después a 390, 1280, 1536 y 1920, en borrador y firmado.)

A9: sin fallo que generalice — dos tropiezos de instrumento, cazados al leer la salida y repetidos en el momento: el primer rojo-primero se corrió sobre una copia de `origin/main` sin módulos ni `dist` y dos de sus «rojos» eran «no encuentro el módulo», no el defecto (se repitió con los fuentes de main dentro del árbol: 7/7 rojos con su motivo); y la primera versión de la sonda medía el desborde con `scrollWidth`, ciego bajo `overflow-x: clip` (lo que ya cuenta `tests/scrum1722c-la-hoja-del-parte-pide-su-ancho.test.mjs`), y pasó a buscar la caja más a la derecha.

**Orden del fundador (20-nov, cabecera del orquestador -25), literal:** «el aprte en escritorio tien edemasiado espacio
por lso lados» y «piensa mas mejoras en cuanto a la skill no la hemos usado para nada no ha mejorado nada visual no?
usala».

### Qué estaba mal (medido, sonda `evidencias/SCRUM-1762/d-parte/capturar-parte.mjs`, fuentes de `origin/main`)
- A 1920 la hoja del parte medía **1120 px centrados, con 276 px muertos a cada lado** (el mismo número que S2 midió en
  la ficha, SCRUM-1768), y la página 1844 px de alto en borrador. A 1280 ya eran dos columnas sin pasillos (SCRUM-1722b):
  el defecto empieza donde la pantalla pasa de 1440 (a 1536, 84 px a cada lado).
- En el parte firmado, «Volver al trabajo» era lo más grande de la pantalla: 600-688 px de ancho, letra de 18,66 px
  (el primario grande de SCRUM-368) y 36 px de alto, al final de la columna; «+ Nuevo presupuesto», también 36 px.
- Los botones del parte seguían con `transition: all` (sloplint 10a de la auditoría de la mañana).
- La firma del cliente: blanco de 15 px sobre `--brand`, **3,3:1** (no es texto grande: no llega a AA).

### Qué cambia (FORMA, no función)
1. **Sin pasillos (patrón 1768).** Desde 1200 px la hoja tiene tope de 1680 y no se centra: se alinea con el título de
   la barra. La cabecera sigue a todo el ancho.
2. **Una LATERAL de verdad** (`.parte-lateral`, 300-360 px; 380 desde 1440): las firmas y, en el parte firmado, sus dos
   salidas debajo («Volver al trabajo», «+ Nuevo presupuesto»), a la vista sin bajar. Es un contenedor en
   `parteDetailView.js` alrededor de tres nodos que ya eran contiguos; el orden del DOM y del tabulador no cambia.
3. **Desde 1500, la principal son dos columnas**: los pasos se leen por parejas en el orden del documento (borrador:
   horas | dictado, mano de obra | materiales, y los datos plegados en dos; firmado: datos | horas, mano de obra |
   materiales). El corte está en 1500 para que entre el portátil de 1536, donde cada columna mide 406 px (más que la
   hoja entera del móvil, 366). El alto de la página baja: a 1920 el borrador pasa de 1844 a **1198 px** y el firmado de
   1420 a **1080 px**; a 1536, de 1844 a **1255** y de 1420 a **871**.
4. **Hallmark:** las salidas a tamaño de botón normal (44 px, 15 px) y **un solo verde de primario** en la lateral, con
   AA (`--brand-tint-ink`, 5,48:1, la receta de S2 en 1762b) para «Volver al trabajo» y la firma del cliente · los
   botones del parte sin `transition: all` y con el **foco instantáneo** · las unidades del parte firmado, bajo su
   cabecera «UNDS» (quedaban a 60 px de ella) · la rejilla ya no reparte el alto que sobra entre sus filas (6 px de más
   sobre cada tarjeta a 1920×1080) · la tarea no pasa de 75 caracteres por renglón.
5. **MÓVIL NO SE TOCA.** Por debajo de 1200 px la lateral se disuelve (`display: contents`) y todo lo demás vive dentro
   de `@media (min-width: 1200px)` o más. La única regla que alcanza al móvil es la lista de `transition`, que no
   cambia ni un píxel en reposo.
- Ficheros: `public/dashboard/js/parteDetailView.js` y `public/dashboard/css/styles.css` (bloque «S4 · SCRUM-1762d», al
  final; un selector del bloque S4 · SCRUM-1722b pasa de `.parte-firmas` a `.parte-lateral`; y la línea de `transition`
  de la regla común de los botones del parte).

### Helper de 915c (firma del orquestador en acta §38)
`plantillaDelPresupuesto(parte)`, también en `window.partePlantillaDelPresupuesto`: UNA definición de «este parte da para
un presupuesto» y de lo que se le pasa al editor (canon de SCRUM-831). La usan las dos puertas de 915b, pintar el botón y
atarlo. Pedido por el orquestador `cobroflash-backend-25` (mensaje entre sesiones, 20-nov) para el lado de S2. El
comportamiento de 915b es idéntico: `tests/scrum915b-presupuesto-desde-el-parte.test.mjs` sigue en verde sin tocarlo.

### Declarado (no entra)
- **Candados de edición, cifras, flujos, el cuadro del dictado y su flujo (SCRUM-683), textos:** sin tocar.
- **El verde de la firma en el MÓVIL** sigue en `--brand` con 3,3:1. El arreglo es quitarle el `@media` a dos reglas del
  bloque; no lo hago porque el encargo dice que el móvil no se toca. Queda para decisión.
- Las unidades bajo «UNDS» se alinean solo en escritorio: en el móvil siguen como estaban, por lo mismo.
- En el parte firmado las unidades se leen «0.5» y en el borrador «0,5»: es formato de cifra, no ropa. No se toca.
- «Sin elegir» y «Sin notas» en los datos de un parte firmado son texto firmado (SCRUM-1698): no se tocan.
- Los colores literales del bloque viejo del parte (sloplint 48) y las píldoras BORRADOR/FIRMADO: la ficha del parte no
  pinta ninguna píldora; las de la lista las arregló S2 en 1762b.

### Huella de función
`capturar-parte.mjs` compara, entre el punto de partida de la rama y el árbol, las palabras, los botones (con sus `data-*`)
y las casillas (con su valor) de la hoja: borrador y firmado × 390/1280/1536/1920, **8/8 IDÉNTICAS** (borrador: 127 palabras,
16 botones, 20 casillas; firmado: 116, 7 y 3), 0 px de desborde y ninguna caja fuera. A 390 exige además las mismas cajas
(hoja, firmas, salidas) y el mismo alto de página que antes: 2345 y 1661 px, iguales. Controles por debajo de 44 px: de 5
a 3 en el firmado de escritorio (los 3 que quedan son las casillas nativas de 13 px de «Tipo», que ya estaban y cuyo
objetivo es su etiqueta). Medidas en `evidencias/SCRUM-1762/d-parte/medidas.json`.

### Tests
- NUEVO `tests/scrum1762d-parte-ancho-y-hallmark.test.mjs` (7): ① la lateral en la ficha pintada · ② el móvil no se
  toca · ③ desde 1200 · ④ desde 1500 · ⑤ salidas y verde con AA · ⑥ sin `transition: all` · ⑦ helper de 915c.
  **Rojo-primero: 7/7 rojos** (②-⑥ con el `styles.css` de `origin/main`; ① y ⑦ con su `parteDetailView.js`); verdes en
  la rama.
- **Ningún test existente cambia de exigencia.** Los 364 ficheros que tocan la ficha del parte, `styles.css` o los bancos
  pasan con el formato nuevo (683b, 1722c, 1693, 1700 y 915b incluidos), salvo dos casos de `scrum1199` que en este
  worktree no encuentran `express` (el árbol no tiene `node_modules` propio) y que no tocan nada de esto.
- **UNA línea en un test de S2, tras mergear main (entró #3273, la 915c).** `tests/scrum915c-presupuesto-desde-la-lista-de-partes.test.mjs`
  l.58 simulaba «el helper no existe» con un `delete` hecho desde fuera del contexto `vm` del banco. Medido con una
  sonda sobre el banco real: recién cargado, dentro = `function`; tras el `delete`, dentro = `function` y fuera =
  `undefined`; tras asignar `undefined`, dentro = `undefined`. En main pasaba porque la función aún no existía; con el
  helper real en el árbol, el caso de l.94 caía («botón sin la función de S4»). La exigencia no cambia.
  Autorización del orquestador `cobroflash-backend-25` (mensaje entre sesiones del 20-nov; Jira caído), copiada LITERAL:
  «AUTORIZO (delegación c.21978, 20-nov ~17:25) tocar UNA línea del fichero de S2 tests/scrum915c-presupuesto-desde-la-lista-de-partes.test.mjs L58: `delete banco.ctx.partePlantillaDelPresupuesto;` → `banco.ctx.partePlantillaDelPresupuesto = undefined;`. Motivo MEDIDO con sonda: el delete desde fuera del contexto vm no borra lo que ve el código de dentro (dentro seguía function; con undefined asignado, dentro = undefined); en main pasaba solo porque la función no existía aún. La exigencia NO cambia — ahora el caso mide DE VERDAD el fallback que dice medir. jobDetailView.js:1969 pregunta typeof !== 'function', así que undefined dispara el fallback como debe.»
- Tras el merge de main: 15 ficheros alrededor del parte, la 915b/915c y los guards de forma, en verde; mutaciones 7/7 y
  sonda 8/8 repetidas. La tanda ENTERA posterior al merge no se tiene: la paró el sistema por falta de memoria en la
  máquina. La anterior al merge (13.990 casos) dio 23 fallos, todos del entorno de este worktree (cliente de Prisma por
  detrás del esquema, sin `node_modules` propio, un formato de fecha de Node) y ninguno en ficheros de esta pieza.

Mutaciones: catálogo → `tests/scrum1762d-parte-ancho-y-hallmark.test.mjs`

Las 7 del catálogo, aplicadas una a una sobre la rama (`evidencias/SCRUM-1762/d-parte/mutaciones.mjs`): **7/7 ROJO**.

### Capturas (fuera de git, A8)
`D:\MILLONARIO\cobroFlash\capturas\SCRUM-1762\d-parte\{antes,despues}-parte-{borrador,firmado}-{390,1280,1536,1920}.png`.
Antes = fuentes de `origin/main` 5d6114fb1; después = el árbol de la rama; los dos con el shell real del panel
(`scripts/_banco-lista.mjs`).

### Pendiente
- El «me gusta» del fundador sobre las capturas: lo trae el orquestador, y S4 no cierra.
- Regla 42 tras el merge: ver el parte en yaqu.app a 1280 y 1920 (cuenta QA, partes #21 y #22) y cotejar con las capturas.
## PR-2 · INICIO (S2 · 20-nov-2026)

**Medido contra:** `origin/main` = `cde9d2f04da5567dc45233cd9356ddcbf5f7cb9e` · 2026-11-20T11:23:11Z
**Rama:** `scrum-1762c-hallmark-inicio` (desde PR-1: los dos anexan al final de styles.css)
**Skill UI:** cargada (`yaqu-premium-ui` + `impeccable`; iconos del set del menú; tokens existentes)
A9: sin fallo que generalice — el tramo se cortó por límite de uso antes de la tanda entera y se retomó; nada entró sin tanda.

- Estructura: «Para hoy» (franja de la Lista, `pintarCifrasDeLaLista`) arriba también para el admin · «Dinero en juego» debajo · «Completa tu configuración» AL FINAL (ranura `#home-configuracion`; el equipo se inserta antes).
- Ropa: emojis → iconos del menú (⚙ 💶 ⚡ 👤 💰 🚀 ⚠; 👋 fuera; 🎉 → ✓ en línea) · sin raya lateral en `.home-hero-card` · 16 px bajo los avisos · un solo H1 (saludo → h2).
- Texto FIRMADO por c.21978: «Cotizaciones» → `appLocale.quotePlural` (el literal del menú) · «0%» con 0 enviados → «—» neutro.
- Tests: NUEVO `scrum1762c-hallmark-inicio` (4) · CAMBIAN 698 (148→151, delta medido por identidad) y 601 (980→1000).
  Autorización del orquestador cobroflash-backend-25 (mensaje entre sesiones; Jira caído, la pega él al volver), copiada LITERAL:
  «AUTORIZO (delegación c.21978, 20-nov ~13:25 local) cambiar exactamente estas exigencias y ninguna más, por el PR-2 de la lavada hallmark de Inicio ordenada por el fundador, rojo-primero visto: ① tests/scrum698-vistas-que-no-se-miden.test.mjs → renderHomeView 148→151, delta MEDIDO por identidad (+div#home-hoy «Para hoy» arriba · +div#home-configuracion ranura final · +span.con-icono--hecho el ✓ del 🎉); las otras tres vistas intactas. ② tests/scrum601-copy-del-documento-vs-flag.test.mjs → re-anclaje por posición de la nota «100% al aceptar» de homeView 980→1000 (medido en main y rama), patrón 1390y/1701/1686/1717.»
  El orquestador RATIFICA aplicar la firma con `appLocale.quotePlural` (el literal del menú) en vez de la palabra fija. «Cotización #8» y «Sin cotizaciones aceptadas aún» quedan declarados para otra ronda con firma propia.

Mutaciones: catálogo → `tests/scrum1762c-hallmark-inicio.test.mjs`

Capturas (fuera de git, A8): `D:\MILLONARIO\cobroFlash\capturas\SCRUM-1762\c-inicio\despues\` (admin y operario, 390 y 1280); el antes es la auditoría de la mañana (`sondas-s2\evid-hallmark-20nov\inicio-*`). Medido después: 0 emojis, un solo H1 («Inicio»), 0 px de desborde.

### Regla 42 del PR-1 (verificado en yaqu.app)
#3271 mergeado (11:50Z). yaqu.app sirve el build `5d6114fb18010482abcb7172882b5c0cf8b35760`, que lo contiene. La sonda
`sondas-s2\capturar-1762.mjs` con `PROD=1` (sin servir nada local, solo GET), trabajo QA 77, admin 390 y 1280, mide
lo mismo que el «después» local: pestaña abierta sobre rgb(236,253,245), «+ Nuevo parte» 13,5 px × 44 px sobre
rgb(4,120,87), 0 emojis y 0 px de desborde. Capturas: `D:\MILLONARIO\cobroFlash\capturas\SCRUM-1762\b-ficha\r42-prod\`.

### PR-2 · exigencias que cambian además de 698 y 601 (cazadas por la tanda; AUTORIZADAS)
- `tests/scrum1341-actividad-del-equipo-sin-importes.test.mjs` L403 y L434: la cabecera «Cotizaciones» pasa a «Presupuestos» (el texto firmado).
- `tests/scrum1686h4-inicio-operario.test.mjs` ⑥: exigía que el admin NO tuviera «Para hoy»; ahora exige que lo tenga, con la misma franja, sin «Por cobrar» y pidiendo su lista una vez.
- `tests/scrum1762c-hallmark-inicio.test.mjs`: control hermano de la negación «Cotizaciones» (SCRUM-237), que con `quotePlural` de LatAm tiene que salir «Cotizaciones».
Rojo-primero: las tres caen con el `homeView.js` de `origin/main`.

Autorización del orquestador cobroflash-backend-25 (mensaje entre sesiones; Jira caído), copiada LITERAL:
«AUTORIZO (delegación c.21978, 20-nov ~13:50 local) cambiar exactamente estas exigencias y ninguna más, consecuencia directa de lo firmado para el PR-2 (texto «Cotizaciones»→literal del menú y «Para hoy» arriba para todos), rojo-primero visto contra main: ① tests/scrum1341-actividad-del-equipo-sin-importes.test.mjs L403 y L434 → la cabecera esperada pasa a 'Presupuestos'; ② tests/scrum1686h4-inicio-operario.test.mjs ⑥ → el admin SÍ tiene «Para hoy», con la misma franja, sin «Por cobrar» y pidiendo su lista UNA vez (['jobs']).»
El control hermano de scrum237 va dentro del test propio (no pide firma, dicho por el orquestador). Tanda local: cortada por el sistema por memoria a ~6.400 pruebas; por decisión del orquestador, arbitra el CI.

## 24-dic-2026 · S2 · SCRUM-1762p · el lavado de la lista de Presupuestos

**Medido contra:** `origin/main` = `3a53d0bf0759fa20dd4c31d32a105387f10bcacc` · 2026-12-24T12:28:19Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762p-lista-de-presupuestos.test.mjs`

La lista habla como la de Trabajos (1725j y 2009): tarjeta en escritorio, una tarjeta por presupuesto en el móvil, y cliente e
importe mandan. Mismos textos, acciones, filtros y orden. `quotesListView.js` se queda sin estilos en línea.

- La tabla se ordena por **su** ancho (`@container`), no por el de la ventana, porque el menú lateral le quita 248 px. Sin sitio para
  «Método» y «Etiquetas», ese dato va bajo el cliente; en el móvil sigue sin salir, como antes.
- El nombre se corta a dos renglones; entero, al pasar el ratón y en la ficha. El importe nunca se corta.
- El error sale entre los filtros y la tabla (antes, debajo de todo) y se anuncia. Los emojis que hacían de icono son iconos del menú. «Crear mi primer
  presupuesto» pierde su 🚀: texto firmado en SCRUM-1656 c.24908.
- «Historial de presupuestos» se queda para lectores de pantalla: a la vista ya lo dice la barra de arriba.

| medido en navegador con nombres larguísimos e importes de seis cifras, antes → después | 390 | 768 | 1280 | 1920 |
|---|---|---|---|---|
| alto de la página con 8 presupuestos | 2043 → 1817 | 1025 → 1152 | 1491 → 995 | 955 → 941 |
| fila más alta | 228 → 178 | 100 → 138 | 339 → 110 | 77 → 96 |
| lo que la tabla se sale de su caja (px) | 0 → 0 | 0 → 0 | 15 → 0 | 0 → 0 |

En los 36 casos (4 anchos × varios, 3, 0, 200, cargando, error, sin resultados, archivados y operario): 0 desbordes, 0 controles de menos
de 44 px y 0 avisos CSP de la vista. También sin desborde a 320, 360, 641, 820, 1024, 1440 y 1600.

**Queda, en piezas compartidas:** la tecla «N» del botón verde (contraste 3,3), los estilos en línea del esqueleto (`api.js`) y los de las
pestañas (`quotesTabs.js`).

`scrum1773` quita la fila de `quotesListView.js` (total 417 → 414) y `scrum1866`, la suya.

`scrum713c` baja su techo de 316 a 305.

**Permiso del fundador**, escrito en la ventana del orquestador el 24-dic-2026 a las 13:47:37Z, uuid
c1b9a8df-dc57-46bf-be5f-60247b4b7be3 (registro en SCRUM-1656): «me gusta la lista de Presupuestos, súbela y apunta sus cambios en el
vigilante». El vigilante es `scripts/guard-lista-trabajos.mjs`: exigía a Presupuestos el HTML de main; ahora declara las 19 piezas que
cambian y sigue exigiendo que el resto sea idéntico.

Mutaciones: catálogo → tests/scrum1762p-lista-de-presupuestos.test.mjs

## 24-dic-2026 · S2 · SCRUM-1762q · la lista de Presupuestos no pinta respuestas viejas

**Medido contra:** `origin/main` = `d9a2499129a14042a3586f0788551d9af9574220` · 2026-12-24T15:11:33Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762q-lista-sin-respuestas-viejas.test.mjs`

Con «Aceptado» y enseguida «Enviado», si lo aceptado llegaba tarde el selector decía «Enviado» y la lista enseñaba los aceptados.
`apiRequest` ya ordena las peticiones de la MISMA ruta, pero dos filtros son dos rutas distintas. Ahora `loadQuotes` lleva el turno que
ya tenía Clientes (SCRUM-1043): solo pinta la última petición, y ni una respuesta, ni un error, ni un contador viejo pisan a la nueva. Si
ya se salió de la pantalla, no pinta. Visto en navegador con la primera respuesta 1,5 s tarde: antes, el aceptado; después, el enviado.

**Gastos (S2) tenía lo mismo** en la lista y en el total del mes: el mismo turno en los dos.

| lista | ¿puede pintar un filtro viejo? |
|---|---|
| Facturas (J1) | sí: pide por estado, búsqueda y fechas, y no lleva turno. Sin tocar |
| Clientes (J2) | no: de ahí sale el turno |
| Trabajos (S4), Cobros (J2) y Albaranes (S2) | no: piden una vez y filtran sobre lo que ya llegó |

**De paso, solo en `styles.css`:** el texto de ayuda del buscador (216 px) cabe entero de 320 a 1920 px; antes se cortaba a 641 y 768 sin
filtro de etiquetas (158 px a 768) y a 1100 y 1280 con él. La × de «¿Qué entra en la factura?» y de «¿Qué entra en el presupuesto?» pasa
de 32×44 a 44×44 px.

Mutaciones: catálogo → tests/scrum1762q-lista-sin-respuestas-viejas.test.mjs

## 24-dic-2026 · SCRUM-1762r · Gastos: las cifras de arriba siguen al mes elegido

**Medido contra:** `origin/main` = `35d61f6e2e0418a56701fe23302a2d0c1fc1d445` · 2026-12-24T15:58:37Z
A9: comprobación → `tests/scrum1762r-resumen-de-gastos-del-mes.test.mjs`

Visto en yaqu.app al comprobar 1762q: con noviembre elegido, la lista decía «Sin gastos este mes» y arriba seguía el total de diciembre.
El cambio de mes recargaba la lista y no el resumen. Ahora pide los dos. Si las cifras del mes elegido no llegan, el hueco queda vacío:
antes se habrían quedado las del otro mes. La categoría no las cambia: son del mes entero, como dice su rótulo.

Mutaciones: catálogo → tests/scrum1762r-resumen-de-gastos-del-mes.test.mjs

## 24-dic-2026 · S2 · SCRUM-1762s · Informes: las cifras son las del año elegido

**Medido contra:** `origin/main` = `9afd0aa64b028abbb3e3304efc6d45976c5a6860` · 2026-12-24T16:49:32Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762s-informes-del-anio-elegido.test.mjs`

Con 2025 y enseguida 2026, si lo de 2025 llegaba tarde el selector decía 2026 y la gráfica, la tabla, el IVA del 303, el resumen del
trimestre y «Cómo te pagan» enseñaban 2025. Ahora cada bloque lleva su turno, como Presupuestos (1762q): solo pinta su última petición, y
un error viejo no borra las cifras buenas. Visto en navegador a 390, 768 y 1280 con lo de 2025 retrasado 1,5 s. El borrador 111/115 ya lo
llevaba (SCRUM-1721).

**En la misma pantalla:**

- Si falla el IVA o el resumen del trimestre, se quedan su título y sus cuatro botones de trimestre, que sirven para reintentar.
- «Error al cargar analytics.» se va: si el embudo falló, se vuelve a pedir al cambiar de año o de trimestre. Si cargó bien, no.
- Las descargas CSV toman el año al elegirlo. Antes esperaban a la gráfica: si fallaba, bajaban el año anterior.
- Si «Cómo te pagan» falla, se esconde, como ya hacía en la primera carga. Antes se quedaba el año anterior.

Ningún texto nuevo y ningún cálculo tocado.

Mutaciones: catálogo → tests/scrum1762s-informes-del-anio-elegido.test.mjs

## 24-dic-2026 · SCRUM-1762t · «Hay una versión nueva de YaQu» cabe entero

**Medido contra:** `origin/main` = `6af727a95d9f4c81d2766fec66436fc13dde1e24` · 2026-12-24T17:42:40Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762t-aviso-de-version-nueva.test.mjs`

Con `left: 50%` el navegador solo le daba media pantalla: a 320 y 390 px salía un óvalo de siete renglones que cortaba el texto. Ahora
ocupa la pantalla menos 16 px por lado, con la esquina de las tarjetas. No cambia ni el texto ni cuándo sale.

| medido en navegador, antes → después | 320 | 390 | 768 | 1280 |
|---|---|---|---|---|
| caja (px) | 208×172 → 288×85 | 208×172 → 358×68 | 384×63 → 518×68 | 480×63 → 518×60 |
| renglones del texto | 7 → 3 | 7 → 2 | 2 → 1 | 2 → 1 |
| alto de «Recargar» (px) | 33 → 44 | 33 → 44 | 33 → 44 | 33 → 36 |

Medido en Gastos, que tiene la barra «Nuevo gasto» fija abajo: el aviso no la pisa, ni al «?» de ayuda. Mientras está, la página guarda
192 px al final, y su último botón se puede subir por encima. A media página sigue flotando sobre lo que haya debajo. «Recargar» lleva
el verde del botón pequeño de la casa (blanco sobre verde oscuro, 5,48:1; antes 3,3:1).

Los dos `style.cssText` pasan a `styles.css`: el techo de `scrum713c` baja de 305 a 303. Bajarlo lo endurece: lo autoriza el orquestador.

Mutaciones: catálogo → tests/scrum1762t-aviso-de-version-nueva.test.mjs

## 24-dic-2026 · SCRUM-1762u · cuatro detalles de pantalla

**Medido contra:** `origin/main` = `41bc6632829afc94cc7da8cddc9b8c45134415d5` · 2026-12-24T18:50:01Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762u-detalles-de-pantalla.test.mjs`

Cuatro fallos vistos hoy en yaqu.app por QA. Los cuatro se reprodujeron en navegador, con datos simulados, antes de tocar.

- **Plantillas.** «1 LÍNEA» ya no se parte: cede el nombre, que baja de renglón y se lee entero, también si es una sola palabra. Donde los
  tres botones en fila no dejan sitio al nombre (641–720 y 769–1023 px) van uno debajo de otro.
- **«Usar plantilla».** El nombre baja de renglón dentro de su botón. La píldora pasa a la esquina de las tarjetas: con varios renglones,
  la curva se comía el texto.
- **Informes.** La tarjeta blanca era «Rentabilidad por servicio»: se pide junto al embudo y el error de los dos sale en la del embudo. Ahora
  no se enseña hasta que hay algo dentro. Lo mismo con «Resumen mensual» cuando falla la cuenta del año.
- **«Revisar pago».** Si falla, dice «No se ha podido completar la acción. Vuelve a intentarlo.» (`TEXTO_ERROR_GENERICO`, firmado en SCRUM-1124
  c.17002) por `mensajeParaPersona`. La petición no cambia.

| medido en navegador con dos nombres larguísimos, antes → después | 390 | 768 | 820 | 1280 |
|---|---|---|---|---|
| Plantillas: lo que la tabla se sale de su caja (px) | 531 → 0 | 555 → 0 | 98 → 0 | 0 → 0 |
| Plantillas: botones fuera de la vista | 0 → 0 | 12 → 0 | 8 → 0 | 0 → 0 |
| Plantillas: alto de la pastilla más alta (px) | 24 → 24 | 24 → 24 | 59 → 24 | 59 → 24 |
| «Usar plantilla»: nombres que se salen de su botón, de 4 | 2 → 0 | 2 → 0 | 2 → 0 | 2 → 0 |

Clientes, Proveedores y las fichas rápidas del editor salen idénticas, píxel a píxel, a 390, 768 y 1280.

**Queda:** el mismo texto técnico en «Gestionar suscripción» de Planes (`plansView.js`, `openPortal`), que pide la misma ruta.

Mutaciones: catálogo → tests/scrum1762u-detalles-de-pantalla.test.mjs

## 24-dic-2026 · SCRUM-1762v · «Verla» abre la foto recién elegida, y el cliente del presupuesto se lee entero

**Medido contra:** `origin/main` = `22365e8e799a92a8f0d44403c2f151da639db814` · 2026-12-24T19:26:50Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762v-ver-foto-y-nombre-largo.test.mjs`

**Gasto nuevo.** Con una foto recién elegida, «Verla» no hacía nada: pedía abrir un `data:` como página, y los navegadores no lo hacen.
Ahora abre el visor de las fotos del parte, encima del gasto. Se cierra con ✕, Esc o «atrás», y el gasto a medio escribir sigue ahí. La
foto ya guardada se abre como siempre, en otra pestaña. Si el navegador no sabe pintar lo elegido (un HEIC en Chrome, un PDF), no hay
miniatura y tampoco queda «Verla». En el visor, una foto sin fecha ni texto ya no lleva un guion suelto.

Ninguna otra pantalla abre un `data:` como página: las demás abren una dirección del servidor.

**Ficha del presupuesto.** El nombre, el teléfono y el correo largos parten en renglones, y también lo de «Decisión».

| medido en navegador: cuánto se salía el texto del hueco, antes → después | 390 | 768 | 1280 |
|---|---|---|---|
| nombre de una sola palabra, 104 letras | 491 px → 0 | 113 px, encima de «Decisión» → 0 | encima de «Decisión» → 0 |
| correo de 94 letras | 404 px → 0 | 26 px → 0 | encima de «Decisión» → 0 |
| teléfono con varios números | 176 px → 0 | 0 → 0 | 0 → 0 |

Mutaciones: catálogo → tests/scrum1762v-ver-foto-y-nombre-largo.test.mjs
## 24-dic-2026 · SCRUM-1762w · la lista de Albaranes, como la de Presupuestos

**Medido contra:** `origin/main` = `49b1fc9fcf82679c1d78d6a909469ef142b86a87` · 2026-12-24T20:01:34Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762w-lista-de-albaranes.test.mjs`

Mismo lenguaje que 1762p. Le faltaba: a 768 y 1280 px el importe, el estado y el botón quedaban fuera de la vista con nombres largos, el
número se partía en renglones, los controles medían 34-36 px, al cargar la pantalla estaba en blanco y el icono del vacío era un emoji.

- La tabla se ordena por **su** ancho. Hasta 860 px, una tarjeta por albarán; por encima, columnas, con el cliente y el trabajo a dos
  renglones como mucho (enteros en `title` y en la ficha).
- «Emisión» solo sale desde 1100 px de tabla (pantallas de unos 1400). Por debajo sigue en la ficha: SCRUM-1559i ya lo decidió para
  pantallas de menos de 1280, y a 1280 tampoco cabía.
- Mientras carga, el esqueleto de la casa. El error se anuncia (`role="alert"`).

| medido en navegador, nombres largos, antes → después | 390 | 768 | 1280 |
|---|---|---|---|
| lo que la tabla se sale de su caja (px) | 0 → 0 | 0 → 0 | 474 → 0 |
| piezas fuera de la vista (a 390, las pestañas, que se deslizan) | 2 → 2 | 46 → 0 | 35 → 0 |
| fila más alta (px) | 240 → 199 | 65 → 149 | 88 → 69 |
| controles de menos de 44 px (sin contar enlaces de texto a 1280) | 0 → 0 | 2 → 0 | 3 → 0 |

Ni texto, ni acción, ni orden, ni petición cambian. A 1280 el enlace del trabajo es texto dentro de la fila (18-36 px, para ratón).

Mutaciones: catálogo → tests/scrum1762w-lista-de-albaranes.test.mjs

## 24-dic-2026 · SCRUM-1762w · la lista de Solicitudes, como la de Presupuestos

**Medido contra:** `origin/main` = `49b1fc9fcf82679c1d78d6a909469ef142b86a87` · 2026-12-24T20:03:41Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762w-lista-de-solicitudes.test.mjs`

Ya eran tarjetas y ya cabían; se retoca lo que faltaba:

- El filtro medía 32 px y ahora 44. «+ Apuntar en espera» pasa de 36 a 44 en el ordenador.
- El contacto, la fecha y los rótulos iban en un gris claro (`--neutral-400`) por debajo del contraste mínimo: ahora `--muted`.
- Un nombre largo ya no empuja el estado y la fecha al renglón de abajo. Sin correo, el teléfono ya no empieza por « · ».
- En el móvil los botones llenan su renglón y «+ Crear presupuesto» tiene el suyo.
- El error, una línea roja pequeña, sale en la caja de error de la casa y se anuncia. Los emojis de icono (vacío y «Fotos del cliente»)
  son los del menú.
- La lista usa hasta 1120 px (antes 860) y el texto del cliente se lee a unos 80 caracteres por renglón.

| medido en navegador, nombres largos, antes → después | 390 | 768 | 1280 |
|---|---|---|---|
| alto de la página (px) | 2044 → 1985 | 1513 → 1449 | 1471 → 1411 |
| controles de menos de 44 px | 1 → 0 | 1 → 0 | 2 → 0 |

Los `style.cssText` de la vista (cuatro) pasan a la hoja: el techo de `scrum713c` baja de 303 a 299. «🔴 Urgente» y «📷 n fotos» son
textos firmados y no se tocan.

Mutaciones: catálogo → tests/scrum1762w-lista-de-solicitudes.test.mjs

## 24-dic-2026 · SCRUM-1762w · la lista de Productos, como la de Presupuestos

**Medido contra:** `origin/main` = `49b1fc9fcf82679c1d78d6a909469ef142b86a87` · 2026-12-24T20:08:45Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762w-lista-de-productos.test.mjs`

Era la que peor estaba: en el móvil el estado y los botones quedaban siempre fuera de la vista. Con un nombre largo, también el precio, y
a 1280 px «Editar» salía cortado y «Desactivar» no salía.

- La tabla se ordena por **su** ancho: hasta 900 px, una tarjeta por producto; por encima, las ocho columnas. En tarjeta, IVA, coste y
  proveedor llevan delante el rótulo que ya tenía su columna; en el móvil siguen sin salir, como antes.
- Nombre, descripción y proveedor se cortan a dos renglones y van enteros en `title` y en «Editar».
- El alta: los mismos campos en el mismo orden, repartidos según el sitio y con la misma separación.
- Si la carga falla, se van el esqueleto y el «Cargando…», que se quedaban para siempre debajo del error. El error se anuncia.
- De paso: nombre, descripción y proveedor se pintan como texto. Antes entraban en la plantilla sin escapar.

| medido en navegador, nombres largos, antes → después | 390 | 768 | 1280 |
|---|---|---|---|
| lo que la tabla se sale de su caja (px) | 156 → 0 | 0 → 0 | 136 → 0 |
| piezas fuera de la vista | 57 → 0 | 75 → 0 | 20 → 0 |
| fila más alta (px) | 65 → 182 | 65 → 147 | 130 → 91 |
| alto de la página (px) | 1722 → 2076 | 1614 → 1624 | 1294 → 1177 |

En el móvil la página crece porque ahora cada producto enseña su precio, su estado y sus botones.

**Queda:** el alta sigue siempre por encima de la lista, y en el móvil la lista empieza a unos 1000 px. Y si falla una búsqueda (no la carga),
el esqueleto se queda y no se dice nada: `refresh().catch(() => {})`. Ninguna de las dos es aspecto.

Los `style.cssText` de la vista (siete) pasan a la hoja: el techo de `scrum713c` baja de 299 a 292.

Mutaciones: catálogo → tests/scrum1762w-lista-de-productos.test.mjs

## 24-dic-2026 · SCRUM-1762x · Productos dice cuándo falla una búsqueda

**Medido contra:** `origin/main` = `49b1fc9fcf82679c1d78d6a909469ef142b86a87` · 2026-12-24T20:22:31Z, encima de SCRUM-1762w (`3fc0b27a5`)
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762x-busqueda-de-productos.test.mjs`

Si fallaba una búsqueda o «Solo activos», la lista se quedaba en «Cargando…» para siempre. Ahora hace lo mismo que la carga inicial: fuera
la tabla y «Error cargando productos.», el texto que ya había. Al volver a cargar bien, ese aviso se va; los demás («Producto creado.», «El
nombre es obligatorio.») no los toca.

- **Carrera:** cada tecla pide la lista entera. Solo pinta la última petición, también si falla: el turno de Presupuestos (SCRUM-1762q).
- **Sin red** la carga inicial y «Recargar» enseñaban «Failed to fetch». Las cuatro pasan por `mensajeParaPersona` (SCRUM-1233).

Medido en navegador a 390, 768 y 1280, con una búsqueda sin red: 6 filas de esqueleto y ningún aviso → 0 filas y el aviso; al buscar otra vez
con red, la lista vuelve y el aviso se va.

**Acción hecha, lista caída.** Al guardar, activar o desactivar, y crear, si la acción iba bien y fallaba releer la lista, salía un error como si
hubiera fallado la acción; al importar no se decía nada, y al cargar el catálogo del gremio, «No se pudo cargar el catálogo». Ahora la acción
se cuenta como hecha, con su texto de siempre, y debajo, en otra caja, «Error cargando productos.». Cuando la lista vuelve queda solo lo hecho.
Los avisos se traen a la vista: en el móvil quedaban por encima de la pantalla. Si la acción falla de verdad, todo sigue igual. Tras un alta
buena el formulario queda vacío, y volver a pulsar «Crear producto» no manda nada.

Mutaciones: catálogo → tests/scrum1762x-busqueda-de-productos.test.mjs y tests/scrum1762x-accion-hecha-lista-caida.test.mjs

## 24-dic-2026 · SCRUM-1762y · En Productos, un envío cada vez

**Medido contra:** `origin/main` = `49b1fc9fcf82679c1d78d6a909469ef142b86a87` · 2026-12-24T20:55:23Z, encima de SCRUM-1762x (`b2b339469`)
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762y-un-envio-cada-vez.test.mjs`

Un doble clic (o Enter dos veces) en «Crear producto» mandaba dos altas, y «Activar/Desactivar», dos cambios. Ahora el botón se desactiva
mientras se envía, como el resto de la casa, y vuelve al acabar, vaya bien o mal. Si tenía el foco, lo recupera.

- **Censo de lo que escribe en esta vista:** crear y activar/desactivar no lo tenían. Guardar la edición y el catálogo del gremio sí, pero
  perdían el foco. Con el selector de oficio abierto, el botón de arriba podía cargar a la vez: ya no. El importador ya lo tenía: no se toca.
- **Doble clic en «Desactivar» con un aviso puesto:** el aviso se iba, las filas subían y el segundo clic desactivaba otro producto. Ahora el
  aviso se queda hasta que llega el nuevo.
- **Avisos del alta:** si quedan fuera de la pantalla se traen a la vista; si ya se ven, la página no se mueve.

Medido en navegador a 390, 768 y 1280, antes → ahora: Enter dos veces, 2 envíos → 1; aviso del alta visible a 390 y 768, no → sí.

Mutaciones: catálogo → tests/scrum1762y-un-envio-cada-vez.test.mjs

## 24-dic-2026 · SCRUM-1762y2 · Un doble clic, un cambio, también con el servidor rápido

**Medido contra:** `origin/main` = `8714e110676b8a4545cc97890160b6069d6788bb` · 2026-12-24T21:26:32Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762y2-doble-clic-rapido.test.mjs`

SCRUM-1762y apaga el botón mientras se envía. Con el servidor rápido la lista ya se había repintado cuando llegaba el segundo clic, y caía en
un botón nuevo: deshacía el cambio, o desactivaba otro producto si el aviso había bajado las filas o si «Solo activos» quitaba la pulsada.

- **El segundo clic no hace nada.** Se tragan los clics en el mismo sitio de la pantalla (40 px) mientras se envía y hasta 600 ms después de
  repintar. Un clic de ratón o dedo en otro sitio pasa siempre. Con teclado se compara el botón, no el sitio (SCRUM-1762y3, al final).
- **Las filas no se mueven.** El aviso de Activar/Desactivar va fijo bajo la barra y dura lo que un aviso flotante. Si había otro en su sitio,
  se guarda el hueco. Al releer no se quitan las filas: el esqueleto encogía la página.
- **Misma grieta en los otros tres:** «Crear» tapaba «Producto creado.» con «El nombre es obligatorio.»; en «Editar» el segundo clic cerraba la
  ventana; en «Guardar» caía en la fila de debajo; y también el catálogo del gremio.
- **Foco:** vuelve al botón de ese producto, ya repintado. Si «Solo activos» lo ha quitado de la lista, no va a ningún sitio.
- **Sin red,** crear, guardar y activar decían «Failed to fetch»: ahora, su texto de siempre.

Medido en navegador a 390, 768 y 1280, con guardar/releer/segundo clic de 60/60/200, 100/100/350, 150/150/450 y cuatro más, arriba, con la
página bajada y al fondo, con y sin aviso previo y «Solo activos»: 444 comprobaciones, 0 mal. Con el código de antes, 366 de 440.

Mutaciones: catálogo → tests/scrum1762y2-doble-clic-rapido.test.mjs

## 24-dic-2026 · SCRUM-1762z · Los avisos de error, donde se ven: dentro de su ventana

**Medido contra:** `origin/main` = `8714e110676b8a4545cc97890160b6069d6788bb` · 2026-12-24T21:37:54Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762z-avisos-tras-la-ventana.test.mjs`

Censo en navegador a 390, 768 y 1280 (mismo resultado en los tres), provocando el fallo en cada ventana.

| Ventana | Fichero | Carril | Medida | Ahora |
|---|---|---|---|---|
| Editar proveedor | `providersView.js` | S2 | en la página, tapado | arreglado |
| Renombrar plantilla | `templatesView.js` | S2 | en la página, tapado | arreglado |
| Importar productos y proveedores | `importadorCatalogo.js` | S2 | dentro, fuera de la vista (378 px por encima a 390) | arreglado |
| Importar clientes | `importadorVistaPrevia.js` | S2 | el mismo código; no medido en navegador | arreglado |
| Editar y crear albarán | `jobDetailView.js` | S2 | dentro, fuera de la vista (419 px por encima a 390) | arreglado |
| Agendar, Técnicos, Pasar trabajo | `jobAgendar.js`, `jobsView.js`, `pasarTrabajo.js` | S2 | aviso flotante, tapado | sin tocar: sigue tapado |
| Micro en «Sugerir líneas con IA» | `voiceInput.js` | S2 | aviso flotante, tapado | sin tocar: sigue tapado |
| Editar producto | `productsView.js` | S2 | en la página, tapado | sin tocar: lo impide una prueba de SCRUM-1762x |
| Nuevo cliente, desde Clientes | `customersView.js` | J2 | en la página, tapado | sin tocar |
| Editar miembro | `teamView.js` | J3 | en la página, tapado | sin tocar |
| Alcance de la oferta Founding | `plansView.js` | J3 | aviso flotante, tapado | sin tocar |
| Consolidar en factura | `jobDetailView.js` | facturación | en la página; leído en el código, no medido | sin tocar |

Se ven bien: gasto, gasto corto, presupuesto rápido, sugerir con IA, trabajo nuevo, dictar el parte, apuntar en espera, poner fecha, guardar
plantilla con opciones, personalizar Inicio, alta de cliente desde un documento, editar cliente en su ficha, invitar miembro y facturar parcial.

**Los avisos flotantes** (`showToast`) van en la capa 400 y las ventanas en la 500: con una ventana abierta, ninguno se ve. Subirlos a la 510
sin más NO sirve, y no se ha hecho: a 390 px el aviso queda encima de «Enviar por WhatsApp» (presupuesto rápido) y de la fecha de «Agendar», y
se come el clic (medido en 22 ventanas).

**Quedan sin tocar en otros carriles:** Nuevo cliente desde Clientes (J2), Editar miembro (J3), Alcance de la oferta Founding (J3) y Consolidar
en factura (facturación). En las de J1 (cobro y anular) el error ya sale dentro, junto al botón: leído en el código, no medido.

Mutaciones: catálogo → tests/scrum1762z-avisos-tras-la-ventana.test.mjs

## 24-dic-2026 · SCRUM-1762z · Dos arreglos de SCRUM-1762w: la etiqueta de Albaranes y el proveedor de Productos

**Medido contra:** `origin/main` = `e52a1b46c8bd705df82a79c6b5e9c3418dd0282b` · 2026-12-24T22:04:19Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762z-etiqueta-y-proveedor.test.mjs`

Medido en navegador a 320, 360, 390, 768 y 1280, con datos simulados y tres largos de número (AB260015, ALB-2026-001 y uno de 19 caracteres).

- **Albaranes.** «Facturado en parte» pisaba la fecha: a 320 px, entre 5 y 32 px; con el número de 19, 32 px a 360 y 19 px a 390. Ahora no se
  pisa nada a ningún ancho: el estado reserva su ancho y, si no cabe todo, se parte el número. A 340 px o menos las dos etiquetas van en su
  renglón, y esas tarjetas miden unos 20 px más; donde se parte un número largo, hasta 33. A partir de 360 px los altos no cambian.
- **Productos.** Corrige lo que dice arriba SCRUM-1762w («Nombre, descripción y proveedor se cortan a dos renglones»): el proveedor solo se
  cortaba en tarjeta. Ahora también en columnas: a 1280, con 115 letras, la fila pasa de 184 a 61 px. En tarjeta todo mide lo mismo.

Mutaciones: catálogo → tests/scrum1762z-etiqueta-y-proveedor.test.mjs

## 25-dic-2026 · SCRUM-1762aa · Con una ventana abierta, los avisos flotantes van arriba y por delante

**Medido contra:** `origin/main` = `1b7eb469f982bde8de5e356a00b1730732d8db87` · 2026-12-24T23:13:19Z, encima de SCRUM-1762z (`853fffdeb`)
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762aa-avisos-arriba-con-ventana.test.mjs`

Cierra los que el censo de SCRUM-1762z dejaba tapados por ser avisos flotantes: Agendar, Técnicos, Pasar trabajo, el micro de «Sugerir
líneas con IA» y Alcance de la oferta Founding. Es una pieza de `showToast` (`api.js`); sin ventana abierta todo sigue igual.

- Medido en navegador a 390 (844 y 667 de alto), 768 y 1280, en 22 ventanas: un aviso normal no tapa ningún control. Uno muy largo, o cuatro a la
  vez, tapan algún campo de arriba, la «✕», el «?» o los botones de la foto en Gasto; nunca «Guardar», «Cancelar» ni «Enviar por WhatsApp».
- El aviso que ya estaba sube al abrirse la ventana, y el que sigue al cerrarla vuelve abajo: no se queda sobre la cabecera. Avisar y cerrar en el
  mismo paso no da un salto (medido fotograma a fotograma).
- «Personalizar Inicio» entra también: a 390 × 667 el aviso tapaba su «Guardar» desde antes. Con el visor de fotos se ve y no tapa sus botones.
- La firma (capa 1200) y Consolidar en factura (1000) siguen por delante. Leído en el código: ninguno de los dos lanza avisos flotantes abiertos.

Mutaciones: catálogo → tests/scrum1762aa-avisos-arriba-con-ventana.test.mjs

## 25-dic-2026 · SCRUM-1762y3 · Con teclado, otro control no espera; y el foco no se va a otro producto

**Medido contra:** `origin/main` = `1b7eb469f982bde8de5e356a00b1730732d8db87` · 2026-12-24T23:13:19Z, encima de SCRUM-1762aa
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762y3-teclado-y-foco.test.mjs`

Corrige SCRUM-1762y2. Lo cazó la QA en yaqu.app con teclado.

- **Teclado:** todos los clics de Enter y Espacio llegan con sitio (0, 0), así que tras «Desactivar» se tragaba el Enter en otro producto, el
  Espacio en «Solo activos» y el Enter en «Cancelar». Ahora, sin sitio, se compara el botón: solo se traga el del mismo, o el repintado del
  mismo producto. Enter dos veces o mantenido sigue siendo un envío.
- **Foco con «Solo activos»:** la fila se iba y el segundo clic daba el foco al botón del producto siguiente. Ya no va a ninguno.
- **«Producto actualizado.»** usa el mismo aviso fijo que Activar/Desactivar: se ve con la página bajada. El de fallo al guardar no cambia.

Mutaciones: catálogo → tests/scrum1762y3-teclado-y-foco.test.mjs

## 25-dic-2026 · SCRUM-1762ab · Sin red, en español; y los avisos de Proveedores, donde se ven

**Medido contra:** `origin/main` = `a85c2cbc33fd5a39f7f48ed013adf463395f2bf3` · 2026-12-25T00:53:38Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762ab-sin-red-en-espanol.test.mjs`

**Censo:** los 505 sitios del panel que recogen un error (`public/dashboard/js`), mirando cuáles llevan su `message` a la pantalla.

| Pantalla | Fichero | Carril | Sin red enseñaba | Ahora |
|---|---|---|---|---|
| Proveedores (cargar, recargar, crear, editar, activar, borrar) | `providersView.js` | S2 | «Failed to fetch» | arreglado |
| Personalizar Inicio | `homeView.js` | S2 | «No se pudo guardar: Failed to fetch» | arreglado |
| Borrar un gasto | `expensesView.js` | S2 | «No se pudo eliminar: Failed to fetch» | arreglado |
| Descargar los datos | `exportView.js` | S2 | «No se pudo preparar el archivo: Failed to fetch» | arreglado |
| Exportar productos | `productsView.js` | S2 | «Failed to fetch» | arreglado |
| Lista de clientes, y copiar el portal | `customersView.js` | J2 | rótulo + inglés; leído en el código | sin tocar |
| Editar cliente en su ficha | `customerDetailView.js` | J2 | rótulo + inglés; leído en el código | sin tocar |
| Planes: cargar, pagar, aceptar el alcance, portal | `plansView.js` | J3 | rótulo + inglés; leído en el código | sin tocar |
| Libro de registro, letra pequeña del error | `libroRegistroView.js` | J1 | inglés; leído en el código | sin tocar |

La firma (`signaturePad.js`) pinta el `message`, pero quien la llama ya lo trae en español. Ningún texto es nuevo: son los de cada pantalla.
Crear un proveedor sin nombre decía `name_required`: ahora «El nombre es obligatorio.», como al editarlo.

- **Proveedores, avisos:** guardar, activar, desactivar y borrar se dicen en el aviso fijo de Productos, ahora compartido (`avisoSinMover`).
- **Doble clic:** a 390 y 1280, «Desactivar» dos veces desactivaba y volvía a activar; a 768 la página encogía 954 px. Ahora, un cambio y la
  fila en su sitio. También en Editar, Guardar y Crear, con `tragarClicRepetido`.
- **Hecho, y la lista no vuelve:** decía que había fallado lo que sí se hizo. Ahora, las dos cosas, como en Productos.
- **Avisos flotantes largos:** la pila iba en `left:50%` y el navegador solo les daba media pantalla. Ahora va de lado a lado, con 16 px, y el
  aviso no pasa de 480. Con 106 letras: a 390, de 195 × 237 a 358 × 107 px; a 768, de 384 × 85 a 480 × 63; a 1280, igual. Los cortos no se
  mueven. En 7 ventanas y 4 tamaños nunca tapa «Guardar», «Cancelar» ni «Enviar por WhatsApp». A 390 × 667 uno de 4 renglones sí tapa la «✕»
  de Presupuesto rápido y del visor de fotos, como ya pasaba a 1280 en el primero; el aviso tiene su propia «✕».
- **Albarán:** al volver a pulsar «Guardar» o «Entregar y enviar a firmar», el fallo de antes se quita.

Medido en navegador a 390, 768 y 1280, antes y ahora, con respuestas simuladas. «Entregar y enviar a firmar», solo con su prueba.

Mutaciones: catálogo → tests/scrum1762ab-sin-red-en-espanol.test.mjs y tests/scrum1762ab-avisos-de-proveedores.test.mjs
Mutaciones: catálogo → tests/scrum1762ab-reintentar-el-albaran.test.mjs y tests/scrum1762ab-avisos-largos-a-lo-ancho.test.mjs

## 26-dic-2026 · SCRUM-1762ac · Informes, la foto elegida y el buscador de Productos

**Medido contra:** `origin/main` = `75c7fb35c26326e65d0f9e2bba8e5bfcf667988c` · 2026-12-26T18:36:01Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762ac-foto-elegida.test.mjs`

Luis, el 2026-12-26 a las 18:00:27Z: «sí, haz los cuatro retoques pequeños y cambia esas pruebas» (comentarios 25002 y 25003). Aquí, tres.
Los dos textos, en `docs/microcopy/2026-12-26-SCRUM-1762-foto-elegida-y-error-de-informes.md`.

- **Informes:** si falla el embudo, «Error al cargar analytics.» → «Error al cargar los datos.», como la gráfica de la misma pantalla.
- **Gasto, foto recién elegida:** «Foto guardada» → «Foto elegida». La que ya está en el gasto sigue diciendo «Foto guardada»; al elegir
  otra en su lugar, «Foto elegida».
- **Buscador de Productos:** espera 300 ms. Escribir 8 letras seguidas pedía la lista 8 veces; ahora, una. «Solo activos» no espera.

Medido en navegador a 390, 768 y 1280, antes y ahora, con respuestas simuladas. Pruebas de `main` cambiadas, las nombradas en el permiso:
`scrum1762s` ⑤, `scrum1762u` ③, `scrum1155-alta-rediseno`, `scrum2184-lista-por-codigo` y `scrum1762x-busqueda-de-productos`.

Mutaciones: catálogo → tests/scrum1762ac-foto-elegida.test.mjs y tests/scrum1762s-informes-del-anio-elegido.test.mjs
Mutaciones: catálogo → tests/scrum1762x-busqueda-de-productos.test.mjs
## 26-dic-2026 · SCRUM-1762ad · Dos fallos al editar: la foto descartada de un gasto y la ventana del segundo producto

**Medido contra:** `origin/main` = `a53ee69ce7912ca0e6b01d53a3b4bb472e81bfb5` · 2026-12-26T22:05:22Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762ad-dos-fallos-al-editar.test.mjs`

- **Gasto con foto:** al elegir otra y cancelar después el selector, se quedaba a la vista la descartada, y se guardaba la de antes. Ahora
  vuelve la que ya tenía, con su «Verla» y sin el botón de leer el ticket.
- **Productos:** si se cerraba «Editar» mientras guardaba y se abría otro producto, al acabar el primero se cerraba la ventana del segundo,
  con lo escrito. Ahora se queda abierta, y se puede guardar.

Medido en navegador a 390, 768 y 1280, antes y ahora, con respuestas simuladas. Ningún texto ni prueba de `main` cambia.

Mutaciones: catálogo → tests/scrum1762ad-dos-fallos-al-editar.test.mjs

## 26-dic-2026 · SCRUM-1762ae · «Quitarla» quita la foto que se ve, y la ventana del segundo proveedor

**Medido contra:** `origin/main` = `4f0d375ee30c52c20ce2b961b2be753292c75a9c` · 2026-12-26T22:24:14Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762ae-quitar-foto-y-proveedores.test.mjs`

- **Gasto con foto:** al elegir otra y pulsar «Quitarla» la pantalla se quedaba sin foto, pero al guardar seguía la de antes, y pulsándola
  no había forma de quitarla. Ahora se descarta la nueva y vuelve la guardada; pulsada otra vez, se quita y se borra al guardar.
- **Proveedores:** guardar uno ya no cierra la ventana de otro abierto mientras tanto, como en Productos (SCRUM-1762ad).

Medido en navegador a 390 y 1280, antes y ahora, con respuestas simuladas. Ningún texto ni prueba de `main` cambia.

Mutaciones: catálogo → tests/scrum1762ae-quitar-foto-y-proveedores.test.mjs

## 26-dic-2026 · SCRUM-1762ac · El cuarto retoque: lo que falla en «Editar» se dice dentro de la ventana

**Medido contra:** `origin/main` = `3dcb7857586023063eeecde196ed6170b6973eb6` · 2026-12-26T22:52:03Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762ac-aviso-dentro-de-editar.test.mjs`

Lo que falla al editar un producto (sin nombre, precio a 0, guardado rechazado, sin red) salía en la página, detrás de la ventana: a 390,
768 y 1280 no se veía. Ahora se dice dentro, con el mismo texto. Si la cierran mientras guarda, o abren otro producto, va en la página.

Pruebas de `main` cambiadas: `scrum1762x-accion-hecha-lista-caida` ⑧ (Luis, 2026-12-26 a las 18:00:27Z: «sí, haz los cuatro retoques
pequeños y cambia esas pruebas») y `scrum1762y2` ⑥ (Luis, 2026-12-26 a las 22:44:13Z, 2b742986-cfb3-46aa-b049-2c265bae1b3f: «sí, cambia
la prueba del aviso de editar y apunta en la lista la prueba nueva de las llaves de acceso, y sube las dos cosas»).

Mutaciones: catálogo → tests/scrum1762ac-aviso-dentro-de-editar.test.mjs

## 27-dic-2026 · SCRUM-1762ag · El título de un apartado, sin «0%» en el PDF; y el fallo de un proveedor, fuera de la ventana de otro

**Medido contra:** `origin/main` = `55bdae3546dfe4cf8ed491d3a8eaa9a01498c8c3` · 2026-12-26T23:08:38Z, encima de SCRUM-1762ae
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762ag-titulo-sin-iva-y-aviso-de-otro.test.mjs`

- **PDF del presupuesto:** el título de un apartado enseñaba «0%» en la columna del IVA y las demás celdas vacías, porque el esquema guarda
  `tax: 0` en toda línea que no lo trae. Ahora esa celda también va vacía. Una línea al 0 %, aunque su precio sea 0, sigue diciendo «0%».
  La fila la pinta `pintarFila`, que vive dentro de `generateQuotePdf`: la factura tiene la suya y no se toca.
- **Proveedores:** si fallaba el guardado de uno con la ventana de otro ya abierta, el error salía en la del otro. Ahora va en la página, en
  el aviso fijo, como en Productos (SCRUM-1762ac). Si la cerraron y no hay otra, también: antes, con la página bajada, no se veía. Con la
  ventana de otro abierta, el aviso de la página queda detrás, difuminado, hasta que se cierra; en Productos pasa lo mismo.
- **`docs/master/SCRUM-1978.md`:** el «servidor Debian de Javier» no existe. Corregido debajo de la frase, con fecha y fuente.

El PDF, mirado como imagen antes y ahora. Proveedores, en navegador a 390 y 1280, antes y ahora, con respuestas simuladas. Ningún texto
cambia. De las pruebas de `main` solo se reancla una mutación de `scrum1762z`, que sigue exigiendo lo mismo.

Mutaciones: catálogo → tests/scrum1762ag-titulo-sin-iva-y-aviso-de-otro.test.mjs

## 27-dic-2026 · SCRUM-1762af · Dos pruebas que fallaban a ratos: miraban antes de que llegara la respuesta

**Medido contra:** `origin/main` = `6d091ce5d5f0eff1a56361943dba646424aa2a9f` · 2026-12-26T23:05:50Z
A9: comprobación → `tests/scrum1762y2-doble-clic-rapido.test.mjs`

- **Qué pasaba:** `scrum1762y2` ④ ⑤ caía 12 de 15 en `main`, y `scrum1762ab-avisos-de-proveedores` ⑨ ⑪ a ratos. Guardar y releer son dos
  respuestas seguidas del servidor de mentira y se comparaban con una sola espera fija. Aquí `setTimeout(5)` tarda 32 ms de mediana y
  hasta 65, así que la prueba miraba antes de tiempo.
- **La pantalla aguanta:** en Chrome a 390 px, con clics reales, respuestas de 60 ms, de 50 a 1500 productos y el procesador hasta 20
  veces más lento, el segundo clic nunca hizo un segundo cambio. Control: con `PV_REPETIDO_MS = 0` sí salen dos. No se toca el producto.
- **Qué cambia:** las dos pruebas esperan a que no quede respuesta por llegar (`tests/_esperar-respuestas.mjs`). Lo que afirman, sus
  cifras y sus mutaciones, igual. `scrum1762y2` ⑥ no se toca.
- **Después:** 0 caídas de 15 a solas y 0 de 6 con ocho procesos a tope. Las 33 mutaciones de los dos catálogos siguen cayendo.

Mutaciones: catálogo → tests/scrum1762y2-doble-clic-rapido.test.mjs y tests/scrum1762ab-avisos-de-proveedores.test.mjs

## 27-dic-2026 · SCRUM-1762ah · El operario ve el importe del presupuesto, no su estado de cobro

**Medido contra:** `origin/main` = `1556d647f500be27b95d90bfee05cecf8df869f2` · 2026-12-27T08:48:10Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762ah-presupuesto-sin-estado-de-cobro.test.mjs`

Decisión de producto del orquestador, por la delegación de firma y en línea con SCRUM-1707 (c.21547 y c.21556). En la ficha del
presupuesto, el operario leía «Te falta por cobrar» o «Cobrado», «Cobrado X de Y», el paso «Cobrada» con su fecha y «Ver cobro pendiente».
Ahora lee «Total» y su importe, cuatro pasos y «Ver factura» («Ver justificante» en un J- antiguo). La pregunta es la de la ficha del
trabajo, `veEstadoDeCobro`: un rol que no se conoce tampoco lo ve. El administrador, igual que en `main`. Ningún texto nuevo.

- **El dato sigue viajando:** el servidor manda al operario el estado y la fecha de cobro de cada factura. Aquí solo no se pintan.
- **Queda a la vista, y no es de este tramo:** «Marcar como pagada», con su fecha, sale solo en las facturas sin cobrar; y «Generar 2ª
  factura» como siguiente paso sale solo si la primera está cobrada. Los dos dicen por descarte si se ha cobrado.

Mirado en navegador con respuestas simuladas, a 390 y 1280, con los dos roles, antes y ahora, en cinco situaciones de cobro.

Mutaciones: catálogo → tests/scrum1762ah-presupuesto-sin-estado-de-cobro.test.mjs

## 27-dic-2026 · SCRUM-1762ai · Al enviar un presupuesto desde su ficha, el aviso se ve

**Medido contra:** `origin/main` = `b0c6ce590535e0d46029a2bbb2491ac7fe2e3f6f` · 2026-12-27T12:34:50Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762ai-aviso-de-envio-a-la-vista.test.mjs`

Medido en Chromium a 390 y 1280, con la red simulada y la ficha bajada. «Se ve» es dentro de la ventana y sin nada encima.

| Al enviar o reenviar | Antes | Ahora |
|---|---|---|
| Sale bien, por WhatsApp o por correo | no llegaba a verse: 0 s | aviso flotante de la casa, 3 s, con la ficha ya repintada |
| Falla (rechazo, error del servidor o sin red) | el aviso salía arriba, fuera de la vista | se trae a la vista, y con él sus opciones |
| Falla y ya se veía | se veía | igual, sin mover la página |
| Falla WhatsApp y el correo de esas opciones contesta que hay versión nueva | seguía «Copiar enlace» de la vieja | se van las opciones y queda el motivo |

El acierto usa `showToast`, como los envíos de la ficha del trabajo. El fallo usa `irAlAviso`, que ya estaba en esta ficha. La caja
de avisos pasa a anunciarse al lector de pantalla: `alert` si es un fallo, `status` si no. Mismos textos y las mismas peticiones.

**No hecho:** al reenviar con la ficha bajada, el repintado sigue dejando la página arriba, como en `main`. Los avisos de «Marcar como
pagada» y de aprobar usan todavía la caja sin traerla a la vista. No probado con un lector de pantalla real.

Mutaciones: catálogo → tests/scrum1762ai-aviso-de-envio-a-la-vista.test.mjs

## 27-dic-2026 · SCRUM-1762aj · En la ficha del presupuesto, el aviso se trae a la vista

**Medido contra:** `origin/main` = `b0c6ce590535e0d46029a2bbb2491ac7fe2e3f6f` · 2026-12-27T12:34:50Z, más SCRUM-1762ai (`59371fc8f`)
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762aj-avisos-de-la-ficha-a-la-vista.test.mjs`

Lo que quedaba tras SCRUM-1762ai. Medido en Chromium a 390 y 1280, con la red simulada y la ficha bajada hasta lo que se pulsa.

| Fallo | Antes | Ahora |
|---|---|---|
| Desarchivar · aprobar · guardar el responsable · marcar como pagada (rechazo y sin red) | no se ve | se ve |
| Archivar · eliminar (rechazo con motivo y error) | se veía | se ve; pasan por el mismo camino |
| Aceptar o rechazar · generar factura | ya se veía | sin tocar |

| Acierto | Antes | Ahora |
|---|---|---|
| «Plantilla … guardada» | no se ve | se ve |
| «Presupuesto desarchivado.», con el botón pegado a la cabecera | no se ve | se ve |
| «Presupuesto desarchivado.», con el botón 28 px más abajo · «Presupuesto archivado.» | se veía | se ve |

Los nueve sitios llaman a `avisarALaVista`, que ya existía. Mismos textos, condiciones y peticiones.

**No hecho:** aprobar, marcar como pagada y aceptar o rechazar repintan la ficha sin decir nada al salir bien: no tienen texto. No visto
en yaqu.app.

Mutaciones: catálogo → tests/scrum1762aj-avisos-de-la-ficha-a-la-vista.test.mjs

## 27-dic-2026 · SCRUM-1762al · La ficha del presupuesto no ofrece al operario lo que el servidor le rechaza

**Medido contra:** `origin/main` = `a9ecbed9e2680f3e808b70d94ca2199806b0596b` · 2026-12-27T14:42:48Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762al-presupuesto-del-operario.test.mjs`

**Permiso de Luis**, en la ventana del coordinador: «sí, quita a los operarios los botones de facturar y de marcar como pagada, cambia esa
prueba y súbelo» (27-dic-2026 15:04:26Z, 9cd0a39a-09bf-4c08-819f-a152b088c070; SCRUM-1656).

- **Facturar** (los dos botones y su nota), **«Marcar como pagada»** con su «¿Cómo lo has cobrado?», **crear o cancelar el recordatorio de
  mantenimiento**, **escribir etiquetas** y **los gastos y el margen** son solo de administrador en el servidor: el operario ya no los ve.
  Las etiquetas puestas y el mantenimiento programado los sigue leyendo. Los gastos ni se piden: contestaban 403 y la ficha decía «No hay
  datos de gastos.».
- **Con una de dos facturas cobrada**, donde al jefe se le ofrece la que falta, el operario ve «Ver factura».
- **«Responsable» con nadie asignado:** la pieza tomaba la lista vacía por un fallo, avisaba en la consola y quitaba el bloque. Ahora dice
  «Sin asignar», que ya existía. Si la lista no llega, avisa y no pinta el bloque, como antes. La ficha de la factura usa la misma pieza.
- **La prueba cambiada:** `scrum2195f-presupuesto-factura-sin-efecto` exigía que el operario viera «Marcar como pagada» en una factura viva.
  Ahora exige que no la vea en ninguna. Es la única comprobación tocada.

El administrador ve la misma ficha que en `main`: comparada en navegador, a 390 y 1280, con respuestas simuladas. Ningún texto nuevo ni
permiso cambiado. **No hecho:** prueba en yaqu.app.

Mutaciones: catálogo → tests/scrum1762al-presupuesto-del-operario.test.mjs

## 27-dic-2026 · SCRUM-1762ak · En la ficha del albarán, un envío cada vez y el aviso a la vista

**Medido contra:** `origin/main` = `50e08b097df64123dedbee45b1cc694beb959ee3` · 2026-12-27T14:26:37Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762ak-ficha-del-albaran-un-envio-cada-vez.test.mjs`

Medido en Chromium a 390 y 1280, con la red simulada y la ficha bajada hasta el botón que se pulsa.

| Qué | Antes | Ahora |
|---|---|---|
| Doble clic en «Enviar» (por WhatsApp), a 1280 | el segundo podía caer en otro botón de la barra | un WhatsApp y nada más |
| Doble clic en «Emitir» o «Enviar para firmar» | se abría la firma encima de la pregunta | sale la pregunta |
| Repetir la acción con la primera en marcha: emitir, los dos WhatsApp, foto, duplicar | dos peticiones | una; el botón está bloqueado hasta que contesta |
| Fallo de emitir, los dos WhatsApp, foto, duplicar o firmar sin líneas | no se ve | se ve, y se anuncia como alerta |
| Foto y duplicar, mientras tanto | nada en pantalla | «Procesando…» |
| Irse a la lista antes de que conteste | el albarán se pintaba encima | se queda la lista |
| Foco al terminar | en ninguna parte | en el mismo botón; si ya no está, en el «⋯» o el primero de la barra |
| WhatsApp enviado o foto añadida | no se decía | «Albarán enviado por WhatsApp.» · «Foto añadida.», tras refrescar |
| Alto de «Enviar por WhatsApp», «Copiar enlace» y «Reintentar WhatsApp» | 30 px | 44 px |

Con las piezas que ya estaban en Productos (`ocuparBoton`, `tragarClicRepetido`, SCRUM-1762y) y la clase `job-toolbar-btn-44`. Mismas
peticiones. Los dos textos nuevos, aprobados por delegación: `docs/microcopy/2026-12-27-SCRUM-1762-albaran-enviado-y-foto.md`. No salen si
el servidor no confirma el envío ni si esa foto ya estaba.

**El botón que factura no se toca.** Comparte con los demás la caja de avisos y el refresco, así que su fallo también se ve y tampoco se
pinta encima de otra pantalla. Lo demás de ese botón se consulta aparte, porque es camino de emisión.

**No hecho:** reenviar «para firmar» no dice nada nuevo al salir bien. Si la foto falla hay que volver a elegirla. Al
duplicar y marcharse, la copia se abre igual. No probado con un lector de pantalla real ni visto en yaqu.app.

Mutaciones: catálogo → tests/scrum1762ak-ficha-del-albaran-un-envio-cada-vez.test.mjs

## 27-dic-2026 · SCRUM-1762ap · El PDF de un albarán sin firmar, siempre al día

**Medido contra:** `origin/main` = `bb76ee73b9570a23f08637ac92c41d05702bf63c` · 2026-12-27T19:12:16Z
A9: comprobación → `tests/scrum1762ap-pdf-del-albaran-al-dia.test.mjs`

Con las rutas y el servicio de `dist/`, la base doblada y el texto del PDF que llega por HTTP.

| Qué | Antes | Ahora |
|---|---|---|
| Sin firmar: bajar, cambiar una línea (o la dirección o el logo de la empresa) y volver a bajar | el papel de antes | el de ahora |
| Pedir un PDF mientras otra petición lo está escribiendo | podía llegar a medias | llega entero |
| Al firmar falla el PDF y ya se había bajado el de sin firmar | por WhatsApp salía el de sin firmar como firmado | se rehace con la firma |
| El sin firmar y el del operario, tras servirse | se quedaban en el disco | se borran |
| El firmado | se guarda y se reutiliza | igual, con el mismo nombre |

Sin firmar se hace en cada petición, en un fichero propio. El firmado se escribe aparte y se renombra al acabar. Hacer uno, en este PC: 32 ms
con una línea, 62 con sesenta y 114 con sesenta y un logo de 1,7 MB. Las fotos no cuentan: este papel no las lleva.

**Quién usa el fichero.** La descarga del panel y el WhatsApp del albarán firmado. Ni «enviar para firmar» (manda un enlace), ni la página del
cliente (pinta los datos de hoy), ni el paquete de evidencias, ni `datos.zip`.

**El firmado que se pierde, medido y sin cambiar.** `storage/albaranes` no está en el volumen, así que cada despliegue lo borra y se rehace al
pedirlo. Sin cambios en la empresa ni en el cliente, el texto sale igual. Con cambios sale con lo de hoy:

| Sello | Lo que pasa a decir lo de hoy |
|---|---|
| v:3 | logo, dirección, WhatsApp y zona horaria de la empresa (con ella, el día que imprime y el rótulo de la hora) · NIF del cliente |
| v:1 y v:2 (sale de v:1; v:2 usa las mismas fuentes salvo la obra) | lo anterior y además nombre y NIF de la empresa, nombre del cliente, obra y referencia |

**No hecho:** prueba en yaqu.app. Si el PDF falla a medio escribir, su resto se queda en el disco hasta el siguiente despliegue.

Mutaciones: catálogo → tests/scrum1762ap-pdf-del-albaran-al-dia.test.mjs

## 27-dic-2026 · SCRUM-1762am · El operario ve sus facturas sin precio y sin PDF

**Medido contra:** `origin/main` = `a86fe1b20a41c92a700facfdd3ff2a7d789ea5bb` · 2026-12-27T19:26:52Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762am-facturas-sin-precio.test.mjs`

Decisión del fundador (27-dic-2026, SCRUM-1656; propuesta en SCRUM-1762 c.25191). La lista de lo que sale es cerrada
(`facturaParaElRol.ts`): una columna nueva de la factura nace tapada, y un rol que no se conoce recibe lo mismo que el operario.

| Dónde | Al operario le llegaba | Le llega ahora |
|---|---|---|
| Lista de facturas | la fila entera, con importe y estado | número, fecha, cliente, qué documento es y si está anulada |
| Ficha | todo, con el QR, el enlace de cobro y el presupuesto | eso, los conceptos con su cantidad y quién la lleva |
| Ficha del cliente y buscador | importe, estado y PDF | número, fecha, qué documento es y si está anulada |
| PDF | se bajaba | 403 |

**Rectificativas, justificantes y anuladas.** Llegaban con los conceptos de la original y «Emitida»: parecían otro trabajo. El servidor manda
`documento` (rectificativa, justificante o factura) y `anulada`, sí o no; nunca `status`, que diría también si está cobrada. En
pantalla, los rótulos de siempre: «RECTIFICATIVA», «JUSTIFICANTE» y «ANULADA». No se dice de qué factura es la rectificativa. Al
administrador no le llega ninguna de las dos claves.
A9: comprobación → `tests/scrum1762am-rectificativas-y-anuladas.test.mjs`

Las líneas con las que YaQu resta dinero («Descuento global», «Menos anticipo facturado F-1 (2026-12-01)») no salen. Se reconocen por el
texto y por el signo, que en una rectificativa va al revés: la misma frase escrita a mano sumando, o un «Menos anticipo facturado» sin
número y fecha, se ve. **Límite:** un «Descuento global» escrito a mano y restando es idéntico al de YaQu y no sale; distinguirlo pediría
marcar la línea al emitir. Tampoco sale «Rectificación de la factura X», la única línea de la rectificativa de una factura sin líneas.

En pantalla desaparecen las columnas, los botones y las casillas que ya no puede usar; no queda ningún «0,00 €».

Abre también las facturas de los presupuestos que tiene asignados y de sus revisiones, por la misma puerta que ya le abría el
presupuesto. Eso no le da el enlace del portal de ningún cliente más: el portal enseña los importes.

El administrador recibe lo mismo: 52 respuestas comparadas byte a byte con las de `main` sobre la misma base (de los ocho PDF, solo
que salen), y 16 pantallas (ocho, a 390 y 1280) con el mismo HTML.

Cambian `scrum1397` (su factura ya no suma y su PDF contesta 403) y `scrum1403` (sus sumas pasan de 100 a 0).

**No hecho, a la espera de decisión:** la factura dentro de la ficha del presupuesto sigue llevando importe y estado; `?status=` sigue
filtrando por estado de cobro; el globo del menú dice cuántas están pendientes; el historial del cliente dice «Pago recibido»; la lista
de presupuestos trae cómo se cobró; el portal de un cliente cuyas facturas ya eran suyas se le sigue dando. Un importe escrito a mano en
un concepto se lee.

**Facturas › Pendientes.** El operario veía la pestaña con su cifra y, al abrirla, «No se han podido cargar los pendientes de facturar»
(pasaba en `main`: le falta el importe). Ahí solo se factura, y él no puede: se quedan fuera la pestaña, su cifra y la petición. La
pestaña no tiene dirección propia, así que `#invoices` guardada abre la lista. El servidor no cambia.
A9: comprobación → `tests/scrum1762am-facturas-pendientes.test.mjs`

Mutaciones: catálogo → tests/scrum1762am-facturas-sin-precio.test.mjs y tests/scrum1762am-facturas-pendientes.test.mjs y tests/scrum1762am-rectificativas-y-anuladas.test.mjs
## 27-dic-2026 · SCRUM-1762an · Los envíos, una vez y con el aviso a la vista

**Medido contra:** `origin/main` = `f4e2a9e366ccd0db3e73fd40709bf6e040d42a79` · 2026-12-27T18:30:17Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762an-envios-sin-doble-clic.test.mjs`

Medido en Chromium a 390 y 1280, con la red simulada, antes y después: con ratón; a 390, también con toque; a 1280, con Enter repetido.

| Qué | Antes | Ahora |
|---|---|---|
| Doble clic o doble toque en «Enviar por correo» (ficha de la factura a 390; ventana del presupuesto recién creado, a 390 y 1280) | el correo salía sin leer a quién iba | se abre la pregunta y espera |
| Doble clic al abrir o al contestar la pregunta de un envío: factura, presupuesto, trabajo y parte | el segundo podía pulsar el botón que quedaba debajo, o abrir otra pregunta | no hace nada |
| Trabajo: repetir «Recordar pago» o «Marcar como PAGADA» con la primera en marcha | dos peticiones | una; el botón está bloqueado hasta que contesta, y se suelta si falla |
| Fallo en la ficha del trabajo, bajada, a 390 | no se ve | se ve y se anuncia como alerta |
| Fallo de «Consolidar» | sale detrás de la ventana | se lee dentro de la ventana |
| Fallo de la factura suelta, a 390 | no se ve | se ve |

Con las piezas de Productos (`tragarClicRepetido`, `ocuparBoton`), sin copiarlas. Ninguna petición, texto ni aviso del navegador cambia. Con
Enter repetido, y en el foco, que va a «Cancelar», nada cambia. Escape no cerraba la pregunta y sigue sin cerrarla. «Marcar como PAGADA» no
emite ningún documento: leído en el servidor.

**Un efecto a propósito:** quien pulse «Enviar» en el mismo sitio antes de 0,6 segundos de abrirse la pregunta tiene que volver a pulsar.

**No tocado:** las preguntas que hacen algo más que enviar, y los botones de facturar, emitir y cobrar. Medidos: hacen lo mismo que antes.

**No hecho:** la ficha y la lista de facturas, que son de otro puesto. No probado en un móvil ni con un lector de pantalla reales, ni visto
en yaqu.app.

Mutaciones: catálogo → tests/scrum1762an-envios-sin-doble-clic.test.mjs

## 27-dic-2026 · SCRUM-1762as · El operario tampoco ve el cobro por otros sitios

**Medido contra:** `origin/main` = `f7b4ede15964701fad2d5f61ee5ae775b054aeaf` · 2026-12-27T21:08:28Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762as-operario-sin-cobro.test.mjs`

Decisión del fundador: «sí, quita a los operarios esos cuatro sitios donde aún se ve el precio o el cobro, cambia las pruebas que lo
exigen, y súbelo» (2026-12-27T20:50:53.918Z, uuid b60c5955-c707-46a2-8058-1b04dba8cc46; tarjeta `operario-otras-vias-precio-27dic`).
Son los que SCRUM-1762am dejó a la espera, arriba.

| Dónde | Al operario le llegaba | Ahora |
|---|---|---|
| Menú Facturas | cuántas tiene sin cobrar | sin número |
| `GET /admin/invoices?status=` | solo las pagadas, o solo las que se deben | todas las suyas, pida lo que pida |
| Enlace del portal | si todo lo del cliente era suyo | además, si el cliente no tiene ninguna factura |
| Historial del cliente | «Pago recibido», importe distinto, disputa, valoración tras el pago y recordatorio de cobro no entregado | nada de eso |
| Lista de presupuestos | cómo se cobró, y «Pagado» en un borrador con el cobro hecho | ni lo uno ni lo otro, y sin la columna «Método» |
| Ficha del presupuesto | el cobro, y el importe y el estado de cada factura | número, fecha, qué documento es, si está anulada y si sigue valiendo |

Sigue viendo el precio de sus presupuestos, con sus plazos. Del historial le quedan la factura y el presupuesto enviados, sin importe. El
siguiente paso de un presupuesto facturado es abrir la factura. Un rol que no se conoce recibe lo mismo que él.

El recordatorio de cobro se reconoce por su título: comparte tipo de evento con el del presupuesto, que sí le llega.

**Lo que sigue diciendo algo:** en la ficha del presupuesto viaja qué plazos están ya facturados, no si están cobrados. Un enlace del
portal que se dio antes sigue abriendo: es del cliente y no caduca. El botón «🔗 Portal» se queda en la ficha del cliente: si el servidor
se lo niega dice «Error al obtener el portal: », como ya hacía con los clientes de otros; ahora pasa en más.

El administrador recibe lo mismo: 58 respuestas comparadas byte a byte con las de `main` sobre la misma base (de los PDF, solo que
salen), y 22 pantallas (once, a 390 y 1280) con el mismo HTML.

Cambian, solo en lo que exigía lo contrario: `scrum1317`, `scrum1390e`, `scrum1403`, `scrum1762am`, `scrum2138`, `scrum2140`,
`scrum2150` y `scrum2195f`. Cada una comprueba también que el administrador lo recibe. El censo
`_censo-origen-factura` pierde la fila del recuento que ya no mira de quién es la factura.

Mutaciones: catálogo → tests/scrum1762as-operario-sin-cobro.test.mjs y tests/scrum1762as-factura-en-el-presupuesto.test.mjs
## 27-dic-2026 · SCRUM-1762at · El importe del botón de cobrar, entero en el móvil

**Medido contra:** `origin/main` = `f7b4ede15964701fad2d5f61ee5ae775b054aeaf` · 2026-12-27T21:30:38Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762at-importe-a-la-vista.test.mjs`

En la ficha del trabajo, «🪙 Cobrar siguiente tramo: … (importe)» iba en una sola línea y se salía por la derecha: lo que no se leía era el
importe. Medido en Chromium con las pantallas de yaqu.app, un trabajo simulado y la hoja de esta rama en lugar de la publicada:

| Botón, con 12.345,67 € | Ancho | Antes | Ahora |
|---|---|---|---|
| Ficha del trabajo, «Anticipo» (778,03 €) | 360 · 390 · 430 | de 12 a 457 px: cortado | entero, 2 líneas, 61 px de alto |
| Ficha del trabajo, rótulo de 52 letras | 360 · 390 · 430 | de 12 a 882 px: cortado | entero, 3 líneas, 83 px de alto |
| Ficha del trabajo, el mismo, móvil echado | 844 | cortado | entero, 2 líneas |
| Ficha del presupuesto, rótulo de 52 letras | 360 · 390 · 430 | entero | igual |
| Ficha del presupuesto, rótulo de 47 letras sin espacios | 360 · 390 · 430 | el texto se salía del botón | entero |

A 1280, once capturas de 2600 px de alto (las dos fichas y la lista) son idénticas byte a byte. La lista de Trabajos no lleva este rótulo: ahí dice siempre
«Cobrar el resto (importe)», y cabe. En Inicio no hay ningún botón de cobro.

**Un efecto:** entre 769 y 1000 px el botón de una línea pasa de 36 a 38 px de alto.

**No hecho:** a 1024 el rótulo de 52 letras se sigue cortando, y a 1280 se lee pero tapa el título del trabajo: ya pasaba, y el escritorio
se pidió idéntico. La pregunta que sale al pulsar no dice el importe: su texto necesita firma. No probado en un móvil real.

Mutaciones: catálogo → tests/scrum1762at-importe-a-la-vista.test.mjs

## 27-dic-2026 · SCRUM-1762au · El atajo «Pendientes de cobro» del Inicio, solo para el administrador

**Medido contra:** `origin/main` = `0e4e75a5a1183ab7d62099dee4a172a6b7003e87` · 2026-12-27T22:43:13Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762au-inicio-del-operario.test.mjs`

Al operario le abría Facturas, que desde SCRUM-1762as ya no le dice cuáles se deben. Se le quita. Ninguna prueba se lo exigía.

| Atajo del Inicio | A dónde lleva | Operario |
|---|---|---|
| Nuevo presupuesto | el presupuesto rápido | sí |
| Añadir cliente | Clientes | sí |
| Pendientes de cobro | Facturas | ya no |

A 1280 los dos que quedan ocupan la fila entera; a 390, uno debajo del otro, como antes. La hoja de estilos ya lo preveía (SCRUM-1701).
El Inicio del administrador da el mismo HTML que en `main`, a los dos anchos.

**Queda, sin tocar:** en «Te esperan en WhatsApp», que los dos ven, un cliente puede salir como «estaba mirando sus pagos pendientes».

Mutaciones: catálogo → tests/scrum1762au-inicio-del-operario.test.mjs
## 27-dic-2026 · SCRUM-1762ao · Facturar, emitir y cobrar, un envío cada vez

**Medido contra:** `origin/main` = `f7b4ede15964701fad2d5f61ee5ae775b054aeaf` · 2026-12-27T21:05:51Z
**Skill UI:** cargada
**Permiso de Luis**, en la ventana del coordinador: «sí, bloquea los botones de facturar, emitir y cobrar mientras se envían, que Bizum no se confirme con un doble clic, cambia esas dos pruebas y súbelo» (2026-12-27T20:48:35.075Z, uuid 3cd44e17-bc1b-458a-8ca5-f3983a63d939; contesta a la tarjeta `doble-clic-facturar-27dic`).
A9: comprobación → `tests/scrum1762ao-facturar-y-cobrar-una-vez.test.mjs`

Medido en Chromium a 390 y 1280, con la red simulada, antes y después: con ratón, con toque a 390 y con Enter.

| Qué | Antes | Ahora |
|---|---|---|
| Bizum, en el trabajo y en la factura | un doble clic podía contestar a «¿Has recibido…?» | la pregunta espera; se confirma con dos pulsaciones separadas |
| «Cobrar el resto», en la lista y en la ficha; emitir un albarán, en su ficha y en la del trabajo | si la pantalla se repintaba antes de la respuesta, el botón nacía encendido | un envío cada vez: nace bloqueado, también en la otra pantalla |
| «Facturar con el presupuesto» y «Facturar lo entregado», también mientras se guarda el NIF; «Consolidar»; la factura del presupuesto | el botón no estaba bloqueado todo el rato | un envío cada vez, de la primera pulsación a la respuesta |
| Todos ellos, si falla, si se cancela o si la ficha se recarga sola (SCRUM-1986m) | igual | el botón se suelta |
| Factura suelta | el botón ya se bloqueaba | además, el segundo clic no pulsa la pantalla que llega |

`ponerEnMarcha` y `seguirEnMarcha` (`confirmarEnvio.js`) recuerdan lo que está en marcha. Lo demás, con las piezas de Productos. Una
pulsación normal manda la misma petición, con el mismo cuerpo. Ni un texto nuevo, y nada del servidor.

**No ha hecho falta** cambiar `scrum1840` ni `scrum1233r`, aunque el permiso las cubría, ni ninguna otra prueba: el segundo clic lo para
quien pregunta desde «Cobrar el resto» o «Emitir», y `confirmarEnvio` se queda, por defecto, como estaba.

**Un efecto a propósito:** quien conteste en el mismo sitio antes de 0,6 segundos de abrirse la pregunta tiene que volver a pulsar.

**No hecho:** lo que se recuerda vive en la pestaña abierta. La factura del parte y la suelta se bloquean al pulsar, pero no si se sale de
la pantalla y se vuelve. No probado en un móvil real ni visto en yaqu.app.

Mutaciones: catálogo → tests/scrum1762ao-facturar-y-cobrar-una-vez.test.mjs

## 27-dic-2026 · SCRUM-1762aq · El albarán firmado se conserva como se firmó

**Medido contra:** `origin/main` = `a86fe1b20a41c92a700facfdd3ff2a7d789ea5bb` · 2026-12-27T19:56:24Z
A9: comprobación → `tests/scrum1762aq-albaran-firmado-fijo.test.mjs`

El PDF firmado vivía en el disco del servidor, que se vacía en cada despliegue, y se rehacía con los datos de la empresa de ese día. Ahora se
guarda en el volumen, en su carpeta `albaranes`, y se sirve siempre ese. Decisión de producto del orquestador; no se congelan más datos en la base.

| Qué | Antes | Ahora |
|---|---|---|
| Despliegue y empresa cambiada (nombre, NIF, dirección, logo, zona) | otro papel | el mismo, byte a byte, en la descarga y en el WhatsApp |
| Perdido antes de este cambio | se rehace en cada despliegue | se rehace una vez y queda fijo; el log lo apunta si pasó más de una hora desde la firma |
| Volumen lleno o carpeta en la que no se puede escribir | — | se firma, se descarga y se manda igual; el papel no se guarda y el log lo dice |
| Había un papel de otro albarán con el mismo número (la demo los repite) | se servía el de otro | se reconoce por la hora: el guardado solo vale si es posterior a la firma y a la creación del albarán |
| Sin firmar y el del operario | de un solo uso | igual; no pasan por el volumen |

Se hace en el disco del servidor, se copia al volumen con otro nombre y se renombra. En el log, solo ids. Sin volumen, la carpeta es la de siempre.
Tamaño medido: 11 KB sin logo, unos 160 KB con uno de 150 KB y 1,4 MB con logo y firma cerca de su máximo. El espacio es el mismo de las facturas.

En `scrum1762ap` cambia una mutación de su catálogo, no una comprobación: la de antes ya no se notaba, y su caso está ahora en `scrum1762aq`.

**Límites**
- La baja de una empresa no borra estos PDF: «Lo firmado y lo facturado se queda como está» (decisión del fundador, tarjeta borrar-datos-2172).
- **Sin decidir** (SCRUM-2172): cuánto tiempo se conservan y la supresión de un cliente final, cuyo NIF sigue en el papel aunque se tape su ficha.
- La copia de seguridad diaria es de la base (`scripts/respaldo-programado.mjs`): **no incluye el volumen**. Si se pierde, el papel se rehace.
- Los firmados anteriores se rehacen con los datos del día en que se pidan por primera vez. La fecha de creación que lleva el PDF los distingue.
- Los partes firmados tienen el mismo problema y no se tocan aquí. No probado en yaqu.app ni en el volumen de Railway.

Mutaciones: catálogo → tests/scrum1762aq-albaran-firmado-fijo.test.mjs

## 28-dic-2026 · SCRUM-1762aw · Con el parte firmado no entra ninguna foto ni tiempo

**Medido contra:** `origin/main` = `0e4e75a5a1183ab7d62099dee4a172a6b7003e87` · 2026-12-27T23:02:35Z
A9: comprobación → `tests/scrum1762aw-la-firma-cierra-el-parte.test.mjs`

Las fotos y el tiempo van en otras tablas: mirar que el parte esté en borrador no impedía que lo firmaran antes de escribir. Ahora se escribe
con el parte cogido, como ya hacía el tiempo con clave de envío (SCRUM-2198u): quien firma espera, y si ya se ha firmado no se escribe nada.

Medido con las rutas reales contra un Postgres desechable:

| Qué | Antes | Ahora |
|---|---|---|
| Se firma mientras se sube, cambia o quita una foto, o se apunta, empieza, para, corrige o quita un tiempo | se escribía en el parte firmado | 409 `parte_locked` con su frase de siempre y nada escrito |
| Tiempo con clave de envío, notas, horas, técnicos y lista | 409 | igual |
| Dictado | no escribe en el parte | igual, sin tocar |
| El cambio va delante y tarda | se firmaba sin esperarlo | la firma espera y entra después |
| 60 partes con las dos firmas, los nueve cambios y facturar a la vez | 1 escrito tras la firma | ninguno; 60 firmas de cada, 60 facturas, 0 bloqueos mutuos, la petición más lenta 0,2 s |

El parte se coge siempre lo primero y detrás va lo suyo; facturar y firmar no cogen fotos ni tiempos. No se toca ninguna ruta de emisión. Si otro
tiene el parte cogido más de lo que espera la base, 503 `tiempo_agotado` sin escribir nada: el código que ya tenía el tiempo a mano.

**En el móvil** no cambia nada: un paro sin cobertura que recibe el 409 se da por no válido, y se avisa si la ficha está abierta; con un 503 se vuelve a intentar.

En cinco pruebas (`scrum1939`, `scrum2187`, `scrum2187d`, `scrum2198p`, `scrum307t4`) la base de mentira aprende a coger el parte; ninguna
comprobación cambia. En `scrum1945` y `scrum2198u-postgres` se pone al día el texto de una mutación de su catálogo.

**Límites**
- Se puede firmar con un tiempo en marcha que la pantalla no conoce, por ejemplo empezado en otro móvil. Propuesta entregada, sin construir.
- La prueba del repositorio es con la base de mentira; la de Postgres se hizo aparte y no está en la tanda. No probado en yaqu.app.

Mutaciones: catálogo → tests/scrum1762aw-la-firma-cierra-el-parte.test.mjs
## 27-dic-2026 · SCRUM-1762ax · El segundo botón de facturar del presupuesto

**Medido contra:** `origin/main` = `0e4e75a5a1183ab7d62099dee4a172a6b7003e87` · 2026-12-27T22:39:55Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762ax-el-segundo-boton-de-facturar.test.mjs`

La ficha del presupuesto tiene dos botones para la misma factura: el de «Siguiente paso» pulsa el de la sección Facturas. Con la factura
enviándose, el de abajo decía «Generando…» y el de arriba seguía encendido, aunque no mandaba nada.

Ahora los dos se ven bloqueados con «Generando…», también si se sale de la ficha y se vuelve, y los dos se sueltan si falla. Solo cambia lo
que se ve: la petición, y cuándo sale, son las de antes. Sin textos nuevos. Medido en Chromium a 390 y 1280, con la red simulada.

**El aviso de fallo al facturar, a 390, ya se veía** (SCRUM-1215q). Estaba apuntado como pendiente porque se midió con la página aún
moviéndose hacia él; con la página quieta queda a la vista a 390 y a 1280. No se ha tocado.

**No hecho:** no visto en yaqu.app.

Mutaciones: catálogo → tests/scrum1762ax-el-segundo-boton-de-facturar.test.mjs

## 27-dic-2026 · SCRUM-1762av · La cabecera del trabajo salta de fila antes que tapar el título

**Medido contra:** `origin/main` = `0e4e75a5a1183ab7d62099dee4a172a6b7003e87` · 2026-12-27T23:25:52Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762av-cabecera-que-salta.test.mjs`

En la ficha del trabajo, con un rótulo de tramo largo, el botón de cobrar dejaba el título en 0 px a 1280 y se salía a 1024; a 800 lo tapaba
también uno normal. Ahora, de 721 a 1200 px las acciones van en su propia fila, y desde 1201 el botón que no cabe en su columna baja a la
siguiente, entero y en una línea. Medido en Chromium como en SCRUM-1762at, con 12.345,67 €. En ningún caso se tapa ni se sale nada:

| Ancho | Título con «Anticipo (778,03 €)», antes → ahora | Con 52 letras y con 47 sin espacios | El botón largo |
|---|---|---|---|
| 721 | 95 → 289 px | 0 → 289 px | 2 y 3 líneas |
| 800 | 0 → 504 | 0 → 504 | 3 líneas |
| 900 | 2 → 604 | 0 → 604 | 2 y 3 líneas |
| 1001 | 103 → 297 | 0 → 297 | 2 y 3 líneas |
| 1024 | 126 → 320 | 0 → 320 | 2 y 3 líneas |
| 1100 | 202 → 395 | 0 → 395 | 2 líneas |
| 1200 | 302 → 494 | 0 → 494 | 2 líneas |
| 1280 | 382 → 382 | 0 → 320 | 1 línea, en su fila |
| 1440 | 542 → 542 | 117 y 144 → 480 | 1 línea, en su fila |

A 1280 y 1440, con «Anticipo» y «Cobrar el resto» (778,03 y 12.345,67 €), un trabajo en curso y otro sin fecha, la captura es idéntica byte a
byte. A 360, 390 y 430, también.

**Un efecto:** en su fila, con un botón que no cabe desde 1201, «+ Gasto» y «⋯» quedan en la de debajo, a la derecha.

**Límite:** desde 1201 el botón no parte (lo fija `SCRUM-1762at ②`). Con un rótulo de 73 letras el importe se lee, pero a 1201 y 1280 el
principio del botón se mete bajo el menú. Antes, a 1280, lo que se perdía era el importe.

Mutaciones: catálogo → tests/scrum1762av-cabecera-que-salta.test.mjs

## 28-dic-2026 · SCRUM-1762ba · El «⋯» ya no se cierra solo nada más abrirse

**Medido contra:** `origin/main` = `82761f6586aeca8fcb59ad5480594b3967d29627` · 2026-12-28T08:16:10Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762ba-el-menu-no-se-cierra-solo.test.mjs`

Al pulsar el «⋯», el botón baja 1 px y el navegador a veces lo compensa desplazando la página 1 px. El menú lo tomaba por un desplazamiento y
se cerraba: se pulsaba y no se veía nada. Por eso `guard:lista-gastos` salía ciego a ratos. Ahora la página puede moverse hasta 2 px, en
cualquier sentido, desde donde estaba al abrir. Con más se cierra como antes, y también al cambiar el tamaño de la ventana o al mover una caja
con barra propia. En el móvil (hasta 640 px) no cambia nada: allí el menú no atiende al desplazamiento.

Medido en Edge con el panel de verdad y ratón: Gastos, 1280×900, página recién abierta y bajada 136 px, 60 veces cada uno.

| | Primer toque perdido | La página se movió sola |
|---|---|---|
| Antes | 4 de 60 | 4 |
| Ahora | 0 de 60 | 20 |

El menú sale pegado a su botón, igual que antes: a 5,33 px en casi todas y a 2 px en alguna, antes y ahora.

**Límite:** en yaqu.app no se ha visto perder el toque, en unas 135 cargas. Está reproducido solo en el banco.

Mutaciones: catálogo → tests/scrum1762ba-el-menu-no-se-cierra-solo.test.mjs
## 27-dic-2026 · SCRUM-1762ay · Los avisos en rojo de main

**Medido contra:** `origin/main` = `e3201c6df01f444a325d9ff05e0e692b33409307` · 2026-12-28T08:46:36Z
A9: comprobación → `tests/scrum2198m-importar-instalaciones.test.mjs`

Leídos los registros del CI de main del 27-dic. Los dos trabajos obligatorios, verdes en los que terminaron. De los que solo avisan:

| Aviso | Rojo desde | Causa | Estado |
|---|---|---|---|
| Meta-guard, una de sus siete partes muere y el veredicto sale ciego | #4094 (la prueba entró con #4090) | una mutación de `scrum2198m` compara miles de filas y no acaba | arreglado aquí |
| Meta-guard, `scrum2198p` muda | #4107 a #4113 | su mutación ⑨ se había quedado sin efecto | ya lo arregló SCRUM-2198r |
| Meta-guard, `scrum1403` muda | #4124 | SCRUM-1762am añade a la ficha del cliente otra llamada a la misma pregunta, y el recuento «al menos dos» ya no nota que falte la de las cifras | arreglado aquí: la ruta pregunta una vez y usa la respuesta en los dos sitios. Contesta lo mismo; la prueba no se toca |
| Trinquete de zona, `scrum2198i` | #4115 | la hora de la visita se pinta con la del aparato, no con la de la empresa | arreglado en la prueba, que mide en Madrid. La pantalla no cambia: ver pendientes |

**Pendiente, no hecho**
- Las horas de todo el panel según la zona de la empresa. Hoy las citas se pintan y se escriben con la del aparato: `mantenimientosView.js`,
  `jobDetailView.js`. Entre Madrid y Canarias es una hora; el día solo cambia cerca de medianoche o con el aparato en otro país.
- `scripts/_marca-de-arbol.mjs`, `instalarRedDeSeguridad`: si paran el meta-guard, devuelve los ficheros y revienta con «salir is not a function»,
  porque quien la llama le pasa `undefined`. Sale 1, que se lee como «muda», en vez de 3. Arreglarlo cambia ese código, y por eso queda apuntado.
- `scrum2198m`: si alguien quitara el tope de detectores, la prueba se quedaría comparando en vez de decirlo. Hay que cambiar ese aserto.

Mutaciones: catálogo → tests/scrum2198m-importar-instalaciones.test.mjs
Mutaciones: catálogo → tests/scrum1403-el-tecnico-y-las-otras-puertas.test.mjs

## 28-dic-2026 · SCRUM-1762az · La pregunta de Bizum, entera, y el fallo que se lee al volver

**Medido contra:** `origin/main` = `a1792bf9a874ed4331a36b83b90204d0298099b3` · 2026-12-28T09:04:19Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762az-el-fallo-se-lee-al-volver.test.mjs`

**La pregunta.** «¿Has recibido … en tu Bizum? Sí, confirmar» no partía en líneas y no se leía el final. Solo estilos, a todos los anchos. Medido
en Edge con un nombre de 62 letras y 45.678,90 €: borde derecho del botón, y alto.

| Ancho | Factura, antes | Factura, ahora | Trabajo, antes | Trabajo, ahora |
|---|---|---|---|---|
| 360 | 970 | 331 · 88 px | 843 | 331 · 76 px |
| 390 | 970 | 361 · 88 px | 843 | 361 · 61 px |
| 430 | 970 | 401 · 70 px | 843 | 401 · 61 px |
| 1001 | 1234 | 956 · 52 px | 1107 | 600 · 76 px |
| 1280 | 1234 | 919 · 52 px | 1107 | 879 · 46 px |
| 1440 | 1234 | 1055 · 52 px | 1107 | 991 · 46 px |

Con un nombre corto, a 1280 y 1440 queda igual que antes, porque ya cabía. También cabe con uno de 64 letras sin espacios. Sin preguntar, ni un elemento de las dos pantallas cambia de sitio.

**El fallo.** Si se sale con el envío en marcha, se vuelve y falla, el aviso se pintaba en la pantalla de antes, que ya no está. Ahora el mismo
texto sale en el aviso flotante, como en la lista de Trabajos: cobrar el resto, emitir desde la ficha del trabajo, facturar lo entregado, la
factura del presupuesto y los dos Bizum. El de «Consolidar» sale dentro de su ventana si se ha vuelto a abrir, y flotando si no. Sin salir, donde
siempre y solo ahí. Medido con la respuesta parada, con error del servidor y sin red: una petición, un aviso y a la vista a 360, 390, 430 y 1280.

En la ficha del albarán pasaba lo mismo si se volvía por otra pantalla: ahora se lee al emitir, enviar a firmar, facturar con el presupuesto,
enviar por WhatsApp, subir una foto y duplicar. Si solo falla la carga de la ficha y ya se ha salido, no se dice nada, como antes.

Las peticiones no cambian, nada se repite solo y no hay textos nuevos.

**Límites**
- «Facturar con el presupuesto» desde el albarán está en la prueba, no medido en navegador.
- No visto en yaqu.app.

Mutaciones: catálogo → tests/scrum1762az-el-fallo-se-lee-al-volver.test.mjs
## 28-dic-2026 · SCRUM-1762bb · Cerrar el «⋯» tocando fuera ya no pulsa lo que hay debajo

**Medido contra:** `origin/main` = `41aa1ab4e658d503af06dbb557b3e2ec3f285a87` · 2026-12-28T09:31:43Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762bb-el-toque-no-atraviesa.test.mjs`

En el móvil el «⋯» sale con una capa gris detrás. La capa se quitaba al apoyar el dedo, y el toque acababa en lo que hubiera debajo: un «Cobrar
el resto», o el propio «⋯», que reabría. Ahora se quita al terminar el toque, como en las demás ventanas del panel. Si el dedo se arrastra no
hay toque que esperar, y se cierra en cuanto el navegador lo da por arrastre. Con ratón (desde 641 px) no cambia nada.

Medido en Edge a 390 con toque, las pantallas de Trabajos de verdad y datos inventados:

| | Antes | Ahora |
|---|---|---|
| Tocar fuera, encima de «Cobrar el resto» (lista y ficha) | cierra y lo pulsa | solo cierra |
| Tocar fuera, encima de un botón inventado que envía sin preguntar | cierra y envía: 1 petición | solo cierra: 0 peticiones |
| El toque siguiente sobre ese botón | llega | llega |
| Volver a tocar el «⋯» | se reabre, 20 de 20 | se cierra, 20 de 20, y el siguiente lo abre |
| Escape, elegir una opción, arrastrar arriba, abajo o de lado | cierra | cierra |

A 1280 con ratón, antes y ahora salen igual.

**Quién más:** todos los «⋯» del panel usan este menú, así que el arreglo vale para todos. Ninguna otra ventana con capa se quita al apoyar el dedo.

**Límite:** dos toques muy seguidos son dos toques: el primero cierra y el segundo pulsa lo de debajo. No se ha mirado en un iPhone.

Mutaciones: catálogo → tests/scrum1762bb-el-toque-no-atraviesa.test.mjs

## 28-dic-2026 · SCRUM-1762bc · El «⋯» se va con su pantalla, y ni el doble toque ni el teclado se pierden

**Medido contra:** `origin/main` = `5b439d102472f6bcf22614a513202e09be1dc75d` · 2026-12-28T11:14:02Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762bc-menu-se-cierra-al-cambiar.test.mjs`

- **«Atrás».** El menú se quedaba encima de la pantalla nueva. Ahora se cierra, y también si algo abre otra pantalla. Escucha «Atrás» y mira la
  pantalla solo mientras está abierto. Si se repinta la misma pantalla no se cierra: el dedo caería en lo de debajo.
- **Doble toque.** El segundo toque sobre una opción pulsaba lo que quedaba debajo. Ahora no hace nada, con la pieza de la casa
  (`tragarClicRepetido`): 600 ms y a menos de 40 px. En cualquier otro sitio, el toque llega enseguida.
- **Teclado.** Al elegir con Intro o Espacio, el foco vuelve al «⋯». No si la opción ha abierto una ventana, se ha llevado el foco o ha cambiado de
  pantalla. Con el Intro aún apretado, el «⋯» no se reabre.
- **Tecla apretada al abrir.** Un Intro o un Espacio mantenido al abrir el «⋯» elegía la primera opción, que puede ser de cobrar o enviar. Ahora no
  elige, tampoco al soltarlo; una pulsación nueva sí.
- **Tras deslizar.** Con la página aún en marcha, el toque solo la frena y el navegador no manda `click`: la capa se quedaba. Ahora se cierra a los
  0,35 s de levantar el dedo, cuando ya no puede llegar un `click` a lo de debajo.

Medido en Edge, con el panel de verdad, a 390 con toque y a 1280 con ratón:

| | Antes | Ahora |
|---|---|---|
| «Atrás» con el menú abierto (trabajo, presupuesto y albarán) | se queda, 6 de 6 | se cierra, 6 de 6 |
| Doble toque en una opción, con menos de 600 ms | pulsa lo de debajo | no pulsa nada |
| Dejar Intro o Espacio apretado al abrir | elige la primera opción | no elige |
| Elegir con Intro cinco veces seguidas | la segunda ya no llega | llegan las cinco |
| Tocar fuera tras deslizar rápido la hoja, a 390 | se queda abierto 11 de 24 | 0 de 24 |

**Límites**
- Dos toques separados más de 600 ms son dos toques.
- Si la opción repinta la fila («Marcar terminado»), el «⋯» de antes ya no existe y el foco se pierde, como hasta ahora.
- No se ha mirado en un iPhone.

Mutaciones: catálogo → tests/scrum1762bc-menu-se-cierra-al-cambiar.test.mjs
## 28-dic-2026 · SCRUM-1762bd · Duplicar no te saca de donde te has ido, y el botón de Bizum vuelve como estaba

**Medido contra:** `origin/main` = `fed4797a104c2e03a18dd39636da943c4010bb52` · 2026-12-28T11:48:00Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762bd-duplicar-no-te-mueve-y-bizum-vuelve.test.mjs`

**Duplicar.** Con la red lenta, quien pulsaba «Duplicar» en un albarán y se iba a otra pantalla acababa en el duplicado sin pedirlo. Ahora solo se
abre si se sigue en la ficha. Si se ha ido, se queda donde está y lee flotando el mismo aviso que sale al abrir el duplicado. En el presupuesto
pasaba igual con el editor de la copia: ya no se abre solo, y no se avisa porque aún no se ha creado nada.

**Bizum en la factura.** Al caducar la pregunta, o si fallaba, el botón volvía con otro rótulo y otro color. Vuelve como estaba. Y si el envío
tarda, sigue diciendo «Confirmando…» en vez de cambiar de rótulo a los 6 s.

Medido en navegador con el panel entero, datos inventados y la red simulada:

| A 390 y a 1280, igual | Antes | Ahora |
|---|---|---|
| Duplicar un albarán e irse a Clientes | acaba en el duplicado | sigue en Clientes, con el aviso entero a la vista |
| Duplicar un presupuesto e irse a Clientes | acaba en el editor | sigue en Clientes |
| Duplicar cualquiera de los dos sin irse | se abre la copia | se abre la copia |
| La pregunta de Bizum caduca, o falla | «📲 Confirmar Bizum recibido», gris | «Cobrar por Bizum», verde, como estaba |

Las peticiones son las mismas y no hay textos nuevos.

**Pendiente, sin tocar: otras acciones que mueven a quien ya se ha ido.** Medido a 1280 en la misma prueba:
- Te llevan a otra pantalla: eliminar un presupuesto (a la lista), confirmar un Bizum y cancelar un cobro en la factura (a su ficha).
- Pintan la ficha en la pantalla en la que estás: enviar un presupuesto por WhatsApp y cobrar el resto en el trabajo.

**Límite:** no visto en yaqu.app.

Mutaciones: catálogo → tests/scrum1762bd-duplicar-no-te-mueve-y-bizum-vuelve.test.mjs

## 28-dic-2026 · SCRUM-1762bg · El teclado entra en el aviso y no toca lo de detrás

**Medido contra:** `origin/main` = `f51fc9c051577171d0538a0acf39af4f8fb69800` · 2026-12-28T12:53:14Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762bg-el-foco-entra-en-los-avisos.test.mjs`

Las ventanas de Trabajos (`jobsModal`) se abrían sin llevarse el foco. Lo tenían ocho: Agendar, Reagendar, Cerrar trabajo, Eliminar, Parte nuevo,
Terminar igualmente, Técnicos y Pasar a otro técnico.

- **Al abrir**, el foco entra en la ventana, no en un botón ni en una casilla. Agendar y Reagendar siguen entrando en la fecha, como antes.
- **Tab y Mayús+Tab** dan la vuelta dentro.
- **Al cerrar**, por la vía que sea, vuelve al botón o al «⋯» que la abrió. Si la acción repinta la pantalla, al mismo botón de la misma fila; si
  ya no está, al título de la pantalla. Se mira diez segundos y no se le quita el foco a nadie.
- **Un Intro apretado** no pulsa dos veces un botón de la ventana, ni el botón al que vuelve el foco.

No había una pieza común que usar: la hoja de cobro y la pregunta de facturar llevan la suya escrita dentro, y no se han tocado.

Medido en Chromium con yaqu.app, los tres ficheros nuevos puestos encima y las respuestas de guardar inventadas, a 390 con toque y a 1280. En los
dos anchos sale igual:

| | Antes | Ahora |
|---|---|---|
| Al abrir, el foco está dentro | Agendar, Reagendar y Parte nuevo | las ocho |
| De 9 Tab, los que caen fuera | de 2 a 9 | 0 |
| Al cerrar con «Cancelar» o tocando fuera | se pierde en las ocho | vuelve a quien abrió |
| Tras confirmar y repintar | se pierde (en Cerrar trabajo de la lista, el aviso sigue abierto) | al botón de su fila o al título |
| Intro apretado sobre «Abrir parte» | crea el parte sin preguntar | sale el aviso y no se crea |
| Intro apretado sobre «Marcar terminado», en la ficha | 13 peticiones y 13 avisos | 1 y 1 |
| Intro apretado sobre «Cerrar trabajo», en el aviso de la lista | 13 peticiones | 1 |

Peticiones y textos, los mismos.

**Límites**
- Al cerrar un trabajo desde la lista, el aviso se queda abierto después de cerrarlo (en la ficha no). Ya pasaba; no se ha tocado.
- No se ha mirado en un iPhone ni con un lector de pantalla.

Mutaciones: catálogo → tests/scrum1762bg-el-foco-entra-en-los-avisos.test.mjs
## 28-dic-2026 · SCRUM-1762bh · La pregunta de Bizum dura lo que tiene que durar, y «Duplicar» dice que está leyendo

**Medido contra:** `origin/main` = `6a0a74a59542fee25095883fb9ff5d5d4b49aa06` · 2026-12-28T12:56:40Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762bh-pregunta-de-seis-segundos.test.mjs`

**Bizum en la factura.** La pregunta caduca a los 6 s. Si se confirmaba, fallaba y se volvía a preguntar, el reloj de la primera seguía corriendo y
se llevaba la segunda a los 2 o 3 s. Ahora se para al confirmar. Al volver a preguntar no queda ninguno: o ya venció, o se paró al confirmar.

**Duplicar un presupuesto.** Mientras se leía no había ninguna señal y el botón se podía volver a pulsar. Ahora queda ocupado con la pieza del panel
(`ocuparBoton`) y su «Cargando…», y al fallar vuelve con su rótulo y su foco.

Medido en navegador con el panel de yaqu.app, cambiando solo estos dos ficheros, a 390 con toque y a 1280 con ratón, y con las respuestas de escritura
inventadas (ninguna sale):

| A 390 y a 1280, igual | Antes | Ahora |
|---|---|---|
| Bizum falla y se vuelve a preguntar: la segunda pregunta dura | 2,8 s | 6 s |
| Bizum sin contestar: la pregunta dura | 6 s | 6 s |
| Doble clic en «Cobrar por Bizum» | no confirma | no confirma |
| Duplicar, mientras se lee | «⎘ Duplicar», encendido | «Cargando…», apagado |
| Segundo toque en «Duplicar» mientras se lee | otra lectura | ninguna |

La petición y los textos de Bizum son los mismos, y no hay textos nuevos.

**Pendiente, sin tocar porque cobra: «📲 Confirmar Bizum recibido» en la ficha del trabajo** (`jobDetailView.js`). Es el único otro botón de `public/` que
pregunta y se desarma con un reloj sin cancelar. Medido en yaqu.app a 390 y a 1280:
- Si falla y se vuelve a preguntar, la segunda pregunta dura unos 3 s.
- Si el envío tarda más de 6 s, el botón deja de decir «Confirmando…» y vuelve a su rótulo y su gris. Sigue apagado: no se puede enviar dos veces.

**Límite:** no se ha mirado en un iPhone.

Mutaciones: catálogo → tests/scrum1762bh-pregunta-de-seis-segundos.test.mjs

## 28-dic-2026 · SCRUM-1762bi · Al cerrar un trabajo desde la lista, el aviso se quita

**Medido contra:** `origin/main` = `6a0a74a59542fee25095883fb9ff5d5d4b49aa06` · 2026-12-28T13:25:49Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762bg-el-foco-entra-en-los-avisos.test.mjs`

El aviso «Cerrar trabajo» de la lista se quedaba abierto encima del trabajo ya cerrado, con su botón vivo. Ahora se quita cuando el servidor dice
que sí. Si falla, se queda, el fallo se lee y el botón vuelve a servir.

Medido en Chromium con yaqu.app, los ficheros nuevos encima y las respuestas de guardar inventadas. A 390 con toque y a 1280 sale igual:

| En la lista | Antes | Ahora |
|---|---|---|
| Sale bien | el aviso se queda | se quita, y se lee «Trabajo cerrado» |
| Falla el servidor o no hay red | se queda, se lee el fallo y el botón sirve | igual |
| Red lenta (2,5 s) y se toca dos veces | 2 peticiones y el aviso se queda | 1 petición; el aviso sigue hasta la respuesta y se quita |

**Las otras ventanas:** ninguna se queda abierta al salir bien. Petición y textos, los mismos.

**Límites**
- En la ficha, el aviso se quita antes de enviar, así que si falla hay que volver a abrirlo. Es lo que ya hacía y no se ha tocado.
- No se ha mirado en un móvil real.

Mutaciones: catálogo → tests/scrum1762bg-el-foco-entra-en-los-avisos.test.mjs
## 28-dic-2026 · SCRUM-1762bf · Una respuesta que llega tarde no te mueve de pantalla ni pinta encima de otra

**Medido contra:** `origin/main` = `499ebb84dfff20681458e5645f6b861a8b7afc90` · 2026-12-28T13:54:00Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762bf-la-respuesta-tardia-no-te-mueve.test.mjs`

Con la red lenta, quien mandaba algo y se iba a otra pantalla acababa donde no había pedido, o con la ficha de antes pintada encima; y si fallaba, casi
nunca se enteraba. Ahora se queda donde está y lee flotando el mismo aviso que ya tenía esa acción, haya salido bien o mal. Sin irse, todo igual.
Una sola pregunta para las fichas, `sigueEnLaFicha` (`confirmarEnvio.js`): si en el hueco sigue la ficha de ESE documento. Vale también para quien se
va y vuelve: la ficha se pone al día. Las ventanas y el parte comparan la dirección de cuando se pulsó.

Medido en navegador con el panel entero, datos inventados y la red simulada, a 1280 antes y ahora, y a 390 ahora:

| Se manda, se va a Clientes y contesta | Antes | Ahora |
|---|---|---|
| Presupuesto: WhatsApp, correo, crear o cancelar el recordatorio | la ficha encima | sigue en Clientes, con su aviso |
| Presupuesto: eliminar · guardar el plan · crear revisión | a la lista · a la ficha · a la revisión | sigue en Clientes |
| Trabajo: terminar, archivar, técnicos, nombre, dirección, tarea, emitir o editar un albarán | la ficha encima | sigue en Clientes |
| Trabajo: eliminar · abrir o crear un parte · crear desde su ventana | a la lista · al parte · a la ficha | sigue en Clientes |
| Trabajo: presupuesto desde un parte · «+ Nuevo albarán» | se abre encima | no se abre |
| Presupuesto rápido de Inicio | a la ficha | sigue en Clientes |
| El fallo | mudo, menos en el plan, los recordatorios, el parte y emitir un albarán | se lee flotando, una vez |

Si el plan de cobro había cambiado y se ha ido, lee «No se pudo guardar el plan», y al volver a la ficha le espera el aviso entero junto al plan de ahora.
Al terminar una revisión a medias, la pregunta solo se abre si se sigue en la ficha; si no, lee que no se ha hecho.
Las peticiones son las mismas.

**Textos nuevos**, solo para quien ya se ha ido (`docs/microcopy/2026-12-28-SCRUM-1762-si-ya-te-has-ido.md`): que el trabajo se ha eliminado o creado, y el parte
o la revisión creados; y, si la respuesta no llega al eliminar o archivar, que no se sabe si se ha hecho. Archivar un presupuesto y el tipo de trabajo, que no
movían pero se callaban, también dicen ahora cómo han acabado.

**Con el foco de SCRUM-1762bg:** eliminar un trabajo, crear un parte desde su aviso y terminar, a 390 y a 1280. A quien se ha ido no se le mueve el foco, ni
escribiendo en un buscador ni sin él; sin irse, vuelve donde dice 1762bg.

**Sin tocar, con el mismo defecto o parecido:** lo que cobra, factura, acepta o aprueba, la ficha de la factura y borrar un cliente. La lista de trabajos se
repinta encima tras sus acciones. En el presupuesto rápido, cerrar la ventana mientras se crea deja un borrador sin decirlo.

**Límite:** no visto en yaqu.app ni en un iPhone.

Mutaciones: catálogo → tests/scrum1762bf-la-respuesta-tardia-no-te-mueve.test.mjs
## 28-dic-2026 · SCRUM-1762bk · Lo que escribes tras cerrar un aviso no pulsa botones

**Medido contra:** `origin/main` = `39241bcfa38138e66ac0ab1ac5df23588df9099b` · 2026-12-28T14:10:24Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762bg-el-foco-entra-en-los-avisos.test.mjs`

Fallo de 1762bg, visto en yaqu.app. Con el guardado lento, quien cerraba un aviso de Trabajos y se ponía a escribir perdía el campo al repintarse la
pantalla, y el foco saltaba al «⋯». Desde ahí, cada espacio pulsaba: uno abría el menú y el siguiente elegía la primera opción.

Ahora, si la persona lleva el foco a otro sitio o teclea, se deja de mirar y el foco ya no se mueve. Perderlo porque el repintado se lleva el botón
no cuenta como moverse: el navegador avisa de dónde entra el foco, no de que un repintado se lo lleve.

Medido en Chromium con el panel de yaqu.app, este fichero puesto encima y las respuestas de guardar inventadas (tardan 2 o 3 s), a 390 y a 1280:

| En los dos anchos, igual | Antes | Ahora |
|---|---|---|
| Reagendar en la ficha y escribir «llamar antes de ir a la obra» en lo que hay que hacer | se abre sola «Reagendar» | no se pulsa nada |
| Agendar en la lista y escribir en el filtro de Técnico | se abren el «⋯» o «Técnicos» | no se pulsa nada |
| Guardar con el teclado y no tocar nada | vuelve al «⋯» | vuelve al «⋯» |
| Otra ventana abierta mientras se repinta | el foco sigue en ella | el foco sigue en ella |
| Las ocho ventanas: entrar, Tab, cuatro formas de cerrar, Intro y Espacio apretados | bien | igual |

**Límites**
- El repintado se sigue llevando el campo y corta lo que se escribía. Ya pasaba antes de 1762bg.
- Perdido el campo, una «n» abre «Trabajo nuevo»: es el atajo del panel y también pasaba antes de 1762bg. No se ha tocado.
- Quien recorre la pantalla con Tab mientras se repinta puede quedarse sin foco: ya no se le devuelve al «⋯».
- No se ha mirado en un iPhone.

Mutaciones: catálogo → tests/scrum1762bg-el-foco-entra-en-los-avisos.test.mjs

## 28-dic-2026 · SCRUM-1762bj · La lista de Trabajos no se pinta encima, la pregunta de Bizum del trabajo dura entera y el rápido sin enviar lo dice

**Medido contra:** `origin/main` = `db563c082fa17117291b1a8db7403e73e99345e4` · 2026-12-28T14:59:00Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762bj-la-lista-no-se-pinta-encima.test.mjs`

Medido en navegador con el panel entero, datos inventados y la red simulada, a 390 y a 1280, antes y ahora:

| Qué | Antes | Ahora |
|---|---|---|
| Lista: agendar, reagendar, terminar, cerrar, guardar técnicos o cobrar el resto, y se va a Clientes | la lista se pinta encima | sigue en Clientes, con el aviso de siempre |
| Lista: abrir «Técnicos», o terminar una revisión a medias, y se va | la ventana se abre encima | no se abre; en la de terminar lee «No se pudo guardar» |
| Bizum en el trabajo, 6,5 s después de preguntar y aún enviando | vuelve a ofrecer «📲 Confirmar Bizum recibido» | «Confirmando…» |
| Bizum en el trabajo: falla y se vuelve a preguntar | la segunda pregunta dura 2,3 s | 6 s |
| Presupuesto rápido: se cierra la ventana mientras se crea | queda en borrador sin decirlo | lo dice |

Sin irse, la lista se pone al día igual que antes. «Pasar a otro técnico» usa la misma recarga y está en la prueba, no en el navegador. Las peticiones son las mismas.
Texto nuevo, uno: `docs/microcopy/2026-12-28-SCRUM-1762-rapido-sin-enviar.md`.

**Sin tocar:** «Pasar a otro técnico» no dice nada al salir bien, ni antes ni ahora. Si la ventana del presupuesto rápido se cierra con la pregunta de envío ya puesta,
también queda en borrador y no se dice.

**Límite:** no visto en yaqu.app ni en un iPhone.

Mutaciones: catálogo → tests/scrum1762bj-la-lista-no-se-pinta-encima.test.mjs

## 28-dic-2026 · SCRUM-1762be · Firmar sin cobertura con un cambio del parte sin subir

**Medido contra:** `origin/main` = `fed4797a104c2e03a18dd39636da943c4010bb52` · 2026-12-28T11:47:53Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762be-firma-con-cambio-sin-subir.test.mjs`

En un parte corriente, con una nota, unas horas o una línea sin subir, al firmar sin cobertura se decía «No hace falta volver a firmar». Si ese
cambio sube antes que la firma, sí hace falta. Ahora sale la frase que SCRUM-2198ae estrenó en los partes con lista: «Hay un cambio del parte sin
subir: puede que tengas que volver a firmar.». Vale para el técnico y para el cliente. Sin nada pendiente, la de siempre.

Solo cambia la frase: la cola, lo que viaja y lo que se firma son los de antes. Los albaranes no cambian. Va encima de SCRUM-2198ae.

**Límite:** qué sube primero sigue sin estar decidido; la frase avisa, no lo arregla.

Mutaciones: catálogo → tests/scrum1762be-firma-con-cambio-sin-subir.test.mjs

## 28-dic-2026 · SCRUM-1762bo · Al agendar un trabajo se elige también al técnico

**Medido contra:** `origin/main` = `f3e8b20c0b6881e43465b44b02eded0322008036` · 2026-12-28T17:29:11Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762bo-tecnicos-al-agendar.test.mjs`

Lo pide el primer usuario real. Debajo de «Fecha y hora», en «Agendar» y en «Reagendar», el jefe tiene «Técnicos», con los que ya van marcados y
delante. Es opcional. Va todo en una sola petición, y los técnicos solo viajan si se ha cambiado a alguien: sin tocarlos, la petición es la de antes.
El servidor no cambia, y agendar sigue sin avisar a nadie.

Medido en Chromium con el panel, datos inventados y la red simulada, a 390, 320 y 1280, igual en los tres:

| Caso | Qué pasa |
|---|---|
| Jefe con 1, 3 o 20 técnicos | se marcan con el dedo o el teclado; con 20 la lista se desplaza dentro y los botones se ven; al guardar, la fila enseña el nombre |
| Operario | la ventana de siempre; no pide el equipo |
| El equipo tarda | la fecha está lista desde el principio; al llegar los nombres no se mueven la fecha ni los botones, ni cambia el foco |
| El equipo no llega | «No se pudo cargar el equipo», y se agenda igual |
| Solo está el dueño | la ventana de siempre |

La lista y la ficha ya leían el equipo al pintarse: la ventana usa ese y solo lo pide si no ha llegado. A quien está de baja no se le ofrece, salvo que ya fuera.
Sin textos nuevos: los tres ya estaban en pantalla.

**Límites**
- Si el dueño está solo y abre la ventana antes de que se sepa, queda un hueco en blanco esa vez: quitarlo movería los botones bajo el dedo.
- Si otra persona cambia los técnicos con la pantalla abierta y aquí también se cambian, gana lo último, como en «Técnicos».
- No visto en yaqu.app ni en un iPhone.

Mutaciones: catálogo → tests/scrum1762bo-tecnicos-al-agendar.test.mjs
## 28-dic-2026 · SCRUM-1762bn · La ficha abierta dice que la firma no ha entrado

**Medido contra:** `origin/main` = `c09ea5948e41c1ba063281a19bfbba1d60036c5c` · 2026-12-28T16:35:37Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762bn-la-ficha-dice-que-la-firma-no-entro.test.mjs`

Dos cosas que pasaban al volver la red con la ficha delante. Medido en navegador a 390 y a 1280, con lo que sirve yaqu.app y la red simulada:

| Qué | Antes | Ahora |
|---|---|---|
| Parte sin lista: YaQu rechaza la firma, del cliente o del técnico | sigue «guardada solo en este móvil» | «Vuelve a firmar el parte», a la vista |
| Lo mismo mientras se escribe en la ficha | igual | se dice sin quitar la casilla ni el foco; al salir de ella, a la vista |
| Lo mismo con el recuadro de firma abierto | al cerrarlo no dice nada | se dice al cerrarlo |
| Albarán: YaQu rechaza la firma | no dice nada hasta volver a entrar | «Vuelve a firmar el albarán», a la vista |
| La firma entra y la nota no: «Esto que escribiste no se ha guardado» | fuera de la vista: 1.039 px más arriba a 390, 417 a 1280 | a la vista, una vez; lo escrito sigue ahí |

Lo que dice la ficha del parte según lo que conteste YaQu a la firma guardada:

| Respuesta | La ficha abierta |
|---|---|
| 409 `parte_cambiado`, 400 de firma o de firmante, 413 | que se vuelva a firmar |
| 409 `parte_vacio` | que un parte vacío no se firma, con el texto que ya había |
| 409 `parte_locked`: ya firmado | la firma que hay en YaQu; no pide repetirla |
| 404, 401, 403, 5xx, sin red | sigue «guardada en este móvil»: no se ha borrado y es verdad |

Sin textos nuevos. No cambian el orden de subida, la huella, la cola ni el servidor.

**Límites:** con un 404 (el parte ya no existe) la firma se queda en el móvil sin decir por qué, como antes. Al volver a entrar en un parte con la firma
rechazada, a 390 el aviso sigue abajo, en «Firmas». Con `invalid_id` el albarán quita «guardada» y no dice nada, como ya hacía al entrar. No visto en un iPhone.

Mutaciones: catálogo → tests/scrum1762bn-la-ficha-dice-que-la-firma-no-entro.test.mjs
## 28-dic-2026 · SCRUM-1762bl · El repintado no corta lo que se está escribiendo

**Medido contra:** `origin/main` = `f3e8b20c0b6881e43465b44b02eded0322008036` · 2026-12-28T17:31:00Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762bl-no-se-corta-lo-escrito.test.mjs`

Medido en navegador con el panel entero, datos inventados y la red simulada, a 390 y a 1280, antes y ahora:

| Qué | Antes | Ahora |
|---|---|---|
| Ficha: se cambia la tarea y se sigue escribiendo en la dirección | se pierde el campo, no se guarda lo que se escribe después y la «n» abre «Trabajo nuevo» | se sigue escribiendo; al salir se guarda entera y la ficha se pone al día una vez |
| Lista: se cambia un estado y se escribe en el filtro «Técnico» | igual | se sigue escribiendo; al salir, la lista se pone al día |
| Ficha: se cobra con el foco en un campo | se repinta al momento | igual |
| Lista: no llega la respuesta del cambio de estado | «No se pudo guardar», y la fila con el estado de antes | «No hemos podido confirmar si se ha hecho…», y la fila con el del servidor |
| Ficha: se cambia el tipo de trabajo, se va y vuelve antes de la respuesta | queda marcado el viejo | el nuevo |
| Presupuesto rápido: se cierra la ventana con la pregunta de envío puesta | queda en borrador sin decirlo | lo dice |

El repintado que espera es uno, y se tira si la pantalla cambia. No adelanta al guardado del campo del que se sale, ni a la pulsación, la pregunta o el envío que venga detrás.
Cobrar, facturar, marcar pagada y confirmar Bizum no esperan nunca. Las peticiones son las mismas, salvo que volver a escribir lo de antes en un campo recién guardado ahora también se guarda.
Sin texto nuevo: dos usos más de textos aprobados, en `docs/microcopy/2026-12-28-SCRUM-1762-rapido-sin-enviar.md` y `docs/microcopy/2026-12-28-SCRUM-1762-si-ya-te-has-ido.md`.

**Límites:** no visto en yaqu.app ni en un iPhone. Si se cobra con un campo a medias, el repintado se lo lleva, como hasta hoy.

Mutaciones: catálogo → tests/scrum1762bl-no-se-corta-lo-escrito.test.mjs
## 28-dic-2026 · SCRUM-1762bm · «Atrás» con una ventana abierta cierra la ventana, y la pantalla se queda

**Medido contra:** `origin/main` = `92d97f1834bce224f18e7c899f716dd15fbb51e7` · 2026-12-28T16:30:00Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762bm-atras-cierra-la-ventana.test.mjs`

Medido en yaqu.app con la cuenta de QA, solo lectura, con `history.back()`, a 390 y a 1280. «Ahora» es la misma página con estos ficheros puestos encima:

| Qué hay abierto al dar «Atrás» | Antes | Ahora |
|---|---|---|
| Una ventana del panel sin nada escrito (trabajos, fichas, firma, editor, gastos, productos, proveedores, equipo, plantillas, solicitudes, presupuesto rápido) | cambia la pantalla de debajo y la ventana se queda encima de otra | se cierra y la pantalla se queda; el siguiente «Atrás» ya cambia de pantalla |
| La misma, con algo escrito, elegido o un trazo de firma | igual: se queda encima de otra pantalla | no se mueve nada; se sale con ✕ o «Cancelar» |
| Una ventana con un envío en marcha | no medido | se cierra si no había nada escrito; una sola petición, y el resultado se lee en la pantalla |
| Menú «⋯» | se cierra y cambia la pantalla | igual (SCRUM-1762bc) |
| Factura: anular | se queda encima de otra pantalla | igual: no se toca |
| Ficha de cliente: editar y fusionar | se queda encima de otra pantalla | igual: no se toca |
| Clientes: nuevo y editar | se cierra y se pierde lo escrito | igual: no se toca |
| «Adelante» con una ventana abierta | cambia la pantalla de debajo | como «Atrás»: se cierra, o no se mueve si hay algo escrito |
| Un enlace, una dirección escrita a mano o una pantalla que abre el propio panel, con la ventana abierta | va a donde pide, con la ventana encima | igual, en el momento |

Una pieza, `ventanaYAtras.js`, para todas. No apila nada en el historial al abrir: deja que «Atrás» ocurra, lo deshace y el router no se
entera. Solo cuenta moverse por el historial, y eso lo dice el navegador (`navigation`). El que no lo dice, sin esa función, prueba a volver: si no hay
a dónde, pinta la pantalla pedida a los 0,6 s, y «Adelante» se queda como antes. Cierra con el botón de la propia ventana, así que el foco vuelve a donde volvía. Sin textos nuevos.

**Límites:** recién abierto el panel, sin pantalla anterior, «Atrás» sale de YaQu con la ventana abierta, como antes. Si la pantalla cambia por
código, y no con «Atrás», la ventana sigue quedándose encima. «Presupuesto generado» no tiene botón de cierre: con «Atrás» se queda, sobre su
pantalla, y se quita tocando fuera. La confirmación de consolidar albaranes y la hoja de los filtros no entran: siguen como antes. No visto en un móvil de verdad.

Mutaciones: catálogo → tests/scrum1762bm-atras-cierra-la-ventana.test.mjs

## 28-dic-2026 · SCRUM-1762ar · El parte firmado dice siempre lo que decía el día que se firmó

**Medido contra:** `origin/main` = `1afce1020a8225f1cbe36ab4afe997677fc144ba` · 2026-12-28T18:50:02Z
A9: comprobación → `tests/scrum1762ar-el-parte-firmado-no-cambia.test.mjs`

El papel del parte leía en cada descarga la ficha del cliente y la de la empresa. Con cambiar un nombre, un NIF o la zona horaria, la copia de
un parte ya firmado salía distinta, y con otro nombre de cliente la huella dejaba de cuadrar.

**Permiso:** «sí, añade a la base de datos la copia de los datos con los que se firma cada parte, apúntala en la lista de datos personales, y
súbelo con sus pruebas» (el fundador, 2026-12-28T16:17:05Z, uuid f0916737-0db6-4c3e-8ca2-6d91cc083992; Jira SCRUM-1656 c.25353).

**Qué hace**
- La primera firma, sea del cliente o del técnico, guarda una copia en `partes_trabajo.papel_congelado`, en la misma escritura que la huella:
  nombre y NIF del cliente; nombre, NIF, dirección y teléfono de la empresa; y las dos zonas horarias (la de pintar y la de lo escrito a mano).
- En las revisiones va junto a la copia de SCRUM-2198ai (aparatos y nº de autorización): la primera firma guarda las dos.
- Con copia, mandan esos datos en el PDF (también el que va por WhatsApp), en la ficha del parte y en las dos listas de la oficina.
- La segunda firma no la toca. Los partes firmados antes siguen leyendo las fichas: no se rellenan.
- Nombre y NIF se leen juntos y son los de la huella: si la ficha cambia entre leer y firmar, no se mezclan dos clientes.

La columna la crea `docs/sql/despliegue/0009-scrum-1762ar-papel-congelado.sql`, ya en `main` y aplicado en staging y en producción (lo dice quien coordina).

**Lista de datos personales (scrum497):** pasa de 102 a 103. La lista solo veía columnas de texto y ésta es `Json`, así que se declara una a
una en `JSON_CON_DATO_PERSONAL`. Queda SIN decidir si la copia se conserva o se tapa al dar de baja la empresa o suprimir al cliente.

**Límites**
- El logo no va en la copia: sale el de hoy, con el tamaño del día de la firma.
- Si las dos primeras firmas llegan a la vez y la ficha cambia en medio, vale la última que escribe, con copia y huella del mismo cliente.
- La factura que se hace desde el parte sigue usando la ficha del día. No se ha tocado.
- No visto en yaqu.app.

En `scrum2187` cambian tres mutaciones de su catálogo, no una comprobación. Con Postgres, aparte: `tests/scrum1762ar-postgres.test.mjs`.

Mutaciones: catálogo → tests/scrum1762ar-el-parte-firmado-no-cambia.test.mjs

## 28-dic-2026 · SCRUM-1762bp · Lo escrito no se pierde si falla el guardado, y el doble clic en «Agendar» no abre otro trabajo

**Medido contra:** `origin/main` = `0bb6c708a1e5c2f2ada1e64494c54fffdbe5a473` · 2026-12-28T20:04:00Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762bp-lo-escrito-no-se-pierde.test.mjs`

Medido en navegador con el panel entero, datos inventados y la red simulada, a 390 y a 1280, antes y ahora:

| Qué | Antes | Ahora |
|---|---|---|
| Ficha: falla el guardado de la dirección, el nombre o la tarea mientras se vuelve a escribir en ese campo | vuelve el valor viejo a mitad de tecleo y se guarda un trozo | sigue lo escrito, sale el aviso de siempre y al salir se guarda entero |
| Ficha: falla la tarea mientras se escribe la dirección | se pierde el texto; al guardar la dirección, también el aviso | se quedan los dos; al volver a la tarea y salir, se reintenta |
| Lista: doble clic en «Agendar» o en «Cancelar» de su ventana | el segundo abre el trabajo de debajo (con «Agendar», visto solo a 1280) | no hace nada; el clic siguiente responde |

En las notas internas, lo que se escribía mientras se guardaban se daba por guardado y no se mandaba: ahora también se guarda al salir. Sin seguir escribiendo,
un fallo deja el campo con el valor guardado, igual que antes (lo exige SCRUM-1895). Sin textos nuevos.

**Límites:** mientras quede un campo sin guardar, la ficha no se vuelve a pintar por otros cambios que no sean cobrar o facturar; esos sí la pintan y se llevan lo escrito.
Lo no guardado se pierde al salir de la ficha. No visto en yaqu.app ni en un iPhone.

Mutaciones: catálogo → tests/scrum1762bp-lo-escrito-no-se-pierde.test.mjs

# SCRUM-1762bq · El albarán nuevo guarda el lugar y la fecha de entrega, y no manda a firmar líneas sin enseñarlas

**Medido contra:** `origin/main` = `4adebf42dcb07b0858392382bba715039367cade` · 2026-12-29T21:24:07Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762bq-albaran-lugar-y-fecha.test.mjs`

Medido con el servidor de verdad y Postgres desechable, datos inventados y sin red, a 390 y a 1280, antes y ahora:

| Qué | Antes | Ahora |
|---|---|---|
| Alta con lugar y fecha de entrega, «Crear albarán» | la fila los guarda vacíos y el PDF no los trae | los dos en la fila y en el PDF |
| Lo mismo, «Entregar y enviar a firmar» | igual, y además ya emitido | los dos en la fila y en el PDF |
| «Hacer albarán con este parte» y «Entregar y enviar a firmar», sin escribir líneas | se corta diciendo que no hay líneas | crea el borrador y lo abre con las líneas del parte a la vista; ni emite ni envía |

**Lugar y fecha.** El servidor los aceptaba desde SCRUM-424; la hoja no los mandaba. Los dos botones leen ahora la hoja por el mismo sitio,
y la prueba rellena todos los campos que se pintan sin nombrarlos: uno nuevo que no salga en el alta la tumba.

**Con un parte.** Las líneas las pone el servidor al crear, así que en la hoja no se han visto. Sin líneas escritas, ese botón hace lo mismo
que «Crear albarán»: borrador, y su hoja de siempre. Desde ahí se guarda, y la ficha ofrece «Emitir albarán». No sale la confirmación, que
promete un envío que no se hace. Con líneas escritas por el profesional, se entrega y se firma de un toque como antes. Vale también para el
alta normal cuando el último parte está firmado (SCRUM-1740): es la misma hoja. Leer el parte en la hoja se descartó: con `lineas` en el
cuerpo el servidor no copia las suyas, y en el alta normal el albarán no quedaría atado a su parte. Sin textos nuevos.

**Otras puertas:** el alta sale de un solo sitio. Editar (`PATCH`) ya mandaba los dos campos; duplicar deja la fecha vacía a propósito; sin
red solo se encolan firmas, no altas.

**Límites**
- La cabecera del PDF sigue diciendo «Entrega/ejecución» con el día en que se creó el albarán (`Albaran.fecha`), aunque debajo ponga otra
  «Fecha de entrega». Es del servidor: no se ha tocado.
- Si el alta se queda sin respuesta, se cambia el lugar o la fecha y se reintenta, el servidor devuelve el primer albarán con los de antes:
  su comparación no los mira. Tampoco se ha tocado.
- Los albaranes ya creados no se rellenan. No visto en yaqu.app.

Mutaciones: catálogo → tests/scrum1762bq-albaran-lugar-y-fecha.test.mjs

# SCRUM-1762br · Tres molestias del primer día: el logo, el desplazamiento y la palabra «cotización»

**Medido contra:** `origin/main` = `4adebf42dcb07b0858392382bba715039367cade` · 2026-12-30T07:47:16Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762br-primer-dia.test.mjs`

Medido en Chromium con el panel entero, datos inventados y la red simulada, a 390 y a 1280, antes y ahora:

| Qué | Antes | Ahora |
|---|---|---|
| «Añade tu logo», en Inicio | Configuración abierta por Empresa, sin «Subir logo» a la vista | abierta por Marca, con «Subir logo» a la vista |
| De Trabajos, bajado a 1500 px, a Clientes por el menú | se entra a 363 px (390) o a 2 px (1280) | se entra arriba, a 0 |
| «Atrás» de Clientes a Trabajos | vuelve a 1500 px; a 390 y con el menú, a 1112 | igual |
| Inicio, empresa española | «Cotización #…», «Sin cotizaciones aceptadas aún» | «Presupuesto #…», «Sin presupuestos aceptados aún» |
| Inicio, empresa mexicana | «Cotización» | igual |
| Informes | «Funnel de conversión · …» | «Del envío al cobro · …» |

Una pantalla nueva empieza arriba; repintar la misma, tras una acción, no mueve a nadie. «Atrás» no se toca: lo repone el navegador.

**Textos:** los siete de `docs/microcopy/2026-12-30-SCRUM-1762-primer-dia.md`, firmados (SCRUM-1762 c.25437).

**Queda fuera**
- Trabajos sigue abriendo en «Por hacer» aunque esté a 0 y haya trabajos en curso: `scrum2010g` ③ exige justo eso y no se cambia una prueba de `main` sin permiso.
- El asistente de inicio, la guía y Clientes siguen diciendo «cotización»: son ficheros de J3 y J2. «Trial gratuito» lo exige `scrum1623`.
- «Configura cómo cobras» y «Enlace de reseñas de Google» también llevan a Empresa, y sus campos están en otras pestañas.
- «Atrás» desde una ficha corta a una lista larga ya no devolvía al sitio (de 1500 px a 240, o a 0). Sigue igual.

No visto en yaqu.app ni en un móvil de verdad.

Mutaciones: catálogo → tests/scrum1762br-primer-dia.test.mjs

# SCRUM-1762bt · Lo que faltaba del primer día: dos pasos del Inicio y siete frases con «cotización»

**Medido contra:** `origin/main` = `4adebf42dcb07b0858392382bba715039367cade` · 2026-12-30T08:02:40Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762bt-la-palabra-que-faltaba.test.mjs`

Sigue a SCRUM-1762br. Medido en Chromium con el panel entero, datos inventados y la red simulada, a 390 y a 1280, antes y ahora:

| Qué | Antes | Ahora |
|---|---|---|
| «Configura cómo cobras», en Inicio | Configuración abierta por Empresa, sin el IBAN a la vista | abierta por Cobros, con el IBAN a la vista |
| «Enlace de reseñas de Google», en Inicio | abierta por Empresa, sin su campo a la vista | abierta por Avisos, con su campo a la vista |
| Informes, empresa española | «Qué servicios cotizas más…» · «Veces cotizado» | «Qué servicios presupuestas más…» · «Veces presupuestado» |
| Presupuesto rápido, Productos y ficha del presupuesto, empresa española | «cotizar», «una cotización» | «el presupuesto», «un presupuesto» |
| Lo mismo, empresa mexicana | «cotización» | igual |

Sin saber el país se dice lo de hoy.

**Textos:** los siete de `docs/microcopy/2026-12-30-SCRUM-1762-la-palabra-que-faltaba.md`, firmados (SCRUM-1762 c.25439).

**Medido y no construido: la copia firmada del albarán que no sale por el tope diario**
- La firma en remoto manda la copia al cliente (`albaranPublic.routes.ts`) y tira el resultado. Si topó con el máximo de mensajes al día, el profesional no se entera.
- El fallo sí queda guardado en `whatsapp_messages` (`failed`, `customer_daily_cap`, con el albarán). No hace falta tocar el esquema. No se reintenta solo.
- Hoy solo se ve como «No entregado», sin motivo, en la pestaña WhatsApp del cliente.
- Propuesta: que el detalle del albarán devuelva cómo acabó la última copia y su ficha lo avise hasta que una salga.

**Queda fuera**
- «Enviadas, Aceptadas, Facturadas, Cobradas» siguen en femenino: `scrum601` cuenta «Facturadas» y cae al cambiarla (174 → 173). Cambiar solo las otras tres dejaría la lista a medias.
- La tabla de Informes que solo ve el dueño de la plataforma sigue en femenino y en inglés («Quotes», «Con aceptada»).
- No visto en yaqu.app ni en un móvil de verdad.

Mutaciones: catálogo → tests/scrum1762bt-la-palabra-que-faltaba.test.mjs

# SCRUM-1762bu · La ficha del albarán dice que la copia firmada no le llegó al cliente

**Medido contra:** `origin/main` = `4adebf42dcb07b0858392382bba715039367cade` · 2026-12-30T08:28:18Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762bu-la-copia-que-no-llego.test.mjs`

Cuando el cliente firma en remoto, YaQu le manda su copia sola. Si no salía, el profesional no se enteraba. Ahora `GET /admin/albaranes/:id` lee
`whatsapp_messages` y devuelve `copiaFirmada`, y la ficha del albarán firmado lo dice:

| Cómo acabó la copia | Qué dice la ficha |
|---|---|
| Alguna salió, aunque un reenvío posterior fallara | nada |
| No salió: máximo de mensajes al cliente ese día | que no le llegó, y por qué |
| No salió por otro motivo | el recordatorio de SCRUM-1460 |
| No salió y el cliente ya no puede recibir WhatsApp | el texto del PDF de SCRUM-1460 |
| No hay fila (cliente sin teléfono) o el envío está en marcha | lo de siempre |
| No se pudo leer | que no se ha podido comprobar |

El operario lo ve igual que el jefe: ya tiene el botón de enviar la copia. No cambia el tope, no hay envíos nuevos ni reintentos, ni cambios de esquema.

**Textos:** el del máximo, firmado (SCRUM-1762 c.25439). «No hemos podido comprobar…», firmado (c.25441):
`docs/microcopy/2026-12-30-SCRUM-1762-no-se-sabe-de-la-copia.md`.

**Límites**
- Si al preparar el envío no se puede subir el PDF a WhatsApp, no queda fila: la ficha no lo sabe.
- Un reenvío del que WhatsApp no contesta no queda atado al albarán: el aviso del fallo anterior sigue.
- Solo se ve al abrir la ficha; la lista de Albaranes no lleva marca.
- No visto en yaqu.app, ni contra una base de datos real.

Mutaciones: catálogo → tests/scrum1762bu-la-copia-que-no-llego.test.mjs
# SCRUM-1762bs · El papel del albarán dice una sola fecha de entrega, quien firma ve la misma, y el alta repetida mira todo lo escrito

**Medido contra:** `origin/main` = `0ecf310c99e7a5719733983ec60c542e15bea182` · 2026-12-30T08:00:54Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762bs-una-sola-fecha-de-entrega.test.mjs`

Medido con la ruta y el PDF de verdad y Postgres desechable, datos inventados: entregado el 30-nov, albarán creado el 2-dic.

| Qué | Antes | Ahora |
|---|---|---|
| Cabecera del PDF, con fecha de entrega escrita | «Entrega/ejecución: 02/12/2026», y debajo «Fecha de entrega: 30/11/2026» | las dos dicen 30/11/2026 |
| Cabecera sin fecha de entrega escrita | la del albarán | igual |
| Albarán ya firmado que se vuelve a generar | como se firmó | igual |
| Hoja de firma en obra (390 y 1280), con red y sin ella | quien firma lee 2/12/2026 | lee 30/11/2026, lo mismo que dirá el papel |
| Alta sin respuesta, se cambia el lugar, la fecha, el texto de cabecera u «ocultar precios» y se reintenta | 200 y el primer albarán: lo nuevo se pierde sin avisar | 409, como con las notas o las líneas, y dice qué cambió |
| El mismo reintento sin cambios | 200 y su albarán | igual |

**Lo firmado no cambia.** El PDF firmado se guarda, pero se rehace si falta en disco, y la copia sin precios del operario se rehace siempre.
Por eso el sobre de la firma lleva desde hoy una marca (`papelConUnaFechaDeEntrega`, fuera del hash), igual que con la línea de IVA. Sin ella,
la cabecera sale como salía. No se rellena en los firmados antes. Sin textos nuevos: el del 409 es el ya aprobado.

**Alta repetida.** Esos cuatro campos sólo se comparan si viajan: la hoja no manda el que no ha podido leer, y eso no es cambiarlo.

**Dónde se ve:** en el PDF del albarán y en «Firmar aquí mismo», sobre las líneas. La página donde firma el cliente no enseña ninguna fecha de entrega.

**Medido y NO tocado (facturación):** la recapitulativa agrupa por mes con `Albaran.fecha`, no con `fechaEntrega`
(`groupByRotura`, `albaran.service.ts`). El mismo albarán de arriba cae en diciembre de 2026, no en noviembre. De ahí salen también el plazo de la
bandeja de pendientes y la fecha que se escribe en el concepto de la factura.

**Límites**
- Las listas de albaranes siguen enseñando `Albaran.fecha`: van con la decisión del mes de la recapitulativa.
- Sin fecha de entrega escrita, la hoja de firma dice `fecha` en la zona del móvil y el papel en la del negocio, como antes.
- No visto en yaqu.app.

Mutaciones: catálogo → tests/scrum1762bs-una-sola-fecha-de-entrega.test.mjs

# SCRUM-1762bw · Al abrir la firma se ve qué se firma, sin bajar

**Medido contra:** `origin/main` = `b4639e7f388a2a891b60c2daaaff8624da3ac2f6` · 2026-12-30T09:20:27Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762bw-ver-lo-que-se-firma.test.mjs`

Banco y antes/después: `docs/master/evidencias/SCRUM-1762/capturas-firma-a-la-vista.mjs`.

La hoja «Firma del cliente» se abría con el nombre y las seis calidades delante, y lo que se firma detrás. Medido en navegador con las fichas de
verdad y datos inventados, al abrir y sin tocar nada:

| Líneas que se ven al abrir, antes → ahora | 390×844 | 390×667 | 1280×800 |
|---|---|---|---|
| Albarán de 2 | 0 → 2 | 0 → 2 | 0 → 2 |
| Albarán de 30 | 0 → 4 | 0 → 3 | 0 → 5 |
| Parte de 2, cliente y técnico | 0 → 2 | 0 → 2 | 0 → 2 |
| Parte de 30, cliente y técnico | 0 → 3 | 0 → 2 | 0 → 3 |

- **Lo que se firma, lo primero:** cliente, día, lugar y líneas. Antes, en la del cliente, ni eso se leía.
- **Si no cabe,** enseña el principio y «Ver todo lo que se firma (26 más)», que lo abre entero. Se mide en cada móvil; no es un número fijo.
- **Las seis calidades,** de dos en dos: 163 px en vez de 274.
- **La ayuda del nombre,** debajo de su casilla. **«Pide al cliente que firme…»,** al final, encima del recuadro. Los textos son los mismos.
- **Al empezar el trazo** la hoja vuelve arriba: sigue delante lo que se firma.

No cambia qué se guarda, qué se sella ni qué hace falta para confirmar: el envío de cada caso es igual que antes. Sin precios.

**Texto firmado** (SCRUM-1762 comentario 25444): `docs/microcopy/2026-12-30-SCRUM-1762-ver-todo-lo-que-se-firma.md`.

**Límites**
- La casilla del nombre se ve al abrir a 390×844 y a 1280. A 390×667, solo en el albarán corto: en el de 30 y en el parte hay que bajar para escribirlo, y
  antes estaba a la vista. «Falta el nombre de quien firma.» sigue diciéndolo encima de los botones.
- En el parte, lo primero que se recoge son sus datos (salida, notas, los puntos «mal» de la lista): los cuenta y los abre el mismo botón.
- Confirmar no obliga a abrirlo entero.
- El teclado se imitó de dos formas (tapando y encogiendo 300 px); no se vio en un móvil de verdad ni en yaqu.app. Solo Chromium.

Mutaciones: catálogo → tests/scrum1762bw-ver-lo-que-se-firma.test.mjs
# SCRUM-1762bx · «Atrás» deja la página donde estaba aunque la lista tarde, el campo al que lleva Inicio queda a la vista, y las horas van con coma

**Medido contra:** `origin/main` = `b4639e7f388a2a891b60c2daaaff8624da3ac2f6` · 2026-12-30T09:41:01Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762bx-atras-vuelve-al-sitio.test.mjs`

**La causa, medida en Edge.** El navegador recoloca la página antes de avisar del cambio de dirección, cuando aún se ve la pantalla que se deja, y no
lo vuelve a intentar: el sitio se recorta a lo que mide esa pantalla (Clientes a 1280: ficha de 695 px, vuelve a 695). Encima lo hace con
animación, por `scroll-behavior: smooth`: si la lista tarda, la animación se acaba antes y se queda arriba.

Ahora `vueltaAlSitio.js` apunta el sitio al salir y lo repone cada vez que la página cambia de alto. Se suelta en cuanto se toca algo, otra pieza
mueve la página o se va a otra pantalla. Dónde se queda, dejando la lista a 600 y a 1.800 px (70 filas; el servidor tarda 0, 300 y 1.500 ms):

| Lista | 390, antes: 0 · 300 · 1.500 ms | 1280, antes: 0 · 300 · 1.500 ms | Ahora, las dos anchuras y los tres tiempos |
|---|---|---|---|
| Trabajos | 240/240 · 0/0 · 0/0 | 0/0 · 0/0 · 0/0 | 600/1800 |
| Clientes | 600/1218 · 600/1218 · 361/361 | 600/695 · 600/695 · 0/0 | 600/1800 |
| Presupuestos | 600/1502 · 600/1502 · 316/316 | 600/1173 · 600/1173 · 0/0 | 600/1800 |
| Albaranes | 282/282 · 0/0 · 0/0 | 8/8 · 0/0 · 0/0 | 600/1800 |
| Facturas | 600/639 · 600/639 · 248/248 | 179/179 · 0/0 · 0/0 | 600/1800 |
| Partes por valorar | 600/1264 · 0/0 · 0/0 | 600/928 · 0/0 · 0/0 | 600/1800 |

| Qué más | Antes | Ahora |
|---|---|---|
| La lista ha encogido a 8 filas y ya no llega | arriba, o donde cayera | en su final |
| Inicio a 500 → Plantillas → «Atrás» (1.500 ms) | 0 | 500 |
| Trabajos dos veces en el historial, a 700 y a 1.500 | 0 o 240 | cada una en su sitio |
| Navegador sin `navigation` (iPhone antiguos), los mismos 72 casos | — | iguales |
| «Ir» de «Configura cómo cobras», a 390: arriba del campo, con pantalla de 844 | 1148, fuera | 388, a la vista y sin teclado |
| «Ir» de «Enlace de reseñas», a 390 | 1129, fuera | 387, a la vista y sin teclado |
| Tiempo de respuesta, en Informes y en Inicio | 6.9 h | 6,9 h |

El campo quedaba fuera porque «Tu cuenta, lista para cobrar» llega después y se pone encima. Lo sujeta la misma pieza. Sin textos nuevos.

**Queda fuera**
- Las migas y el menú abren pantalla nueva, desde arriba (SCRUM-1762br): no son «Atrás».
- Pasaba ya antes: con varios «Atrás» muy seguidos, la ficha de en medio se comprueba en el servidor y se pinta al llegar, encima de la lista
  (la dirección dice Trabajos y se ve «Trabajo»). Es `abrirFichaDesdeHash`, en `app.js`.
- Tras recargar no se recuerda el sitio de las pantallas anteriores: vuelve como antes. Sin `navigation`, «Adelante» tampoco.
- No visto en yaqu.app, ni en un móvil de verdad, ni en Safari.

Mutaciones: catálogo → tests/scrum1762bx-atras-vuelve-al-sitio.test.mjs

# SCRUM-1762by · La ficha que llega tarde ya no se pinta encima de la pantalla en la que estás

**Medido contra:** `origin/main` = `b4639e7f388a2a891b60c2daaaff8624da3ac2f6` · 2026-12-30T10:22:00Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762by-la-ficha-que-llega-tarde.test.mjs`

Va encima de SCRUM-1762bx. Al volver a una ficha, el router pregunta antes al servidor si existe. Si la respuesta llegaba cuando ya se estaba en otra pantalla, pintaba igual.
Medido en Edge con las siete fichas, a 390 y a 1280 y con el servidor tardando 400 ms (28 casos):

| Qué | Antes | Ahora |
|---|---|---|
| Dos «Atrás» seguidos, con la ficha en medio | la dirección dice la lista y se ve la ficha, en las siete | la lista |
| «Atrás» y «Adelante» | la dirección dice Plantillas y se ve la ficha, en las siete | Plantillas |
| La ficha que se dejó responde que no existe | te llevaba a su lista, con su aviso, y cambiaba la dirección | nada |
| Dos fichas del mismo tipo, y la primera llega la última | se quedaba la primera | se queda la segunda |
| La misma ficha pedida dos veces | se pintaba dos veces | se pinta una |

El router cuenta las pantallas pedidas y solo pinta la última. No compara la dirección, como `pantallaDeAhora`: con la misma ficha pedida dos
veces es la misma, y la segunda respuesta repintaría encima de lo que ya se esté escribiendo. Sin textos nuevos.

**Repasado en `app.js`:** es la única apertura que espera al servidor antes de pintar. El arranque lee la dirección después de esperar, y el
repintado del Inicio al volver la red ya comprueba que se siga en Inicio.

**Queda fuera**
- `parteDetailView.js` (S4): al abrir un parte desde su lista y dar «Atrás» antes de que cargue, se pinta sobre «Partes por valorar». Pasa a 390
  y a 1280, antes y ahora. Las otras seis fichas, en ese mismo caso, no.
- No visto en yaqu.app ni en un móvil de verdad.

Mutaciones: catálogo → tests/scrum1762by-la-ficha-que-llega-tarde.test.mjs

# SCRUM-1762ca · El parte que llega tarde no se pinta encima, y lo que no se ha guardado se dice aunque te hayas ido

**Medido contra:** `origin/main` = `b667791ad2cff50edc7ff5a812a3a8bb0da42740` · 2026-12-30T11:00:00Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762ca-el-parte-que-llega-tarde.test.mjs`
A9: comprobación → `tests/scrum1762ca-la-lista-que-no-sube.test.mjs`

Va encima de SCRUM-1762by. La ficha del parte era la única que, al abrirse, no quitaba la pantalla de antes ni miraba al acabar de cargar si se
seguía en ella. Medido en Edge a 390 y a 1280, con la respuesta a 900 ms:

| Qué | Antes | Ahora |
|---|---|---|
| Abrir un parte y «Atrás» antes de que cargue | el título dice «Partes por valorar» y se ve el parte | la lista |
| Lo mismo, y lo que llega es un 500 o un 404 | «No se ha podido cargar el parte» encima de la lista | la lista, sin aviso |
| Mientras carga | se sigue viendo la lista, con el título del parte | las tarjetas grises de carga de las demás pantallas |
| Cambiar un campo, salir, y que no se guarde | nada lo dice | el mismo texto de siempre, en el aviso flotante |

Lo pintado lleva de qué parte es (`data-ficha`, como las otras fichas). Volver a pintar el parte que se está viendo no vacía nada: sigue
recogiendo lo que haya a medio escribir.

**Las demás esperas de la ficha** (con prueba, sin navegador): campos, líneas (corregir, añadir, quitar y la que esperaba su turno), puntos de
«Qué hay que hacer», tiempo, dictado, fotos, WhatsApp, firma y la lista de comprobación. Fuera de la ficha ninguna pinta ni te mueve; la que no se ha
guardado lo dice con el texto que ya tenía. Y lo de un parte ya no cae en otro que se haya abierto entretanto: pasaba con el tiempo, con lo dictado y
con los avisos de las líneas. Lo que sí se guardó, y los reintentos que nadie ha pedido, no avisan. Sin textos nuevos.

Volver a pintar con el parte ya leído no abre nada: si en el hueco ya no hay un parte, no se toca. Ninguna pantalla abre un parte así.

**Queda fuera**
- «Emitir factura» no se toca: es camino de emisión (reglas 38 y 40). Te sigue llevando a la factura aunque te hayas ido del parte.
- No visto en yaqu.app ni en un móvil de verdad.

Mutaciones: catálogo → tests/scrum1762ca-el-parte-que-llega-tarde.test.mjs
Mutaciones: catálogo → tests/scrum1762ca-la-lista-que-no-sube.test.mjs

# SCRUM-1762cb · «Ir» a «Añade tu logo» enseña el botón de subirlo

**Medido contra:** `origin/main` = `b667791ad2cff50edc7ff5a812a3a8bb0da42740` · 2026-12-30T11:17:00Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762cb-ir-al-logo.test.mjs`

El logo guarda su valor en un campo oculto, y a algo oculto no se puede llevar la vista: «Ir» abría Marca y se quedaba arriba. Medido en Edge,
con la tarjeta que llega después por encima:

| Paso de la lista del Inicio | Ancho | Antes | Ahora |
|---|---|---|---|
| Añade tu logo | 390 | «Subir logo» a 1.084 px, fuera de la vista | a la vista, a 395 |
| Añade tu logo | 1280 | abajo del todo, a 716 de 800 | centrado, a 372 |
| Configura cómo cobras · Enlace de reseñas | los dos | a la vista | igual |

Son los tres pasos que van a un campo, y solo el del logo está oculto. La prueba lee la lista de verdad: un paso nuevo con el campo oculto cae.
`settingsView.js` no se toca.

**Queda fuera**
- «Importe total: 219.64.» en Informes, sin € y con punto: el texto lo escribe el servidor (`librosAeat.ts`), va también en el CSV del libro y lo
  fijan dos pruebas (`scrum426-libro-recibidas` y `scrum1040-pantalla-facturas-recibidas`). Se queda como está.
- No visto en yaqu.app ni en un móvil de verdad.

Mutaciones: catálogo → tests/scrum1762cb-ir-al-logo.test.mjs

# SCRUM-1762cc · El aviso de un campo del parte que no se guarda, pegado a su campo

**Medido contra:** `origin/main` = `6a851002bce8d969700a652a8310f636b9ff685f` · 2026-12-30T12:35:10Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762cc-el-aviso-pegado-a-su-campo.test.mjs`

El aviso se colgaba al final del apartado, y en «Obra y referencia» hay dos campos: a 390 el de «Dirección de la obra» salía debajo de «REF».
Medido en Edge, haciendo fallar uno a uno los nueve campos del parte a 390, 600 y 1280:

| Campo que no se guarda | Ancho | Antes | Ahora |
|---|---|---|---|
| Dirección de la obra | 390 | a 84 px, debajo de REF | a 10 px, entre su casilla y REF |
| Dirección de la obra · REF | 600 y 1280 | los dos en el mismo sitio, a todo lo ancho bajo la fila | cada uno en su columna, debajo del suyo |
| REF · técnicos · notas | 390 | debajo del suyo | igual (a 10 px en vez de a 8) |
| Tipo · entrada · salida · desplazamientos · kilómetros | los tres | debajo del suyo; los que van de dos en dos, con su nombre | igual |

Con dos campos por fila el aviso no mueve al vecino. Mismo texto. Albarán y trabajo no avisan así: sus hojas tienen un solo aviso arriba, no uno por campo.

**Queda fuera**
- La caja de elegir entre dos versiones de un dato sigue al final del apartado: ya dice de qué campo es.
- No visto en yaqu.app ni en un móvil de verdad.

Mutaciones: catálogo → tests/scrum1762cc-el-aviso-pegado-a-su-campo.test.mjs

# SCRUM-1762cd · El texto de una foto y un tiempo corregido que no se guardan no se pierden, y «Parar» se dice aunque te hayas ido

**Medido contra:** `origin/main` = `6a851002bce8d969700a652a8310f636b9ff685f` · 2026-12-30T13:12:44Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762cd-lo-escrito-no-se-pierde.test.mjs`

Medido en Edge a 390 y a 1280, con el guardado fallando:

| Qué | Antes | Ahora |
|---|---|---|
| Texto de una foto que no se guarda | vuelve el de antes, y hay que escribirlo otra vez | se queda, con el aviso pegado a esa foto |
| Salir otra vez de esa casilla sin tocarla | nada | se intenta de nuevo; el aviso se quita cuando entra |
| Corregir un tiempo, que falle, y recargar o salir | no queda nada | sus casillas abiertas con lo escrito, y el aviso |
| Teclear «11:30» en un tiempo | se manda 11:00 y lo demás se tira | se manda 11:00 y detrás 11:30 |
| «Parar» sin red y salir enseguida | nada lo dice | «Parado a las … Se subirá cuando vuelva la conexión.», en el aviso flotante |

**Fotos.** Si YaQu lo rechaza (parte firmado, foto que ya no está), como hasta ahora. Subir o quitar otra foto, o repintar el parte, no se lleva lo escrito.
Vive en la página, no en el móvil: al recargar se pierde.

**Tiempo corregido.** Va en la copia de lo escrito que ya había (`yaqu_parte_escrito_`), en una clave nueva (`tiempos`): misma cuenta, mismo parte, siete días
y se borra igual. Lo que ya hubiera guardado se lee como antes. No se manda solo: se manda al salir de la casilla. Corregir dice cómo tiene que quedar un
tiempo que ya existe, así que al releer el parte se sabe sin duda si llegó: entonces el borrador se borra. Si el parte se firmó antes, sale en la caja de
lo que no se guardó. Sin textos nuevos.

**Queda fuera**
- El tiempo A MANO que falla: al volver no queda nada, como hasta ahora. Es un tiempo nuevo y el parte no dice quién lo apuntó ni con qué clave: si aparece uno
  igual no se sabe si es ese o el de un compañero. Pendiente de decisión.
- No visto en yaqu.app ni en un móvil de verdad.

Mutaciones: catálogo → tests/scrum1762cd-lo-escrito-no-se-pierde.test.mjs

# SCRUM-1762ce · Al corregir un tiempo se guarda la hora entera, y el botón que se pulsa detrás hace lo suyo

**Medido contra:** `origin/main` = `aeaaa893eea73dd29b9833c49df8d3a0b7777e74` · 2026-12-30T14:44:53Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1762ce-la-hora-entera.test.mjs`

Medido en Edge a 390 y a 1280, tecleando cifra a cifra y con YaQu contestando entre 20 y 700 ms:

| Qué | Antes | Ahora |
|---|---|---|
| Teclear «11:45» en el fin | sale 11:00 con el «11»; si YaQu contesta pronto, el editor se cierra y se queda 11:00 o 11:04 | sale una vez, 11:45, y no se cierra mientras se escribe |
| Escribir la hora y pulsar «Seguir trabajando», «Quitar», «Añadir» o «Parar» | sale el cambio y el botón no hace nada | sale el cambio y después lo del botón, una vez |
| Lo mismo, y que el cambio falle | se dice, y el botón no hace nada | el botón hace lo suyo, se dice y lo escrito sigue en su casilla |
| Escribir en «Añadir tiempo a mano» mientras viaja otro cambio | se vacía y se cierra | sigue como estaba |
| «Parar» con ese cambio colgado | el paro se guardaba y se mandaba al acabar la espera; si se cerraba YaQu, se perdía | queda en el móvil al tocarlo, con esa hora; sube detrás del cambio, una vez |
| Una hora que no se guardó, borrarla y salir | se volvía a mandar | no se manda nada y se ve la que tiene YaQu |
| Salir o pulsar un botón mientras el cambio viaja | salía dos veces | se espera al que ya va |
| Un botón que falla detrás de un cambio que entra | nada lo dice | queda el aviso |

**Las dos causas.** La casilla avisa con la primera cifra que ya hace una hora, eso se mandaba, y la respuesta pintaba la sección de nuevo. Y el botón se tiraba
si había un cambio en marcha; con respuestas muy rápidas, además, la sección se repintaba entre apretar y soltar y el toque caía en el vacío.

**Cuándo sale ahora.** Al salir de la casilla, al pulsar un botón del tiempo, al dejar la app, o a los dos segundos de no tocarla (el selector de hora del móvil
puede no dejarla). Mientras tanto está en este móvil. Lo que haya que pintar espera a que se salga de la casilla o se levante el dedo.

**«Parar».** Hasta que YaQu contesta el tiempo corre: el botón se ve atenuado y no responde, y no se puede firmar, tampoco saliendo del parte y volviendo.
«Parado a las … Se subirá cuando vuelva la conexión.» sale solo cuando la red ha fallado, como antes; entonces sí se puede firmar, y la firma espera al paro.
Si YaQu no quiere esa hora se dice en la ficha que se esté viendo, y el paro queda en el móvil marcado como rechazado, igual que cuando lo sube la cola: así una
firma que ya esperaba no sube con el tiempo corriendo. Mientras lo lleva el botón, la cola no lo manda otra vez; y la firma que lo esperaba sube al acabar, detrás
de las que se estén subiendo (`colaDeFirmas.js`).

**Un botón que falla lo dice.** El repintado del cambio que había entrado antes borraba el aviso. Ahora se queda hasta que se pulsa otro botón del tiempo.

«Entrada» y «Salida» mandan cada cifra, pero no se repintan al guardar y la última gana: no pierden nada, y no se han tocado. Sin textos nuevos.

En el catálogo de `scrum1762cd` se han puesto al día los trozos de código que ya no están y se ha quitado uno, el de una espera que ya no existe. Ninguna
aserción cambia.

**Queda fuera**
- El tiempo A MANO que falla y se sale del parte: sigue pendiente de decisión (SCRUM-1762cd).
- «Añadir» a mano que no contesta y se repite tras salir puede apuntarse dos veces: es el punto anterior.
- Un lápiz abierto se cierra al contestar el cambio de otro tiempo.
- No visto en yaqu.app ni en un móvil de verdad.

Mutaciones: catálogo → tests/scrum1762ce-la-hora-entera.test.mjs

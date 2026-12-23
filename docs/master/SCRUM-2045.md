# SCRUM-2045 · FOTOS: elegirlas de la galería y que pesen poco

> **Nació como SCRUM-2041 por error:** el número estaba libre en git, pero en Jira ya era del equipo de Javier.
> Renumerado a SCRUM-2045 el 11-dic-2026. La rama y sus primeros commits conservan el 2041.

## SCRUM-2045 · Galería en todas las subidas de fotos y reducción antes de subir (S2) · rama `scrum-2041-fotos-galeria-y-peso`

**Medido contra:** `origin/main` = `c01c1d719e2c0f0d2ca31b62bda10abaa9d91011` · 2026-12-11T18:47:09Z (hora de GitHub)

**Skill UI:** cargada (yaqu-premium-ui), ANTES de tocar `public/`. 0 CSS, 0 tokens, 0 `style=` nuevos, 0 componentes,
0 textos nuevos: cambian dos atributos de dos plantillas, uno de un `createElement` y la función que prepara la foto.

A9: sin fallo que generalice — la primera pasada del banco de navegador murió esperando la pestaña «Fotos» visible
(es un panel oculto hasta que se pulsa su pestaña) DESPUÉS de subir y quitar su foto de prueba; se comprobó con
`GET /admin/partes/24/fotos` → `[]` antes de repetir: no quedó residuo en +qa.

### El encargo, con su localizador

- Encargo del orquestador a S2, 11-dic (noche), versión 1.11 (piloto). Petición del PILOTO-1 que trajo el fundador
  (panel, 18:28Z), literal: «1 ademas de sacar fotos con el movil elegirlas de la galeria […] 3 las fotos ocupan mucho
  apra nuestra base de datos? quizas cuadnos e suban que se conviertan en un formato que no ocupe nada».
- Número y rama libres al empezar: `git ls-remote --heads origin` sin `2041`, `git log --all --grep=SCRUM-2041` vacío.

### Lo que había en `main` (medido, no la premisa del encargo)

- **`capture="environment"`** en 3 inputs: el parte (`parteFotos.js`), la pestaña Fotos del trabajo (`parteFotos.js`)
  y el gasto corto del operario (`gastosDelTrabajo.js`). El de la foto del presupuesto (`parteFotos.js`, SCRUM-1981) ya
  NO lo llevaba. El alta de gastos del jefe (`expensesView.js`) tiene DOS inputs a propósito (SCRUM-1155): «Hacer foto»
  con `capture` y «Elegir foto» sin él: ya dejaba elegir de la galería.
- **«Se suben sin comprimir» era cierto solo en parte.** `fotoParaGuardar` (SCRUM-947) ya reducía a 2000 px la foto
  que NO cabía en la petición (más de ~1,1 MB); la que cabía se guardaba ENTERA, con sus 12-16 MP. Y el **albarán**
  (`albaranDetailView.js`) leía el fichero y lo mandaba tal cual: hasta 5 MB por foto en `Attachment.data`.

### Qué cambia

| fichero | cambio |
|---|---|
| `public/dashboard/js/expensesView.js` | `fotoParaGuardar(file, uso)`: tabla `FOTO_LADO_POR_USO = { ticket: 2000, obra: 1600 }`, JPEG a 0,8. Reduce al lado de su uso AUNQUE quepa; la pequeña (cabe y no pasa del lado) va tal cual; una «reducida» que pese más que la original no se manda. La HEIC pequeña que Chrome no abre sigue pasando (SCRUM-1425). Las dos llamadas del alta del jefe, `'ticket'`. |
| `public/dashboard/js/parteFotos.js` | sin `capture` en el parte y en la pestaña del trabajo; `dataUriDe` → `fotoParaGuardar(file, 'obra')`, sin el atajo «si no está, tal cual». |
| `public/dashboard/js/gastosDelTrabajo.js` | sin `capture` en el gasto corto del operario; `fotoParaGuardar(f, 'ticket')`. |
| `public/dashboard/js/albaranDetailView.js` | la foto pasa por `fotoParaGuardar(file, 'obra')` (antes: `FileReader` y tal cual); el `mime` sale del data-URI. El tope de 5 MB de antes de leer se queda; si no se puede preparar, «No se pudo subir la foto.» (texto que ya existía). |
| `tests/scrum2045-fotos-galeria-y-peso.test.mjs` | nuevo: AST (TypeScript) + banco. |
| `tests/scrum1938-fotos-del-parte.test.mjs`, `tests/scrum1898b-gastos-del-trabajo-front.test.mjs` | fijaban `capture="environment"` (la decisión de entonces); ahora fijan su AUSENCIA, citando la petición del piloto. No es relajar un guard: la aceptación cambió por orden del fundador. |
| `docs/master/evidencias/SCRUM-2045/banco-fotos-galeria-y-peso.mjs` | banco de navegador (antes/después) en yaqu.app +qa. |

**Textos nuevos: 0. Estados nuevos: 0.** Servidor, esquema, `Attachment` y camino de emisión: 0 líneas. Lo ya guardado
no se toca: la reducción solo actúa en el navegador, en las subidas nuevas.

**Decisiones, cada una con su porqué:**
- **Se quita `capture`** donde había un solo botón: Android e iOS ofrecen cámara O galería sin él. **No** se quita del
  «Hacer foto» del jefe: su gemelo «Elegir foto» ya da la galería; sin `capture` los dos botones harían lo mismo. El test
  ata esa excepción a que el gemelo exista en la misma plantilla.
- **JPEG, no WebP:** Safari no codifica WebP en un lienzo (`toDataURL('image/webp')` devuelve PNG, que pesa MÁS).
- **El ticket se queda en 2000 px** (prueba del gasto y lectura con IA, SCRUM-912): medido abajo.
- **Documento del cliente** (`customerDetailView.js`: boletín, plano; PDF o imagen, hasta 10 MB por `express.raw`):
  **no se reduce**. Es un documento, no una foto de obra: un plano a 1600 px pierde la letra pequeña. Ya dejaba elegir
  de la galería (sin `capture`).
- **Firma:** no es una subida de foto (PNG de un lienzo de 340×180 css): no se toca. **Logo de Ajustes:** su propia
  compresión a ≤512 px: no se toca (el encargo lo pide).

### Rojo primero

`tests/scrum2045-fotos-galeria-y-peso.test.mjs` sobre `origin/main`: **rojo** por las razones correctas — «hay capture»
(`gastosDelTrabajo.js · foto`, `parteFotos.js · data-parte-foto-fichero`, `parteFotos.js · data-trabajo-foto-fichero`),
«sube sin reducir» (`albaranDetailView.js · renderAlbaranDetailView`, `parteFotos.js · dataUriDe`), las llamadas sin
uso, sin tabla de lados. Los cuatro del banco necesitaban `dist/`; con él, y con el `expensesView.js` de `origin/main`
puesto en la rama (y devuelto después: `git diff --stat` = el de la rama), **4 rojos** («una foto de 16 MP que CABÍA se
mandaba tal cual», «la que NO cabía, a 2000 y no a 1600», la tabla, las llamadas) y **2 verdes a propósito** (la
pequeña no se toca; la que engordaría se queda): son la red de lo que NO debe cambiar.

El instrumento declara su población y lleva controles positivos: 100+ ficheros de `public/dashboard/js`, 9 inputs de
imagen comparados como CONJUNTO, el `capture` escrito en HTML del jefe visto, y tres fuentes sintéticas (capture en
HTML, capture a mano, `readAsDataURL` en una función) que tiene que ver.

### Verde, con su población

- `scrum2045` + vecinos (`scrum1938`, `1974`, `1981`, `1898b`, `1425`, `1038`, `1155`, `710b`, `748`): **129 tests ·
  127 pass · 0 fail · 2 skip** (gateados por base de datos).
- A mano, los que el pre-push no corre: `scrum836`, `411`, `262`, `414`, `419`, `1480f`, los cuatro `195`, `700`,
  `719`, `810`, `601`, `709`, `1294` → **16 ficheros, 177 tests · 177 pass · 0 fail · 0 skip**.
- **Tanda entera, primera pasada** (tras traer `main` = `78dee59b8`; build 0): **15.843 tests · 15.586 pass · 3 fail ·
  254 skip.** Los tres, uno a uno:
  - `scrum351` (topología de `node_modules`): 30 árboles DE OTRAS SESIONES con `node_modules` que no se resuelve
    (`C:/yaqu-wt/s5-11dic-h6-punta`, `.claude/worktrees/*`). Es la máquina, no la rama (trampa conocida de S2).
  - `scrum710b` (líneas base que comparten línea): era MI test, con `[['obra', 1600], ['ticket', 2000]]` en una línea.
    Arreglado el test: un par por línea.
  - `scrum748` (nadie convierte un desconocido en un estado concreto): era MI código,
    `FOTO_LADO_POR_USO[uso] || FOTO_LADO_POR_USO.ticket`. Arreglado el CÓDIGO, no el guard: un uso desconocido no se
    sube, con el aviso ya firmado; `scrum2045` lo fija con cuatro usos falsos (`undefined`, `''`, `'foto'`,
    `'toString'`).
- **Tanda entera, segunda pasada** (posterior al arreglo): ver «Tanda final» al pie.

### Los KB, antes y después (Chrome, con la función de verdad)

Seis fotos reales de móvil (Samsung SM-A528B 16 MP, Samsung SM-A600FN 10 MP, iPhone 6 8 MP), copiadas a un
temporal fuera del repo; el «antes» es el `expensesView.js` de `origin/main`, el «después» el de la rama.

| foto | píxeles | fichero | antes (main) | después · obra (1600) | después · ticket (2000) |
|---|---|---|---|---|---|
| A52 #1 | 4624×3468 | 6.884 KB | 771 KB · 2000 px | **540 KB** | 771 KB |
| A52 #2 | 4624×3468 | 5.219 KB | 160 KB · 2000 px | **108 KB** | 160 KB |
| A52 #3 | 4624×3468 | 3.718 KB | 150 KB · 2000 px | **105 KB** | 150 KB |
| A6 #1 | 4608×2240 | 6.390 KB | 310 KB · 2000 px | **204 KB** | 310 KB |
| A6 #2 | 4608×2240 | 2.600 KB | 90 KB · 2000 px | **64 KB** | 90 KB |
| iPhone 6 | 3264×2448 | 4.874 KB | 1.041 KB · 2000 px | **603 KB** | 1.041 KB |

El caso que hoy entra ENTERO (una foto de 12+ MP que pesa menos de ~1,1 MB; aquí, las de arriba re-codificadas a
resolución completa):

| foto | píxeles | fichero | antes (main) | después · obra | después · ticket |
|---|---|---|---|---|---|
| A52 #3 a q0,7 | 4624×3468 | 704 KB | **704 KB, entera** | **110 KB** | 159 KB |
| A6 #2 a q0,8 | 4608×2240 | 551 KB | **551 KB, entera** | **66 KB** | 94 KB |
| A52 #2 a q0,7 | 4624×3468 | 1.234 KB | 172 KB · 2000 px | **114 KB** | 172 KB |
| pequeña | 900×1200 | 87 KB | 87 KB | **87 KB, tal cual** | — |

**Albarán, antes:** la foto entera (A52 #3: 3.718 KB; las de más de 5 MB, rechazadas). **Después:** la columna «obra».

### Legibilidad de lo que es prueba

- **Ticket del gasto:** se queda en **2000 px**, la regla de SCRUM-947 que ya se aplicaba a todo ticket que no cabía:
  para las fotos grandes, el ticket guardado es el MISMO que hoy (tabla de arriba, columna ticket = antes). Lo nuevo
  es que el que cabía entero ahora también baja a 2000. Medido con un ticket sintético a escala de una foto de 16 MP
  (el ticket de 80 mm ocupa el 60 % del ancho; no había ninguna foto real de un ticket que se pudiera usar sin mirar
  fotos privadas): la mayúscula de 2 mm (NIF, base, cuota) mide **52 px** en el original, **22,5 px a 2000** y **18 px
  a 1600**. En el sintético las dos se leen; un ticket real (papel térmico desvaído, foto torcida o movida) tiene menos
  margen, y por eso no se baja a 1600 sin medirlo con tickets reales. Captura:
  `D:/MILLONARIO/cobroFlash/qa-capturas/2041/legibilidad-ticket-2000-vs-1600.png` (fuera del repo).
- **Documento del cliente:** no se reduce (arriba). **Firma:** no se toca.

### Verificación en navegador (yaqu.app, cuenta +qa, merchant 46; NUNCA la 47)

`docs/master/evidencias/SCRUM-2045/banco-fotos-galeria-y-peso.mjs <salida> 24 81 [--arbol <rama>]`: parte
PT-2026-016 (id 24, borrador) y trabajo 81, a **390 y 1280**, Chrome sin `--force-color-profile=srgb`. Solo escribe
`POST /admin/partes/24/fotos` y su `DELETE`; todo lo demás se aborta (salió 1: `POST /admin/entorno` al cargar). La foto
es de 16 MP generada en el propio navegador (grano, sin nada privado). Producción en `/health` = `c01c1d719`.

| | antes (producción) | después (la rama, 212 ficheros servidos) |
|---|---|---|
| input del parte · del trabajo (DOM ejecutado) | `capture="environment"` · `capture="environment"` | sin `capture` · sin `capture` (`accept="image/*"`) |
| foto elegida → viaja en el POST | 6.370 KB → 500 KB (2000×1500) | 6.370 KB → **322 KB (1600×1200)** |
| lo que sirve después `GET /admin/attachments/:id` | 500 KB, `image/jpeg`, 2000×1500 | **322 KB, `image/jpeg`, 1600×1200** |
| miniatura pintada · aviso · errores de página | 0→1 · ninguno · 0 | 0→1 · ninguno · 0 |
| foto de prueba quitada · residuo (`GET …/fotos`) | `ok` · `[]` | `ok` · `[]` |
| desborde a 390 / 1280 | no / no | no / no |

(La foto sintética es grano puro y comprime mal: 322 KB. Las reales dan 64-603 KB, tabla de arriba.)
Capturas y `medida.json`: `D:/MILLONARIO/cobroFlash/qa-capturas/2041/{antes,despues}/` (fuera del repo).

**Lo que NO se ha medido:** el menú que abre un móvil de verdad sin `capture` (Android: «Cámara / Archivos»; iOS:
«Fototeca / Hacer foto / Elegir archivo» — conducta de los sistemas, no medida aquí); el gasto corto del OPERARIO en
yaqu.app (`test-login` solo abre merchants: queda cubierto por el banco de `scrum1898b`); el albarán en yaqu.app
(cubierto por el AST: pasa por `fotoParaGuardar(…, 'obra')` y no lee el fichero por su cuenta).

### Para el orquestador (no hecho: piden firma o decisión)

1. **Rótulo de los botones** (regla 39): dicen «📷 Hacer foto» / «📷 Hacer foto del ticket» y ahora también dejan
   elegir de la galería. Propuesta, NO aplicada: «📷 Hacer o elegir foto» y «📷 Foto del ticket».
2. **El aviso de foto que no se abre dice «…haz una captura de pantalla del ticket»** también en el parte y el trabajo
   (ya pasaba antes de este ticket: es el texto de SCRUM-947 y `parteFotos` lo reutiliza). Pide texto firmado.
3. **Albarán:** el tope de 5 MB ANTES de leer rechaza la foto de un móvil de 16 MP (6,9 MB, medido) que ahora se
   podría reducir. No se ha tocado: quitarlo cambia cuándo sale un texto.

### Aceptación → dónde se ve

| aceptación (literal) | dónde se ve |
|---|---|
| GALERÍA: en cada sitio donde se sube una foto, el móvil deja elegir entre hacer la foto y cogerla de la galería | `tests/scrum2045-fotos-galeria-y-peso.test.mjs` («hay capture» + el censo de 9 inputs) · yaqu.app +qa, parte 24 y trabajo 81: input sin `capture` (tabla de arriba) |
| Recibos de gastos incluidos | gasto corto del operario sin `capture` (`scrum1898b` + `scrum2045`); el del jefe ya tenía «Elegir foto» |
| QUE PESEN POCO: lado mayor ~1600 px, JPEG ~0,8, canvas y toBlob, sin dependencias nuevas | `FOTO_LADO_POR_USO` + `scrum2045` (tabla y banco); 0 dependencias (canvas `toDataURL`, el de SCRUM-947) |
| Mide antes y después con fotos reales de 12 MP o más, en KB | tablas de este registro |
| No se toca la foto si ya es pequeña | `scrum2045` «la foto pequeña NO se toca» · tabla: 900×1200 → 87 KB tal cual |
| Lo ya guardado NO se recomprime | 0 líneas de servidor y de esquema (`git diff --stat`) |
| Pruebas: ¿reducir quita legibilidad? medido | «Legibilidad de lo que es prueba» (ticket a 2000, 22,5 px la mayúscula de 2 mm) |
| El logo de Ajustes no se toca | `settingsView.js` sin cambios; el test lo nombra como excepción |
| Rojo primero, vecinos, a mano, tanda entera, QA 390/1280 con +qa | «Rojo primero», «Verde» y «Tanda final» de este registro |

### Tanda final

Posterior al último cambio de código (build 0; `FORCE_COLOR` fuera; 4.670 MB libres y ninguna otra suite; TAP a un
fichero fuera del árbol): **15.844 tests · 15.589 pass · 1 fail · 254 skip.** El fallo es `scrum351`, el mismo de la
primera pasada: `node_modules` rotos en árboles de OTRAS sesiones, no la rama. De los saltos, uno toca fotos:
`scrum1938` «RUTAS…» (gateado por `LIBRO_PG_URL`, banco desechable).

## SCRUM-2045b · Los rótulos firmados y el tope del albarán (S4) · rama `scrum-2045-rotulos-y-tope-del-albaran`

**Medido contra:** `origin/main` = `1679e1d7add815ad196e114f395f147b54bb6505` · 2026-12-23T14:13:58Z (hora de GitHub)

**Skill UI:** cargada

A9: sin fallo que generalice — son los dos restos que este mismo registro dejó escritos el 11-dic.

**Lo que ya estaba en `main`** (PR #3670): elegir de la galería y reducir antes de subir, 1600 px la obra y 2000 px el ticket, JPEG 0,8.

**Lo que entra**

1. Los dos rótulos firmados en SCRUM-1656 c.23478. «📷 Hacer o elegir foto» en el parte, el trabajo y el presupuesto; «📷 Foto del ticket» en el gasto corto del operario. El alta de gastos del jefe no cambia: ya tiene sus dos botones. Ficha: `docs/microcopy/2026-12-23-SCRUM-2045-rotulos-de-foto.md`.
2. El albarán ya no mira el peso del fichero elegido: lo reduce y lo sube. Antes rechazaba la foto de 6,9 MB de un móvil de 16 MP. Lo que se manda no pasa de 1,5 MB, y el servidor conserva su tope de 5 MB.

**Lo guardado no se toca:** cero líneas de servidor y de esquema.

**Sin medir:** cuánto tarda un móvil modesto en leer una foto muy grande en el albarán. Hace lo mismo que ya hacía el parte. No visto en un navegador real.

**Sigue pendiente de texto:** el aviso de la foto que no se abre habla «del ticket» también en el parte y el trabajo (punto 2 de la lista de arriba).

Mutaciones: catálogo → tests/scrum2045b-albaran-foto-grande.test.mjs

| aceptación (literal) | dónde se ve |
|---|---|
| Rótulos firmados por el orquestador en SCRUM-1656 c.23478 | `tests/scrum1938-fotos-del-parte.test.mjs`, `tests/scrum1974-fotos-del-trabajo.test.mjs`, `tests/scrum1981-fotos-del-presupuesto.test.mjs` y `tests/scrum1898b-gastos-del-trabajo-front.test.mjs` |
| el tope de 5 MB del albarán se mira antes de reducir | `tests/scrum2045b-albaran-foto-grande.test.mjs`: con `main`, la foto de 6,9 MB no llega; con el arreglo, sí |

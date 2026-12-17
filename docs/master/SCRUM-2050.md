# SCRUM-2050 · Importar clientes, productos y proveedores desde cualquier Excel o CSV

## SCRUM-2050 · S1 · parte A, pasos 1 a 3: el servidor · rama `scrum-2050-importador-excel`

**Medido contra:** `origin/main` = `46b22b525c9139b1364e08f22084e86fabd04a52` · 2026-12-13T14:47:36Z

Versión: 1.0

A9: sin fallo que generalice — comparar nombres con `mode: 'insensitive'` no quita tildes y depende del locale de la base; lo enseñó el test contra Postgres antes del commit, y quedó en `altasDeProveedores`.

Mutaciones: catálogo → `tests/scrum2050-importe-espanol.test.mjs`, `tests/scrum2050-importar-deja-apunte.test.mjs`, `tests/scrum2050-importar-tarifa.test.mjs`, `tests/scrum2050-importar-proveedores.test.mjs`

**Plan aprobado** por el orquestador (13-dic-2026): sin deshacer, reglas antes que IA, con IVA o sin él lo marca la persona,
lo que ya existe se salta y se informa, y una tarifa es precio y coste del producto. La acción de auditoría
`importacion_ejecutada` está en el comentario 23490. Sin cambios de esquema.

### Qué había

- **Clientes:** importador completo (SCRUM-1905), pero no dejaba rastro de quién importó ni cuándo.
- **Productos:** solo un CSV con cabeceras en inglés, y «12,50» se leía como «no es un número».
- **Proveedores:** nada.

### Qué hay ahora

| | Ruta | Qué hace |
|---|---|---|
| Clientes | la de siempre | Además deja UNA fila `importacion_ejecutada` por importación: quién, cuándo, huella del fichero, recuento y lote. Ningún dato de los clientes |
| Productos | `POST /admin/products/import/analizar` y `/ejecutar` | Cualquier tarifa en Excel (.xlsx) o CSV, con precio y coste |
| Proveedores | `POST /admin/providers/import/analizar` y `/ejecutar` | Nombre, razón social, NIF, teléfono, correo y notas |

`POST /admin/products/import` (el CSV de antes) sigue igual hasta que su pantalla se cambie.

### Contrato, para la pantalla (S2, parte B)

Es el de clientes. Las cuatro piden administrador, y `analizar` nunca escribe.

- **Entra:** `{ fichero: <base64>, codificacion?, mapeo?, excluidas?, huella }`. La `huella` solo la exige `ejecutar`: es la que
  devolvió `analizar`. En productos, además, `iva` (tanto por uno: `0.21`) y `decimal` (`","` o `"."`).
- **`analizar` devuelve** `{ ok, huella, codificacion, origen, mapeo: { filaCabecera, columnas }, columnas, filas, recuento }`. Cada
  columna trae `cabecera`, `rol`, `origen`, `muestras` y `pregunta`. Cada fila, `estado` (`importar`, `rechazada`, `ignorada`),
  `motivo`, `datos` y `dudas`. Con `mapeo` recalcula el plan con lo que cambió la persona.
- **`ejecutar` devuelve** `{ ok, recuento: { entrada, creadas, rechazadas, ignoradas }, porMotivo, filas, lote: null }`.
- **Columnas de productos:** `nombre`, `descripcion`, `precio`, `precio_con_iva`, `coste`, `referencia`, `ref_proveedor`, `unidad`,
  `activo`, `ignorar`. Hace falta `nombre` y UNO de los dos precios.
- **Columnas de proveedores:** `nombre`, `razon_social`, `nif`, `telefono`, `correo`, `notas`, `ignorar`. Hace falta `nombre` o `razon_social`.
- **Lo que la pantalla tiene que preguntar:**
  - columna con `pregunta: "precio_con_o_sin_iva"` (título «PVP»): se queda en `ignorar` hasta que la persona elija;
  - motivo `falta_el_iva`: hay precio con IVA y no se ha dicho el tipo;
  - motivo `precio_dudoso`: «1.234» sin nada que aclare si el punto es decimal o de miles. Se resuelve con `decimal`.
- **Errores, como código:** `sin_fichero`, `formato_no_admitido` (.xls antiguo o PDF), `fichero_ilegible`, `fichero_vacio`,
  `demasiadas_filas` (tope 5.000), `mapeo_no_valido`, `excluidas_no_validas`, `iva_no_valido`, `decimal_no_valido` y, con 409, `fichero_distinto`.
- ⚠️ **Los textos de pantalla de todos estos códigos están sin escribir:** los firma el fundador (regla 39).

### Lo que no se adivina

- Un precio con más de dos decimales se rechaza y se dice: guardarlo redondeado sería otro precio.
- El precio con IVA se guarda sin él, a dos decimales. Ningún producto nace con un tipo de IVA puesto (SCRUM-646).
- Un coste, un NIF, un teléfono o un correo que no se entiende no tumba la fila: entra sin ese dato, y la duda lleva lo que venía.
- Lo que ya está no se pisa. En productos manda el nombre; en proveedores, el nombre o el NIF, sin tildes ni mayúsculas.

### Comprobado

- Por HTTP contra la app compilada, con la base doblada: los cuatro ficheros de arriba. Las 13 mutaciones declaradas tumban su test.
- Contra un Postgres desechable (`tests/scrum2050-importar-en-base.test.mjs`): dos importaciones a la vez no duplican ni productos ni
  proveedores. Sin el cerrojo salían 47 proveedores en vez de 24.
- **No comprobado:** en producción, ni con la tarifa de un proveedor real.

### Queda abierto

1. **Sugerencia de la IA para las columnas que no se reconocen** (paso 4 del plan). Hoy no cambiaría nada en producción:
   `cerebroDelComercio` devuelve «ninguno» para todos los negocios. Es una tarea nueva del cerebro, con su propio banco de medida.
2. **Deshacer una importación** de productos o de proveedores pide una columna nueva (`import_lote`) en las dos tablas: ALTER, STOP.
3. **Tamaño:** el cuerpo admite 2 MB, que son unos 1,5 MB de fichero. Es el mismo límite que en clientes.

## SCRUM-2050b · S1 · parte A, apéndice del 15-dic: el censo de IVA (opción A) y la subida

**Medido contra:** `origin/main` = `2be94a0f3c038e07cad1637b15efb974cf285ceb` · 2026-12-15T11:04:14Z

A9: aviso → A10 «Un instrumento declara su población, no sólo su resultado.» — no se pudo comprobar: mi primera tanda completa no llegó a arrancar (en Windows, la lista de 2.005 ficheros pasada a mano a `node` supera el largo de la línea de órdenes), PowerShell dejó el código vacío y la tarea salió con 0; lo vi porque no había TAP. Repetida con el glob `"tests/*.test.mjs"`, que es lo que hay que usar. No hay guard que lo impida: depende de cómo lance cada sesión su tanda.

### Por qué paró la subida

Al traer `main` (13-dic), `importadorCatalogo/productos.ts:30` —`sinIva`, el IVA inverso:
`Math.round((conIva / (1 + iva)) * 100) / 100`— puso en rojo dos guards del censo de aritmética de IVA:
`tests/scrum627b-censo-declara-reimplementaciones.test.mjs` («todo el que hace aritmética de IVA está DECLARADO») y
`tests/scrum627-censo-ciego.test.mjs` (la lista exacta de los que hacen aritmética sin llamar a la primitiva). Declararlo en el
censo se nos denegó a la S1 y al orquestador el 14-dic: lo tenía que decir el fundador.

### El sí del fundador, con su localizador

1. **Subir la parte A:** tarjeta `go-push-2050a`, botón «Sí, súbelo» (`r=si-sube`), eventos.log `2026-12-14T09:49:31.644Z`.
2. **Opción A del censo:** tarjeta `catalogo-precio-con-iva` (recomendaba la A), «lo que me recomeindes», eventos.log
   `2026-12-15T10:38:08.495Z`; y en la ventana del orquestador, 15-dic, «y si a loq ue recomiendes», respondiendo al mensaje
   «Catálogo (SCRUM-2050A): espera tu «sí, la A»».

### Cómo quedó el censo

Dos entradas de inventario y ni una línea de la lógica de ningún guard (regla 41):

- `CENSO_ARITMETICA` (627b): `productos.ts` con veredicto `DOCUMENTO` y su nota: qué calcula, que es la cuenta de UN producto al
  importar, que no agrupa por tipo ni mira periodos, y que no está en el camino de emisión (el fichero solo lo importa
  `products.routes.ts`, alta de catálogo). El vocabulario no tiene un veredicto «ficha de catálogo»; `DOCUMENTO` es el más
  cercano (por unidad, nunca por periodo) y no se añadió otro porque eso sí sería cambiar el guard.
- `INVISIBLES` (627): `productos.ts`, remitiendo a la entrada de 627b.
- El nombre del test de 627 sigue diciendo «OCHO ficheros», y ya eran nueve antes de este cambio (ahora diez). No se toca: es
  el nombre de un guard y no me corresponde.

**Rojo y verde, medidos:** sin las entradas caen exactamente dos tests, y los dos nombran solo `productos.ts`. Con ellas, 18 de 18.

### Comprobado antes de empujar

- `npm run build`: código 0.
- Tanda completa local (`tests/*.test.mjs`, TAP fuera del árbol): 16.035 tests · 15.776 pasan · 258 saltados · 1 rojo.
  Los saltados piden base (`LIBRO_PG_URL` o `QA_DB_TEST`); los de banco desechable corren en el check obligatorio del CI.
- **El rojo es de la máquina, no de la rama:** `SCRUM-351 · CONTROL NEGATIVO: sobre el árbol de verdad contesta` lista 30
  `node_modules` de otros worktrees de esta máquina que no se pueden resolver (ENOENT), ninguno de este. El test y su
  ayudante `scripts/topologia-node-modules.mjs` tienen el MISMO blob en esta rama y en `origin/main`
  (`6f047f30…` y `bbf3dda2…`), así que con `origin/main` sale el mismo rojo. Va al orquestador: no es de mi carril limpiar
  worktrees ajenos.
- `scrum419`, `scrum411`, `scrum1185` y `scrum710b` van dentro de esa tanda, en verde.

## SCRUM-2050c · S1 · parte A en yaqu.app: el destino, con la cuenta de pruebas +qa (46)

**Medido contra:** `origin/main` = `fb3c49c4f91e790ff04f8a91fa0aac42e7702c5b` · 2026-12-15T12:16:53Z

A9: sin fallo que generalice — la prueba salió como el contrato decía a la primera; lo único nuevo es un dato para la pantalla (abajo, «Para S2»), no un error.

Encargo del orquestador del 15-dic: por HTTP, solo en la 46, sin emitir nada. Producción servía ya el merge
(`/version` = `fb3c49c4f91e790ff04f8a91fa0aac42e7702c5b`). El banco se sube:
`docs/master/evidencias/SCRUM-2050/destino-qa.mjs` (`probar` y `limpiar`; para si la sesión no es la de la 46).

### Los dos ficheros, hechos para la prueba

- **Tarifa en CSV** a la española: `;`, «12,50» y «3,63» con coma, una columna **«PVP»** (ambigua) y la fila 4 que repite la 2.
- **Proveedores en .xlsx** de verdad: dos proveedores y un tercero que es el primero con otras mayúsculas y sin tilde.
- Todos los nombres llevan el prefijo `[QA-2050]`. Correos `@example.com`, ningún NIF ni teléfono.

### Lo que se midió (2026-12-15 12:26:29Z, hora del servidor)

| paso | productos (CSV) | proveedores (.xlsx) |
|---|---|---|
| antes | 5 en el catálogo | 0 |
| analizar, sin respuestas | «PVP» queda en `ignorar` con `pregunta: precio_con_o_sin_iva`; las 3 filas salen `rechazada: sin_precio` | 2 `importar` · 1 `duplicada_en_el_fichero` |
| analizar, «PVP» = con IVA al 21 % | 2 `importar` · 1 `duplicada_en_el_fichero` · precios 10,33 y 3,00 | — |
| tras analizar 3 veces | 5 | 0 → **analizar no escribe** |
| ejecutar | `entrada 4 · creadas 2 · rechazadas 0 · ignoradas 2` (cabecera, duplicada) | `entrada 4 · creadas 2 · rechazadas 0 · ignoradas 2` (cabecera, duplicada) |
| ejecutar OTRA VEZ, mismo fichero | `creadas 0` · `ya_existe 2` | `creadas 0` · `ya_existe 2` |
| después | 7 (+2): «12,50» con IVA → **10,33** sin IVA, coste 8; «3,63» → **3,00**, coste 1,20; referencias guardadas | 2 (+2) |

### Limpieza (12:26:35Z)

- **Proveedores:** borrados desde la app (`DELETE /admin/providers/:id`, 200 los dos). Quedan 0 con el prefijo.
- **Productos:** la app **no tiene** borrado de productos; lo que ofrece es desactivarlos. Los dos (#267 y #268) quedan
  **desactivados** (`isActive=false`) en la 46, con el prefijo `[QA-2050]` en el nombre.

### Lo que NO se pudo ver en destino

- **La fila `importacion_ejecutada`:** ninguna ruta HTTP lee `audit_log`, y la base de producción no se toca. Si se escribe y
  con qué campos lo prueba `tests/scrum2050-importar-deja-apunte.test.mjs`; en yaqu.app queda **sin ver**. Si hace falta verla,
  la tiene que leer quien tenga acceso de lectura a la base de producción.

### Para S2 (la pantalla)

Mientras la persona no conteste a «PVP», **todas** las filas salen `rechazada: sin_precio`. La vista previa tiene que hacer la
pregunta ANTES de enseñar ese recuento, o dirá «0 de 3» a alguien cuyo fichero está bien.

### Textos de los errores y de las preguntas: FIRMADOS

Firmados por el orquestador por delegación del fundador en **SCRUM-2050, comentario 23629** (delegación registrada en
SCRUM-1656), sobre la propuesta de la S1 del 15-dic. Dos cambios en la firma: dentro de un texto, las comillas son “ ”; y las
respuestas de `precio_dudoso` salen del valor que trae el fichero, no son ejemplos fijos. Los copia S2 al hacer la pantalla, con
su ficha en `docs/microcopy/`. Los marcados «= clientes» ya están firmados y en uso en `public/dashboard/js/importadorVistaPrevia.js`:
mismo código, mismo texto.

| código | texto |
|---|---|
| `sin_fichero` (= clientes) | No hemos recibido ningún archivo. Vuelve a elegirlo. |
| `formato_no_admitido` | Este archivo no lo podemos leer. Guárdalo como Excel (.xlsx) o CSV y vuelve a subirlo. |
| `fichero_ilegible` | No hemos podido leer el archivo. Ábrelo en Excel, guárdalo otra vez y vuelve a subirlo. |
| `fichero_vacio` (= clientes) | El archivo está vacío. |
| `demasiadas_filas` (= clientes) | El archivo tiene más de {max} filas. Pártelo en varios. |
| `mapeo_no_valido` · productos | Revisa las columnas: falta el nombre o el precio, o hay una puesta dos veces. |
| `mapeo_no_valido` · proveedores | Revisa las columnas: falta el nombre o hay una puesta dos veces. |
| `excluidas_no_validas` | Algo ha fallado con las filas que quitaste. Vuelve a cargar la vista previa. |
| `iva_no_valido` | Elige qué IVA llevan los precios. |
| `decimal_no_valido` | Dinos si el punto separa los miles o los decimales. |
| `fichero_distinto` (= clientes) | El archivo ha cambiado desde la vista previa. Vuelve a subirlo. |

| pregunta | texto | respuestas |
|---|---|---|
| `precio_con_o_sin_iva` | Los precios de “{cabecera}”, ¿llevan el IVA dentro? | Sí, con IVA · No, sin IVA |
| `falta_el_iva` | ¿Qué IVA llevan los precios de tu tarifa? Lo quitamos para guardar el precio sin IVA. | los tipos que ofrezca la pantalla |
| `precio_dudoso` | En “{valor}”, ¿el punto separa los miles o los decimales? | Miles: {valor leído como miles} € · Decimales: {valor leído como decimal} € |

**PDF:** de momento no se lee (decisión del orquestador del 15-dic sobre la propuesta de la S1). Un PDF recibe
`formato_no_admitido`. Leerlo con Gemini de pago se decide junto con el primer merchant real.

## SCRUM-2050e · S1 · la fila con `precio_dudoso` dice el valor de la celda

**Medido contra:** `origin/main` = `83b209afb975c8514a9968252714d7c620f72945` · 2026-12-17T17:27Z

A9: sin fallo que generalice — cambio de una línea, con la prueba en rojo delante.

Encargo del orquestador del 17-dic, pedido por la S2 para su pantalla (SCRUM-2050d): la pregunta firmada lleva
«{valor}», y la fila salía con `dudas: []`. Ahora trae `{ motivo: 'precio_dudoso', valor: <la celda> }`, sea la de
`precio` o la de `precio_con_iva`. Es aditivo: el estado (`rechazada`) y el motivo de la fila no cambian, y los demás
motivos de precio siguen sin duda. Ni textos, ni esquema, ni dependencias.

- Commit del test en rojo, antes que el del arreglo: `dudas` salía `[]` (14 de 15). Después, 15 de 15.
- Las dos mutaciones nuevas mueren, con la BASE en verde: sin la duda, y con la duda en todos los motivos.

Mutaciones: catálogo → `tests/scrum2050-importar-tarifa.test.mjs`

### Para S2 (texto: NO se ha tocado)

El valor va con lo que escribió la persona, símbolo incluido: «1.234 €». Y **una celda con coma también es dudosa**
(«1,234»: `leerSinSigno` en `importeEs.ts`), pero la pregunta firmada dice «¿el punto separa los miles o los
decimales?». Con una coma no encaja: hace falta otra firma, o que la pantalla no la use en ese caso.

| aceptación (encargo) | dónde se ve |
|---|---|
| la fila con `precio_dudoso` lleva en `dudas` el motivo y la celda tal cual | `tests/scrum2050-importar-tarifa.test.mjs`, caso `SCRUM-2050e` |
| es aditivo y no cambia ningún texto | el mismo caso (los demás motivos, sin duda) y el diff |
| la pantalla hace la pregunta con el valor | NO HECHO → S2, SCRUM-2050d |

## SCRUM-2050d · S2 · parte B: la PANTALLA del importador de productos y de proveedores · rama `scrum-2050d-pantalla-importador`

**Medido contra:** `origin/main` = `a9e266a98d79fdb634f47859e7010f4761fc1f0f` · 2026-12-17T17:19:10Z (cabecera `Date:` de GitHub)

A9: aviso → cicatriz S2 «Di por bueno que nada desbordaba a 390 midiendo la página, y la tarjeta recortaba el botón nuevo: lo vio la foto, no la medida» — no se pudo comprobar: el banco de navegador no corre en el CI

**Skill UI:** cargada (`yaqu-premium-ui`, antes del primer cambio en `public/`).

Mutaciones: catálogo → `tests/scrum2050d-pantalla-importador.test.mjs`

### Qué había y qué hay

| | antes | ahora |
|---|---|---|
| Productos | «⬆ Importar CSV»: elegir un CSV en inglés y, sin vista previa, un recuento | «⬆ Importar productos»: fichero (.csv o .xlsx), preguntas, vista previa editable, importar |
| Proveedores | nada | «⬆ Importar proveedores», la misma pantalla con sus columnas |

Un fichero nuevo, `public/dashboard/js/importadorCatalogo.js`, con las clases `.imp-*` y los textos ya firmados del importador
de clientes, que se los presta (`abrirImportadorVistaPrevia.comun`): un texto firmado no se escribe dos veces. Las preguntas usan
el control segmentado de siempre (`.segmented`, radios de verdad). El servidor no se toca.

### Cómo se comporta

- **Primero la pregunta, después el recuento** (el aviso de 2050c). Con una pregunta pendiente no se ven ni el recuento, ni las
  filas, ni el botón de importar.
- **«PVP»:** la respuesta ES la columna, precio con IVA o sin él. Si ya hay otra columna de precio, no se pregunta.
- **Qué IVA:** los tipos de `tiposDeIva.js` sin el 0. Ninguno sale elegido (SCRUM-646).
- **«1.234» o «1,234»:** las dos respuestas enseñan el valor del fichero leído de cada forma. Con coma, la pregunta habla de la coma. El
  valor lo manda el servidor con la fila (SCRUM-2050e), tal cual está en el archivo; las 5 muestras de la columna son el respaldo.
  Los importes pasan por `api.js` (`fmtMoneyEsSinRedondear`, nueva: «1.234,00 €» y «1,234 €»), como pide scrum436.
- **Columnas sin arreglar** (falta el nombre o el precio, o una repetida): se dice y no se llama al servidor.
- **Si falla un recálculo**, el recuento y el botón del plan anterior se quitan: no se puede importar algo que no se ve.

### Quién dice sí

- **Errores y preguntas:** SCRUM-2050 c.23629. Ficha `docs/microcopy/2026-12-15-SCRUM-2050-errores-y-preguntas.md`.
- **Botones, columnas, motivos, dudas y la variante con coma:** firmado por el orquestador con la delegación general, 17-dic,
  SCRUM-1656 c.23743. Ficha `docs/microcopy/2026-12-17-SCRUM-2050-importador-catalogo.md`.
- **Se retira el test de microcopy del import de SCRUM-339** (OK del orquestador, 17-dic): vigilaba el aviso «CSV importado… Con
  errores» del importador viejo, que desaparece de `productsView.js`. Lo sustituye el caso ① del test nuevo, con una mutación que
  lo tumba. El del servidor (`scrum339-importador-productos.test.mjs`) se queda.
- **`EXCEL_PERMITIDO` de scrum985** declara las seis frases nuevas que nombran Excel (OK del orquestador, 17-dic): el servidor lee
  `.xlsx` con el mismo `leerFichero` que clientes (`importadorCatalogo/peticion.ts:41`).

### Lo que arrastra el cambio de rótulo

- **La portada** (`public/index.html`) lleva una réplica del panel con el botón de Productos: pasa a «⬆ Importar productos», el
  mismo texto firmado. Lo exige `tests/scrum2057-demo-erp-proximamente.test.mjs` ④ («la réplica se ha quedado atrás»).
- `tests/scrum1559j-productos-44px.test.mjs` y el ④ de scrum2057 buscan el botón por su rótulo nuevo; no cambia lo que miden.
- `tests/scrum713c-trinquete-de-estilos-en-js.test.mjs`: el techo baja de 319 a 318 (un `style.cssText` menos).
- `tests/scrum514-aprobado-y-aplicado.test.mjs` (OK del orquestador, 17-dic): «Precio sin IVA» sale de `APARCADOS` porque ya se
  pinta, y entra «Con errores», que se queda sin pantalla.
- `tests/scrum690-contraste-segmented.test.mjs`: el importador entra en la lista de consumidores de `.segmented`, medido.
- `tests/scrum698-vistas-que-no-se-miden.test.mjs`: Productos monta 175 nodos y no 176 (sale el `input` del CSV viejo).
- `scripts/_sin-consumir-declarados.json`: las cuatro rutas nuevas ya tienen quien las llame; la vieja queda declarada (punto 1 de
  «Queda abierto»).

### Medido

- **Navegador**, `docs/master/evidencias/SCRUM-2050/banco-pantalla.mjs` a 390 × 844 y 1280 × 800: panel de yaqu.app con la cuenta
  +qa (46), front de esta rama y motor de `dist/`; no escribe nada en producción. Cero errores de página y cero desbordes. Los
  botones nuevos caben en su cabecera. Respuestas y desplegables a 44 px o más; contraste mínimo de las preguntas, 4,51:1. Con el
  teclado, el foco se queda en la pregunta. Cifras en `medida.json`, fotos al lado.
- A 390 px el texto nuevo del botón se cortaba en la cabecera de Productos: esa fila ahora parte línea (`.acciones-cabecera`).
- Por debajo de 44 px quedan la «?» y la «×» de la cabecera del modal (componente compartido) y, en escritorio, los botones a 36:
  igual que en el importador de clientes.

### Queda abierto

1. **`POST /admin/products/import`** (el CSV viejo) se queda sin pantalla que la llame: pendiente de retirar (S1).
2. Deshacer una importación y la sugerencia de la IA siguen como los dejó la parte A.

## SCRUM-2050f · S2 · clientes dice qué hacer con un archivo que no se lee, y los dos selectores ofrecen `.ods` y `.docx` · rama `scrum-2050f-clientes-formato-no-admitido`

**Medido contra:** `origin/main` = `39a8d0acc6d1443e692127dc2037262bbd75105d` · 2026-12-17T19:26:25Z (cabecera `Date:` de GitHub)

A9: sin fallo que generalice — el guion de QA esperaba una pregunta que su propio fichero contestaba; cayó al ejecutarlo, antes de escribir nada, y está corregido

**Skill UI:** cargada (`yaqu-premium-ui`, después de escribir el cambio y antes de empujarlo: solo toca un texto firmado y el `accept`).

Mutaciones: catálogo → `tests/scrum1905b-vista-previa-importador.test.mjs`
Mutaciones: catálogo → `tests/scrum985-el-aviso-de-importar-no-promete-excel.test.mjs`

### Qué cambia

| | antes | ahora |
|---|---|---|
| Clientes, con un `.xls`, un `.doc`, un PDF o una foto | el texto genérico «No hemos podido leer el archivo.» | «Este archivo no lo podemos leer. Guárdalo como Excel (.xlsx) o CSV y vuelve a subirlo.» |
| Clientes, con un archivo roto | el mismo texto genérico | «No hemos podido leer el archivo. Ábrelo en Excel, guárdalo otra vez y vuelve a subirlo.» |
| Selector de archivos de clientes y el de productos y proveedores | `.csv`, `.txt`, `.xlsx` | los mismos, más `.ods` y `.docx` |

El servidor es de SCRUM-1956t (S1, PR #3735): lee `.ods` y `.docx` y contesta `formato_no_admitido` a lo demás. Productos y proveedores
usan el mismo lector (`importadorCatalogo/peticion.ts`), así que su selector tenía el mismo hueco.

**El archivo roto, en clientes, depende de SCRUM-2085** (S1, PR #3737, abierto el 17-dic): hasta que entre, el servidor de clientes no manda
`fichero_ilegible` y la pantalla sigue con el texto genérico. El caso nuevo no molesta mientras tanto.

### Quién dice sí

- **Los dos textos:** SCRUM-2050 c.23629, los mismos que ya pintan productos y proveedores. El de `fichero_ilegible` lo pidió el
  orquestador el 17-dic (viene de SCRUM-2085, S1). Ningún texto nuevo: «Sube el .csv o el .xlsx de
  tu Excel» se queda como estaba (orquestador, 17-dic).
- **`tests/scrum985-…` cambia porque ha cambiado lo que se lee, no para quitar un rojo** (OK del orquestador, 17-dic; el sí del fundador a
  `.ods` y `.docx`, SCRUM-1956 c.23747). Sigue siendo igualdad exacta de conjunto y ahora mide los DOS selectores. Se le añade un caso
  que da al motor de `dist/` las muestras de LibreOffice de SCRUM-1956t: `.ods` y `.docx` se leen con sus datos; `.xls` y `.pdf` se
  rechazan, y ningún selector los ofrece.
- **`EXCEL_PERMITIDO`:** dos líneas nuevas, las de los dos textos de clientes, y los dos `accept` al día. OK del orquestador a cada una, 17-dic; la firma del texto es c.23629.

### QA en yaqu.app de la pantalla de SCRUM-2050d (PR #3734)

`https://yaqu.app/version` = `642198d55a8acd7795c90a2d966cff8755f6b622` · 2026-12-17, 18:24Z · cuenta +qa (46) · `qa-pantalla.mjs`, fichero sintético.

- **Orden:** pregunta si «PVP» lleva IVA, después qué IVA y después cómo leer «1.234». Hasta contestar las tres no hay recuento ni botón.
- **Recuento:** «Entraron 4 filas → se importarán 2 · rechazadas 1 · ignoradas 1», igual a 390 y a 1280.
- **Importado por la pantalla, a 390:** 2 productos, a 9,92 € y 1.019,83 € (12 y 1.234 con el 21 % dentro), y 1 proveedor. A 1280 no se importa.
- **Cuenta:** 7 productos y 0 proveedores antes; 9 y 1 después. `destino-qa.mjs limpiar` borra el proveedor y desactiva los 2 productos
  (la app no los borra): quedan 9 productos en la lista.
- 0 errores de página y 0 px de desborde de página. Fotos `qa-390-2-recuento.png`, `qa-390-3-final.png` y `qa-1280-2-recuento.png`.
- **El guion falló en su primera pasada, y era suyo:** su fichero llevaba «12,10», y con esa pista el servidor ya sabe que «1.234» son miles
  y no pregunta. Comprobado con y sin pista contra `/import/analizar`. Ahora el fichero no lleva comas; y el guion mira también a 1280.
- Dos roces a 390 px, a `docs/BUGS.md`: «Referencia (SKU)» cortado en su desplegable y el botón de los acentos, 2 px fuera de su margen.

### Aceptación → dónde se ve

| aceptación | dónde se ve |
|---|---|
| clientes dice qué hacer con un archivo que no se lee | `tests/scrum1905b-vista-previa-importador.test.mjs`, los dos casos «SCRUM-2050f · ⑤» |
| los dos selectores ofrecen exactamente lo que el servidor lee | `tests/scrum985-el-aviso-de-importar-no-promete-excel.test.mjs` |
| lo mismo, en yaqu.app | NO HECHO → S2, cuando se despliegue esta rama: `docs/master/evidencias/SCRUM-2050/qa-2050f.mjs` (solo analiza, no importa) |

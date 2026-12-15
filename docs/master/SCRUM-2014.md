# SCRUM-2014 · Factura del trabajo: a la vista en una pestaña, y «Facturar» abre el EDITOR de factura (S4, diseño) · rama `scrum-2014-factura-del-trabajo-a-la-vista`

**Medido contra:** `origin/main` = `0451d96b56eaac23ef8468354091366b0daccf12` · 2026-12-10T20:21:29Z

**Skill UI:** cargada (yaqu-premium-ui). Esta tanda NO toca `public/`: es auditoría y diseño en papel.

A9: sin fallo que generalice — el tropiezo (abajo) es de una maqueta suelta inyectada en el navegador, que no tiene test posible; queda corregido en el propio diseño.

Lo que salió mal (A9, contado por mí): en el encargo de la maqueta P3 mandé poner la tira «Del trabajo…» ENCIMA del
editor, fuera de su contenedor con scroll. La sonda la encontró en el DOM, pero en el último paso no se ve. Si
el diseño hubiera salido así, la tira se perdería justo antes de emitir, que es cuando más falta hace. En el
diseño va DENTRO de la cabecera del editor. Además, la primera versión de este registro iba sin la línea A9, y
la cazó `scrum1294` en `guards:entrada`.

**Qué es esta rama:** solo este registro. Nada de código. Lo construyen S2 (pantalla) y S1 (camino de
emisión, con GO aparte), cuando el fundador elija.

### Literal del fundador

Chat del panel, 10-dic 20:24Z, copiado del ticket:

«teine que estar en uan de las pestañas mas a la vsita. tienes que cuando des a facturar eligas lso
trabajos y tal que queires meter y que te abra lo de creacion de facturas sabes igualq ue ahce con el
rpesupeusto pero con lso datos del o los partes que hayas elegido no que te emita la factura de una no?»

Pide dos cosas: **(1)** entrar desde una PESTAÑA del trabajo, no desde el «⋯»; **(2)** que «Facturar»
deje elegir partes y gastos y abra el **editor de creación de factura** con esos datos, como hace el
presupuesto del trabajo, en vez de emitir directamente.

---

## ① AUDITORÍA · qué hace HOY F2c (#3606 + #3609)

### Por el código (`origin/main` 0451d96b5)

| pieza | dónde | qué hace |
|---|---|---|
| entrada | `jobDetailView.js:1365-1385` | botón R1 «Factura del trabajo» en el **«⋯»** de la cabecera (registro `btnFacturaDelTrabajo`). Solo admin y solo con `appDocumentoSuelto === 'factura'` (regla 24). |
| selección | `presupuestoDelTrabajo.js` (`modo: 'factura'`) | R3 «¿Qué entra en la factura?», partes con casilla o motivo, gastos con precio (vacío) y selector de IVA, pie que suma. Primaria R18 «Revisar y emitir». |
| revisión | `presupuestoDelTrabajo.js:446-560` | esconde las listas y enseña las líneas, el pie, la pregunta R19 y **«Emitir factura» / «Cancelar»**. Nada se puede tocar. |
| emisión | `jobDetailView.js:1381` → `POST /admin/jobs/:id/facturar` | cuerpo `{ parteIds, gastos: [{ id, precio, tipoIva }] }`. El servidor (`facturaDelTrabajo.ts`) **reconstruye las líneas de los partes** y emite por `emitInvoice` (origen `C7-trabajo`), marcando partes y gastos en la MISMA transacción (el candado de SCRUM-1986). |

**Respuesta a la pregunta del encargo: HOY NO HAY BORRADOR.** «Revisar y emitir» es una revisión de solo
lectura cuyo único paso siguiente es emitir. El fundador lo ha leído bien: «te emite la factura de una».
(La medición en yaqu.app, abajo, lo confirma o lo corrige.)

### El editor de factura que ya existe (el que hay que reutilizar)

- Ruta `invoices-new` → `renderDocumentoSueltoView(c)` = `renderQuotesView(c, null, true)`
  (`quotesView.js:6524`). Es **el mismo editor del presupuesto** en modo documento suelto: pasos, vista
  previa en vivo, descripción y descuento por línea, Condiciones (formas de pago y vencimiento) y su paso
  final «Revisar y emitir» con «Emitir factura».
- Ya sabe recibir una plantilla: `renderQuotesView(container, template, documentoSuelto)` carga
  `template.lines` y `template.deTrabajo` (`quotesView.js:36` y `:5617`). Hoy `invoices-new` le pasa
  `null`; el presupuesto del trabajo le pasa `{ deTrabajo, lines }` por `quotes-new`.
- Emite por `POST /admin/invoices` (`quotesView.js:6148`), la factura **suelta**: no marca partes ni
  gastos como facturados.
- 🔴 **No tiene borrador guardado, a propósito** (`quotesView.js:2402-2412`, SCRUM-600): la ranura de
  borrador es una por negocio y la del presupuesto; si la factura autoguardara, pisaría el presupuesto a
  medias. Un F5 en el editor de factura lo vacía. Y una factura guardada en borrador en el servidor sería
  un **estado nuevo** de la factura (Parte L, cerrada): no se inventa.

### Las pestañas de la ficha (SCRUM-1768)

`montarPestanasDeLaFicha` (`jobDetailView.js:80`) hace pestaña de cada sección con su `<h3>`: Lo que falta
· Partes · Albaranes · Fotos · Gastos · **Facturas** · El trabajo (las que el rol ve y tienen contenido).
🔎 **La pestaña «Facturas» solo existe si el trabajo YA tiene facturas** (`jobDetailView.js:3242`,
`if (restantes.length)`). En un trabajo sin facturar, que es justo cuando se quiere facturar, no hay
pestaña donde poner el botón.

Precedente exacto para la entrada: la pestaña **Gastos** lleva dentro su barra con «+ Gasto» como
secundaria (`jobDetailView.js:1849-1862`, `gastos-trabajo-barra`, `btn-secondary btn-sm
job-toolbar-btn-44`).

### Medido en yaqu.app (+qa, merchant 46)

La sonda es la de SCRUM-2006 con otro guion: cookie de `scripts/qa/sesion-panel.mjs`, `serviceWorkers:'block'` y
**todo método distinto de GET ABORTADO y contado**. Hubo 1 aborto por ancho, `POST /admin/entorno`, que lanza la
propia app al arrancar. Ninguno salió de un paso de la sonda, no hubo ningún `pageerror` y no se emitió nada.
El merchant se verificó con `GET /admin/me` → 46 («PruebaQA»), `appUserRole` admin,
`appDocumentoSuelto` factura. El guion vive fuera del repo (scratchpad del job); las fotos y `medida.json`
están en `D:\MILLONARIO\cobroFlash\v1-11-propuesta\fotos-2014\antes\` (14 por ancho).

Trabajo **77** (en curso). Ningún trabajo de la cuenta tiene 2 partes elegibles a la vez; el 77 tiene 1
(PT-2026-004, 4 líneas, 223,85 €), 5 que no se eligen («Sin precios» ×2, «Sin firmar» ×3), un gasto
elegible y otro ya «Facturado en F260006».

| paso | 390 | 1280 |
|---|---|---|
| tira de pestañas | Lo que falta · Partes · Fotos · Gastos · Albaranes · El trabajo, **sin «Facturas»**; y=960, fuera del primer pantallazo (844) | las mismas; y=277 |
| «⋯» | y=419; hoja inferior: 1.º «Presupuesto del trabajo», 2.º «Factura del trabajo» | y=213; popover, el mismo orden |
| llegar a la factura | 2 toques (⋯ + opción) | 2 toques |
| selección | R3, 8 filas, solo PT-004 y el gasto con casilla; aviso R16; «Revisar y emitir» apagada hasta marcar | igual |
| revisión | 5 líneas (concepto + importe), pie 235,95 €, R19, «Emitir factura» / «Cancelar». **0 campos** de formulario | igual |
| «Cancelar» | vuelve a la selección (hash `#jobs-detail/77`) | igual |
| presupuesto, para comparar | «Abrir presupuesto» → `#quotes-new`, editor de 4 pasos con las 5 líneas y «✓ Guardado automáticamente» | igual |
| `#invoices-new` en blanco | «Nueva factura», los mismos 4 pasos (último «Revisar y emitir»), **sin** «Guardado automáticamente» | igual |

**Confirmado en producción: «Revisar y emitir» es una revisión de SOLO LECTURA y su único paso siguiente
es emitir.** No hay borrador. El presupuesto del trabajo, en cambio, abre el editor completo. Esa es
exactamente la diferencia que señala el fundador.

### 🔴 Hallazgo H1: la factura del trabajo, una vez emitida, no aparece en la ficha del trabajo

El trabajo 77 tiene 72,60 € facturados en F260006 (un gasto facturado por F2), y sin embargo:
- **No aparece en ningún sitio de la ficha.** Se buscó en el DOM de las 6 pestañas y en el texto entero
  de la página: cero coincidencias. `GET /admin/jobs/77` trae `invoices: []`.
- El bloque de dinero dice «Te falta por cobrar 1,21 € · Aceptado 1,21 € · Cobrado 0,00 €» (foto
  `propuesta/p1-ficha-pestana-facturas-1280.png`, parte derecha, que no está maquetada): no la cuenta.
- Solo la ve `GET /admin/jobs/77/facturable` (`gastos[].facturadoEn`, `yaFacturadoDelTrabajo`).

**Causa, leída en el código:** la ficha junta las facturas a partir de los PRESUPUESTOS del trabajo
(`jobs.routes.ts:766-768`, `quotesDelTrabajo → Invoice`), y sin presupuesto devuelve `invoices: []`
(`:734`). `Invoice` no tiene `jobId` (`schema.prisma:805`). Las facturas que nacen de un parte
(1780c) o del trabajo (F2, origen `C7-trabajo`) cuelgan de `ParteTrabajo.invoiceId` / `Expense.invoiceId`,
y esa unión nadie la hace para la ficha. Por eso tampoco hay pestaña «Facturas»: solo se pinta si hay
alguna (`jobDetailView.js:3242`).

Pesa en este ticket porque la pestaña donde iría la entrada es la de las facturas: si las de partes y del
trabajo no salen en ella, el profesional emite y al volver a la ficha no ve nada. Registrado en
`docs/BUGS.md`. El arreglo es de lectura (sin esquema: la unión por `parte.invoiceId` y
`expense.invoiceId` ya es posible) y lo hace S1, que es el dueño de la ruta y del dinero del rail. No es
camino de emisión.

---

## ② DISEÑO

Dos piezas que se pueden construir por separado. **La primera no toca la emisión ni pide textos nuevos.**

### Pieza 1 · la entrada, en la pestaña «Facturas» (S2; sin STOP; 0 textos nuevos)

Maqueta: `fotos-2014\propuesta\p1-*`.

- **La pestaña «Facturas» existe siempre** para el admin con `appDocumentoSuelto === 'factura'` (la misma
  veta fail-closed que hoy lleva R1, regla 24), aunque el trabajo no tenga ninguna factura todavía. Su
  rótulo es el `<h3>` «Facturas» que ya existe, así que el mecanismo de SCRUM-1768 la hace pestaña sin
  tocarlo.
- **Arriba, la barra de la pestaña con «Factura del trabajo»** (R1, ya firmado). Va como secundaria
  `btn-secondary btn-sm job-toolbar-btn-44`, copiando la barra de «+ Gasto» de la pestaña Gastos
  (`jobDetailView.js:1849-1862`). No es primaria: la primaria de la ficha la decide su escalera
  (`JOB_PATRON_LEY`) y una pestaña no compite con ella (una primaria por pantalla, Parte AB).
- **Debajo, la lista de facturas del trabajo**: las de hoy y, cuando se arregle H1, también las de partes
  y del trabajo.
- **Se quita del «⋯»**: un sitio por acción. «Presupuesto del trabajo» se queda donde está; el fundador no
  lo ha pedido (ver D3).
- **Sin facturas: solo la barra con el botón, sin texto de vacío.** Un botón que dice lo que hace se
  explica solo, y una frase nueva pediría firma (canon de SCRUM-823: no se tapa un hueco con un rótulo
  inventado).
- Sin facturación (justificante, `no`) o con rol técnico: ni barra ni pestaña vacía. Es lo de hoy.
- **Lo que gana, medido con honradez:** siguen siendo 2 toques (pestaña + botón, igual que «⋯» + opción).
  Lo que se gana es que se VE: a 1280 el botón queda a y=393, sin scroll y con su nombre escrito. A 390 la
  tira de pestañas está por debajo del primer pantallazo (y≈1012), igual que hoy, porque la ficha móvil
  pone el rail delante. Subir la tira en móvil es otro ticket (afecta a las 7 pestañas, no a esta).

### Pieza 2 · «Facturar» abre el EDITOR de factura (S2 pantalla + S1 emisión, con GO; 3 textos nuevos)

Maquetas: `fotos-2014\propuesta\p2-*` y `p3-*`.

```
Pestaña Facturas → [Factura del trabajo]
  → selección de siempre (R3; partes y gastos, motivos, IVA por gasto, pie)
  → primaria [Abrir factura]                                           ← T1, sustituye a R18 aquí
  → EDITOR DE FACTURA de siempre (renderQuotesView(c, plantilla, true)), con:
       · el cliente del trabajo ya elegido (medido: viene puesto)
       · las líneas de lo elegido, editables (medido: concepto/cantidad/precio son campos; IVA por línea)
       · encima, una tira «Del trabajo {título} · {n} partes · {m} gastos» + [Cambiar lo elegido]  ← T2, T3
       · los 4 pasos de siempre: Cliente · Conceptos · Condiciones · Revisar y emitir
  → [Emitir factura] (el de siempre) → emite por POST /admin/jobs/:id/facturar, NO por /admin/invoices
  → lleva a la factura emitida (como hoy)
```

- **Se reutiliza el editor tal cual.** `renderQuotesView` ya acepta `template` con `deTrabajo` y `lines`
  en modo documento suelto: la maqueta lo montó así, con `window.plantillaDelPresupuestoDelTrabajo`, sin
  tocar una línea. Lo único nuevo en el editor es la tira de origen y a quién llama «Emitir factura».
- **El editor se pinta DENTRO de la ficha, sin cambiar el hash** (como la selección, que ya vive en
  `#jobs-detail/N`), y no navegando a `#invoices-new`. Así un F5 devuelve a la ficha del trabajo y no a
  una factura SUELTA en blanco. Si fuera a la suelta, el profesional podría reescribirla y emitirla por
  `/admin/invoices`, y entonces los partes no quedarían marcados y se podrían cobrar dos veces.
- **El «borrador» es el editor abierto, no un estado guardado.** La factura suelta no tiene autoguardado,
  a propósito (`quotesView.js:2402`, SCRUM-600: la ranura es la del presupuesto), y una factura «en
  borrador» guardada en el servidor sería un estado nuevo (Parte L, cerrada: no se inventa). Hasta que
  se pulsa «Emitir factura» no existe nada; cerrar o recargar lo pierde, como hoy cualquier factura
  suelta. Si el fundador quiere un borrador que sobreviva, eso es cambio de máster (D4).
- **«Cambiar lo elegido» (T3)** vuelve a la selección con lo marcado y lo tecleado en el editor se pierde.
  Ante un 409 `trabajo_algo_ya_facturado` el editor enseña R21 (ya firmado) y ofrece T3, que vuelve a CARGAR
  la lista.
- **Sin pregunta extra.** El último paso del editor ya es «Revisar y emitir» («Revisa el documento y, si
  está bien, emítelo.», medido) con la vista previa de lo que verá el cliente. R19 se retira con la
  revisión vieja. Así la factura del trabajo se emite igual que la suelta.
- **Rechazado: emitir por `/admin/invoices` y marcar los partes después.** Fuera de la transacción, el
  candado de SCRUM-1986 no protege nada: dos facturas por el mismo parte. No se ofrece como opción.

#### 🔴 Qué parte toca el camino de emisión (regla 40) → S1, con GO aparte

| pieza | toca la emisión | quién |
|---|---|---|
| pestaña, barra, quitar del «⋯» (Pieza 1) | no | S2 |
| «Abrir factura» y montar el editor con la plantilla y la tira | no (es pantalla) | S2 |
| que «Emitir factura» del editor, en modo trabajo, llame a `o.emitir` (la ficha) en vez de `/admin/invoices` | **sí**: decide qué emisor se usa | S2, dentro del mismo GO |
| `POST /admin/jobs/:id/facturar` acepta las líneas EDITADAS y las condiciones (`payMethods`, `dueDate`), además de `parteIds` y `gastos[].id` | **sí**: hoy reconstruye las líneas de los partes en el servidor (`facturaDelTrabajo.ts:147`) | **S1** |

Para S1, el contrato propuesto: el cuerpo pasa a `{ parteIds, gastoIds, lineas: [{concept, qty, price,
tax, descripcion?, dto?}], payMethods?, dueDate? }`. Las líneas se validan como las de la factura suelta
(`validarFacturaSuelta`). **El candado no cambia**: partes `{firmado, invoiceId:null}`, gastos
`{invoiceId:null}` y 0 albaranes, en la MISMA tx que emite. `emitInvoice` sigue intacto y con origen
`C7-trabajo`. Regla 29: solo alta. Con la opción B de D1, el servidor exige además que las líneas de
cada parte lleguen idénticas a las suyas. Recongelados probables, como en F2b: 523d, 291 y 347. Los mide
S1, no se suponen.

### Decisiones para el fundador

- **D1 · ¿Qué se puede cambiar en el editor?**
  - **A (recomendada):** todo, como en una factura suelta: precio, cantidad, concepto, IVA, descripción,
    descuento, quitar y añadir líneas, y las condiciones. Es lo que pide el literal («igual que hace con
    el presupuesto»). Los partes y gastos elegidos quedan facturados al emitir, aunque se cambie el precio
    o se quite una línea; la tira dice cuáles son.
  - **B:** las líneas de los partes van fijas (lo que firmó el cliente no se toca); se puede cambiar lo
    demás (gastos, líneas añadidas, condiciones). Es más seguro, pero hace falta una línea «bloqueada» en el
    editor, que es un componente nuevo con su texto, y más obra en S1.
- **D2 · Orden:** la Pieza 1 primero, que es S2 sola, sin GO de emisión y sin textos nuevos. Arreglar H1
  justo después (S1, lectura). La Pieza 2 con su GO.
- **D3 · «Presupuesto del trabajo»:** se queda en el «⋯». Si se quiere simétrico, iría junto a
  «+ Nuevo presupuesto» del lateral, sin texto nuevo. No lo ha pedido nadie; no se hace sin decirlo.
- **D4 · Borrador que sobreviva a cerrar:** no entra. Sería un estado nuevo de la factura (Parte L).

### Textos nuevos (SIN firma; nada se construye con ellos antes)

| id | texto propuesto | dónde |
|---|---|---|
| T1 | Abrir factura | primaria de la selección en modo factura (el par de R17 «Abrir presupuesto»); sustituye a R18 en esta pantalla |
| T2 | Del trabajo {título} · {n} partes · {m} gastos | tira encima del editor. Singular «1 parte», «1 gasto»; sin gastos, se omite su tramo |
| T3 | Cambiar lo elegido | botón de la tira, y salida del aviso R21 en el editor |

Se retiran con la revisión vieja: R18 (en esta pantalla; el mismo texto sigue siendo el título del último
paso del editor) y R19. Siguen igual: R1, R3, R21, R23f y «Emitir factura».

### Checklist AB6 (del diseño; las capturas de después van con la obra)

- Antes/propuesta: `fotos-2014\antes\` (14 por ancho) y `fotos-2014\propuesta\` (las maquetas llevan la
  banda «MAQUETA SCRUM-2014 · no es producción»).
- Objetivos de 44 px: la barra usa `job-toolbar-btn-44` (medido en la maqueta: 44 px).
- Sin tokens ni clases nuevas: `gastos-trabajo-barra` (o su gemela), `alert info` y `btn-ghost btn-sm`.
- Pendiente para la obra: la matriz de dispositivos, el estado de error al cargar la plantilla, importes
  grandes en la tira, y medir que la tira se vea en el último paso. La sonda la vio en el DOM, pero queda
  por encima del scroll a 1280: en la obra va DENTRO de la cabecera del editor, no encima del layout.

### Lo que NO pude mirar

- Un trabajo con 2 o más partes elegibles a la vez: en la cuenta +qa no hay ninguno.
- El paso Condiciones del editor por dentro: «Continuar» lo pasó con sus valores por defecto.
- El comportamiento real de «Cambiar lo elegido»: en la maqueta es un botón sin función.

---

## SCRUM-2014b · Pieza 1 CONSTRUIDA: la pestaña «Facturas» con «Factura del trabajo» (S4)

**Medido contra:** `origin/main` = `b47621efcb772615fd55ac5e27d91c1cc408e602` · 2026-12-11T07:12:12Z

**Skill UI:** cargada (yaqu-premium-ui). Se cargó DESPUÉS de editar `public/` y no antes (ver A9). Se ha
revisado el cambio contra ella: 0 tokens nuevos, 0 `style=`, una regla CSS existente compartida con su gemela.

A9: sin fallo que generalice — cargué la skill UI después de editar public/ en vez de antes; la norma ya existe (sesion-4.md, SCRUM-811) y 811c la exige en el registro, así que no sale lección nueva: se ha cumplido tarde y se dice aquí.

### La decisión, con su localizador

- `D:/MILLONARIO/cobroFlash/panel-yaqu/eventos.log`:
  `{"item":"decision-2014-facturar","respuesta":"opcion-1","texto":null,"fotos":[],"cuando":"2026-12-11T07:02:39.280Z"}`.
- La tarjeta (`tarjetas.json`, `decision-2014-facturar`) decía: «Hay 3 textos nuevos sin firmar («Abrir
  factura», «Del trabajo … · n partes · m gastos», «Cambiar lo elegido»): firmarlos es elegir esta opción.
  Cambiar cómo se emite necesita tu sí aparte; lo construye S1». Por eso: **T1-T3 quedan FIRMADOS por el
  fundador** con esa línea (lo confirma el orquestador por SendMessage, 11-dic ~07:10Z). Esta pieza no los
  usa: se registran en `docs/microcopy/` cuando entren en el código, con la Pieza 2.
- **El sí para cambiar la emisión NO está.** La Pieza 2 (editor con lo elegido) necesita que
  `POST /admin/jobs/:id/facturar` acepte las líneas editadas y las condiciones: hoy `leerCuerpo`
  (`facturaDelTrabajo.ts`) solo lee `{parteIds, gastos:[{id,precio,tipoIva}]}` y rehace las líneas de los
  partes. Emitir por `POST /admin/invoices` (factura suelta) no marca partes ni gastos: doble cobro. Regla 40
  → STOP, avisado al orquestador (11-dic 07:06Z); él sube la tarjeta. Si llega el sí: S1 el contrato, y luego S4
  el editor. **No se ha construido nada de la Pieza 2.**

### Qué cambia (Pieza 1)

| fichero | cambio |
|---|---|
| `public/dashboard/js/jobDetailView.js` | `facturaTrabajoBtn` se crea con la MISMA veta (admin + `appDocumentoSuelto === 'factura'` + pantalla cargada), pasa a `btn-secondary`, y ya no va a `enCabecera`. La sección «Facturas» nace con `restantes.length || facturaTrabajoBtn`: barra `facturas-trabajo-barra` justo debajo del h3, y la lista solo si hay facturas. Sin texto de vacío. |
| `public/dashboard/js/jobActionsRegistry.js` | fuera `btnFacturaDelTrabajo`: ya no es acción de cabecera. |
| `public/dashboard/css/styles.css` | `.facturas-trabajo-barra` comparte la regla de `.gastos-trabajo-barra` (sin valores nuevos). |
| `tests/scrum2014-pestana-facturas.test.mjs` | nuevo: ①-⑥, con catálogo de 4 mutaciones. |
| `tests/scrum1980c-factura-del-trabajo-front.test.mjs` | **cambio de exigencia DECLARADO**: `montar` busca el botón en la pestaña «Facturas» (y exige que NO esté en el «⋯»), y ① exige que el registro ya NO lo declare. Lo demás de 1980c (selección, revisión, emisión, cruce 409, R23f) no se toca y sigue verde: la emisión es la de siempre. Su 1.ª mutación sigue aplicando (la veta conserva su texto). |

Textos: **0 nuevos**. R1 «Factura del trabajo» (SCRUM-1656 c.23292) y el h3 «Facturas», que ya existían.
Anti doble cobro: sin cambios, porque la selección y la emisión son las de 1980 (lo facturado no se elige, ②
de 1980c en verde).

### Rojo primero

`tests/scrum2014-pestana-facturas.test.mjs` sobre el código de main (con dist compilado): **4 de 5 `not ok`**
(①②, ③, ⑤, ⑥). ④ pasaba ya, porque es la veta de siempre (sin facturación o técnico, nada) y queda como
regresión. Después: 13/13 (2014 + 1980c).

Mutaciones: catálogo → `tests/scrum2014-pestana-facturas.test.mjs`.

### Verde, con su población

- Mutaciones (BASE sin mutar en verde: 5/5 y 8/8): las 4 de `scrum2014` y la 1.ª de `scrum1980c` **MUEREN**
  (5/5). `jobDetailView.js` queda con el mismo SHA-256 antes y después.
- Vecinos: 74 ficheros (los que leen `JOB_ACTION_REGISTRY`, la ficha `renderJobDetailView`, la sección
  `facturas`, `data-emision-de-todo-el-trabajo` o `gastos-trabajo-barra`, más 1980 ×4, 1998, 1898b, 1768 ×2,
  1979 y 601) → **671 tests: 668 pass · 0 fail · 3 skip**. Los 3 saltos son `sin LIBRO_PG_URL (banco
  desechable)` (1938, 1945, fotos del trabajo), ajenos a esta pieza. 2017 no tiene test en `main`.
- `npm run guards:entrada` 187/187 · `npm run pre-push` 187/187 + 170/170.

### Entrega

| aceptación (literal del encargo) | dónde se ve |
|---|---|
| «La pestaña "Facturas", como diga tu diseño» (Pieza 1: siempre visible para admin con facturación, R1 dentro, fuera del «⋯») | `tests/scrum2014-pestana-facturas.test.mjs` ①-⑥ · en yaqu.app tras el merge: ficha del trabajo 77 (+qa/46), pestaña «Facturas» |
| «"Factura del trabajo" abre el EDITOR de factura de siempre, relleno con lo elegido, y NO emite de una» | **NO HECHO** → STOP regla 40: espera el sí del fundador para cambiar `/facturar` (S1) y después el editor (S4). Tarjeta del orquestador |
| «Anti doble cobro: lo facturado no se puede elegir» | sin cambios: `tests/scrum1980c-factura-del-trabajo-front.test.mjs` ② |
| capturas antes/después (AB6) | antes: `D:\MILLONARIO\cobroFlash\v1-11-propuesta\fotos-2014\antes\` · **después: NO HECHO**, se hacen en yaqu.app tras el merge (la rama no está empujada) |

### Antes del push (11-dic) · merge de `origin/main` y un rojo MÍO que los vecinos de arriba no cazaron

- Merge de `origin/main` `5d81945ad` (entra SCRUM-2015, solo servidor y tests): **sin conflictos**.
- Vecinos ampliados a 179 ficheros (los que nombran `jobDetailView`, `JOB_ACTION_REGISTRY`, `jobs.routes`,
  `facturasPorSuDocumento`, 2015 o 1980): cayó **SCRUM-319 «ninguna sección se pinta vacía»**. Era de esta
  pieza, no de main: su comprobación casa en `701aba649~1` y no en `701aba649`. Yo había escrito
  `if (restantes.length || facturaTrabajoBtn)`, y 319 exige que la sección de lo que queda compruebe que queda
  algo. **Se arregla el código, no el test (regla 41):** la LISTA se monta solo si quedan facturas y la sección
  solo si hay lista o botón. Lo que se ve es idéntico.
- Dos mutaciones de mi catálogo vivían en las líneas reestructuradas (①② y ⑤): **re-ancladas**, la misma
  mutación sobre la línea nueva. Las dos vuelven a MORIR.
- Después: vecinos 179 ficheros → **1515 tests: 1477 pass · 0 fail · 38 skip** (todos `sin QA_DB_TEST=1 ni
  LIBRO_PG_URL`) · mutaciones 2014 + 1980c **8/8 mueren** · 2014 + 319 + 1980c 26/26.

---

## SCRUM-2014 Pieza 2 · SERVIDOR: «Factura del trabajo» emite con lo EDITADO (S1) · rama `scrum-2014-emision-con-lo-editado`

**Medido contra:** `origin/main` = `5b11edba91016a6eb6a75d76a20b49857b3eea90` · 2026-12-11T09:53:17Z

**Skill:** `yaqu-verifactu-sif` cargada, pero **DESPUÉS** de modificar el camino y no antes (ver A9). El
cambio se ha revisado contra ella: `emitInvoice`, el sellado y la huella no se tocan; solo se da de alta
(regla 29); no hay XAdES ni ningún texto fiscal.

A9: sin fallo que generalice — cargué la skill obligatoria del camino de emisión después de editar `facturaDelTrabajo.ts` en vez de antes; la norma ya existe (CLAUDE.md, skills locales) y se ha cumplido tarde: se dice aquí.

### El GO, con su localizador

- `D:/MILLONARIO/cobroFlash/panel-yaqu/eventos.log`:
  `{"item":"go-emision-2014","respuesta":"go",…,"cuando":"2026-12-11T07:16:53.401Z"}`. La tarjeta, según la
  cita del orquestador: «S1 cambia la emisión de «Factura del trabajo» para que acepte lo que edites, con
  el mismo candado contra cobrar dos veces, todo de una vez. Y después S4 conecta el editor.» GO para
  **MODIFICAR** el camino de emisión (regla 40), **solo en este alcance**.
- D1 = **opción 1** (`decision-2014-facturar`, «opcion-1», 07:02:39.280Z). En el editor se cambia TODO:
  precio, cantidad, concepto, IVA, descripción, descuento, quitar y añadir líneas, y las condiciones.

### Decisión: el MISMO endpoint, no uno hermano

`POST /admin/jobs/:id/facturar` gana un **modo editado**, y lo que lo activa es que el cuerpo traiga
`lines`. Sin `lines` funciona el **modo de siempre**, intacto (es el que usa la pantalla de hoy hasta que
S4 conecte el editor; `scrum1980b` lo sigue fijando, 12/12). Por qué no uno hermano:
- **El candado vive en UN sitio.** Los dos modos comparten la misma tx, el mismo WHERE (partes
  `{firmado, invoiceId:null}`, gastos `{invoiceId:null}`, 0 albaranes) y el mismo origen `C7-trabajo`. Con
  dos rutas habría dos copias del candado, y eso son dos sitios donde pueden divergir.
- **No hay ruta nueva que declarar.** La puerta (solo admin), la declaración de rutas y el censo ya cubren
  esta. Con una nueva, cada uno pediría su fila.

### El CONTRATO (para S4)

```
POST /admin/jobs/:id/facturar          (solo admin; técnico → 403)
{
  "parteIds":   [number],              // los partes ELEGIDOS (pueden ir vacíos si hay gastos)
  "gastoIds":   [number],              // los gastos ELEGIDOS (sin precio: el precio va en su línea)
  "lines": [                           // LO QUE MANDA EL EDITOR, tal cual lo compone cuerpoDelDocumentoSuelto
    { "concept": string, "qty": number, "price": number, "tax": number /* FRACCIÓN: 0.21 */,
      "description"?: string, "dto"?: number /* % */ }
  ],
  "payMethods"?: ["card"|"bizum"|"transfer"],   // ausente = las formas activas hoy (como la suelta)
  "dueDate"?:    ISO-8601 | null,               // ausente = a 30 días · null = sin vencimiento
  "customerId"?: number                         // opcional; si viene, TIENE que ser el del trabajo
}
```
Es exactamente el cuerpo de `POST /admin/invoices` más `parteIds` y `gastoIds`. S4 puede reutilizar
`documentoSuelto.cuerpoDelDocumentoSuelto(...)` y añadirle las dos listas.

**Qué hace el servidor:**
1. Valida las líneas, el vencimiento y las formas de pago con **`validarFacturaSuelta`**, la misma regla
   que la factura suelta. El descuento se aplica y el precio queda neto, como en la suelta.
2. Comprueba que los partes y gastos elegidos sean seleccionables **según `facturableDelTrabajo`**, la
   misma regla que pinta la pantalla.
3. Emite con **ESAS líneas**. No rehace las del parte.
4. En la **misma transacción** marca facturados **solo los elegidos**. La marca sigue a la elección, no al
   texto de las líneas: un parte elegido cuya línea se ha quitado queda facturado, y uno NO elegido cuya
   línea se ha copiado sigue libre (es lo de D1-A; ver «Para S4» abajo).
5. Sella fuera de la tx, como siempre.

**Respuestas:**

| código | cuerpo | cuándo |
|---|---|---|
| 201 | `{ ok: true, factura: { id, number, total, currency }, veriFactu }` | emitida; partes y gastos elegidos marcados |
| 400 | `{ error: 'invalid_id' }` | id del trabajo fuera de la columna |
| 400 | `{ error: 'invalid_body' }` | listas mal formadas o con repetidos; `lines` junto con `gastos` (los dos modos mezclados); `gastoIds` sin `lines` |
| 400 | `{ error: 'lineas_invalidas' \| 'vencimiento_invalido' \| 'formas_de_pago_invalidas' }` | lo rechaza `validarFacturaSuelta` (sin `message`: el editor ya tiene el suyo) |
| 403 | — | no es admin |
| 404 | `{ error: 'not_found' }` | trabajo inexistente o de otro negocio |
| 409 | `{ error: 'nada_que_facturar' }` | ni partes ni gastos elegidos |
| 409 | `{ error: 'facturacion_no_disponible' }` | modo `receipt` (regla 24) |
| 409 | `{ error: 'trabajo_sin_cliente' }` | el trabajo no tiene cliente |
| 409 | `{ error: 'cliente_distinto_del_trabajo' }` | **nuevo**: `customerId` distinto del del trabajo |
| 409 | `{ error: 'parte_no_seleccionable', parteId, motivo? }` / `{ error: 'gasto_no_seleccionable', gastoId }` | no es de este trabajo o de este negocio, o la regla no lo deja elegir |
| 409 | `{ error: 'trabajo_algo_ya_facturado', parteId? \| gastoId? }` | **ya facturado o en un albarán: NO se emite nada**. Sin id: lo pilló el candado dentro de la tx |
| 409 | `{ error: 'factura_sin_lineas' }` / `{ error: 'tipo_iva_no_emitible' }` | los portones de siempre, antes de pedir número |
| 409 | `{ error: 'causa_linea_no_emitible' }` | **nuevo en este camino**: una línea con `causa` (ver abajo) |

Errores: solo códigos, **0 textos nuevos** (regla 39). Ante `trabajo_algo_ya_facturado` el editor ya tiene
R21 y T3 «Cambiar lo elegido» (firmados).

### Lo que NO entra, dicho

- **ISP / `causa` S2: rechazada, con fallo cerrado.** El editor no manda `causa` (`quotesView.js:6125`,
  `lineasQueCobran`). Admitirla exigiría el portón ISP, que lee `tipoDestinatario`, y eso hace caer el
  trinquete **SCRUM-615** («quién LEE un campo con carga fiscal»). Lo medí: en la primera versión lo puse
  y 615 cayó. No he tocado la lista del trinquete (regla 41): he quitado el lector. Si un día se quiere ISP
  en la factura del trabajo, irá con su propio GO.
- **SCRUM-2018 no cae sola.** 2018 trata de una LÍNEA con `gastoId` de un gasto ya facturado que llega por
  el presupuesto o por la factura suelta. Este cambio cierra el doble cobro de los gastos en la factura
  DEL TRABAJO (por `gastoIds`, con el candado), pero no toca `/admin/invoices` ni los presupuestos. No se
  amplía: no tiene GO propio.
- Esquema: ninguno. Facturas emitidas: ninguna se toca (regla 29). `emitInvoice`: intacto.

### Para S4 (conectar el editor)

- En modo trabajo, «Emitir factura» llama a `POST /admin/jobs/:id/facturar` con el cuerpo de arriba, nunca
  a `/admin/invoices`.
- **El servidor no ata las líneas a los partes (D1-A).** Si el profesional quita de las líneas todo lo de un
  parte elegido, el parte queda facturado igualmente. La tira T2 («Del trabajo … · n partes · m gastos»)
  es la que dice qué queda marcado, así que la cuenta de la tira tiene que ser `parteIds`/`gastoIds`, no
  las líneas.

### Rojo primero

`tests/scrum2014-factura-del-trabajo-editada.test.mjs` contra `main` (dist compilado de `5b11edba9`):
**9 de 13 `not ok`**. ① (las dos), ③ ya facturado, ③ candado, ④ las dos y ⑤ las tres de portones caían.
Pasaban ya 4: ② lo no elegido, ③ el mismo envío dos veces, ③ suelo y ⑤ receipt o nada elegido. Pasaban
porque el código de hoy ignora `lines` y factura solo `parteIds`, así que las cuatro quedan como regresión.

### Verde, con su población

- `scrum2014` 13/13 + `scrum1980b` 12/12 = **25/25**.
- Mutaciones (BASE sin mutar en verde, 13/13 y 12/12): las 4 de `scrum2014` y las 4 de `scrum1980b`
  **MUEREN (8/8)**. `facturaDelTrabajo.ts`, con el mismo SHA-256 antes y después. Catálogo →
  `tests/scrum2014-factura-del-trabajo-editada.test.mjs`.
- Vecinos: 142 ficheros (los que nombran `facturaDelTrabajo`, `/facturar`, `jobs.routes`, `C7-trabajo`,
  `facturaSuelta`, `causaLineaEmitible`, `destinatarioIsp`, `formasDePagoACongelar`, 1980 o 2014) →
  **1243 tests: 1196 pass · 0 fail · 47 skip**. Los 47 saltos son de banco o de variable de entorno
  (`QA_DB_TEST`, `LIBRO_PG_URL`, `SERIE_PG_URL`, `TRAMOS_PG_URL`, `BOT_SUITE_TEST`), y uno «NO MEDIDO» de
  J3f que solo mide en Linux.
- Medido aquí y no en yaqu.app: la rama no está empujada. La verificación en producción (+qa/46) toca
  cuando S4 conecte el editor. 🔴 Ojo: hoy NADIE EMITE en +qa/46 (SCRUM-2035).

---

## SCRUM-2014c · Pieza 2 · PANTALLA: «Abrir factura» abre el editor y emite lo EDITADO por `/facturar` (S4) · rama `scrum-2014-pieza2-editor-emite`

**Medido contra:** `origin/main` = `b2703a7ecd341692fab951de8a15dd98e1adb159` · 2026-12-11T12:30:13Z

**Skill UI:** cargada (yaqu-premium-ui), ANTES de tocar `public/`. 0 tokens nuevos, 0 `style=`, 0 reglas CSS nuevas:
la tira usa `alert info` + `alb-confirmar-fila` y su botón `btn-ghost btn-sm job-toolbar-btn-44` (44 px, medido).

A9: sin fallo que generalice — escribí la aserción «sin panel "+ Gastos de este trabajo"» contra un marcador que el panel no usa (`gastosDelTrabajo` en vez de `data-panel="gastos-del-trabajo"`); la cazó su mutante, que VIVÍA. Arreglado con el marcador real y su control positivo (sin `emitir`, el panel sí se monta). La norma ya existe (A3: un cero no es «está limpio», todo barrido lleva control positivo).

### El encargo y las decisiones, con su localizador

- Encargo del orquestador a S4, 11-dic (MODO NORMAL desde 12:08:41Z): conectar en pantalla la Pieza 2 con el
  contrato de arriba («Pieza 2 · SERVIDOR», #3638 `ca615a9e6`). Solo pantalla: el camino de emisión del
  servidor no se toca (regla 40), nada de esquema, ni textos ni estados nuevos.
- D1 = opción 1 y **T1-T3 firmados por el fundador**: `decision-2014-facturar` = «opcion-1»
  (`eventos.log`, 2026-12-11T07:02:39.280Z), transcrito en **SCRUM-2014 c.23410**; registro
  `docs/microcopy/2026-12-11-SCRUM-2014-abrir-factura.md`.
- Que «Emitir factura» del editor, en modo trabajo, emita por `/facturar` es «sí: decide qué emisor se usa» en la
  tabla de arriba, dentro del GO `go-emision-2014` (07:16:53.401Z, SCRUM-2014 c.23382).

### Qué cambia

| fichero | cambio |
|---|---|
| `public/dashboard/js/presupuestoDelTrabajo.js` | En modo factura la primaria es **T1 «Abrir factura»** (fuera R18 de esta pantalla). `abrirEditor` sustituye a `revisar`: esconde la selección (no la borra), monta `renderQuotesView(zona, {deTrabajo:{jobId, customerId, emitir}, lines}, true)` DENTRO de la ficha (el hash no cambia) con las líneas de los partes y gastos elegidos (IVA del gasto en fracción), y cuelga en la cabecera del editor la tira **T2** + **T3**, con **R21** escondido. `emitir(cuerpo)` = `opc.emitir({...cuerpo, parteIds, gastoIds})`. Ante 409 `trabajo_algo_ya_facturado`: R21 visible y marca el error como atendido. T3 sin cruce vuelve a la selección con lo marcado; tras el cruce, la recarga. Fuera R19 y la revisión de solo lectura. `TEXTOS_FACTURA_DEL_TRABAJO`: `abrir`, `delTrabajo`, `cambiar` (fuera `revisar`); fuera `cancelar` de los reutilizados (ya no se usa). |
| `public/dashboard/js/quotesView.js` | `emitirDelTrabajo` = `template.deTrabajo.emitir` **solo en documento suelto**. Con él: el alta usa esa función en vez de `POST /admin/invoices` (mismo cuerpo de `cuerpoDelDocumentoSuelto`, misma respuesta, mismo destino: la ficha de la factura); no monta el panel «+ Gastos de este trabajo» (el servidor marca lo ELEGIDO, no lo que llega en las líneas: un gasto metido por ahí saldría cobrado y seguiría libre); y un error atendido por el trabajo no pinta el aviso genérico y deja «Emitir» apagado. El presupuesto y la factura suelta no cambian. |
| `public/dashboard/js/jobDetailView.js` | pasa `titulo: job.titulo` a la pantalla (para T2). |
| `tests/scrum2014c-editor-factura-del-trabajo.test.mjs` | nuevo: ①-⑥, catálogo de 5 mutaciones. |
| `tests/scrum1980c-factura-del-trabajo-front.test.mjs` | **cambio de exigencia DECLARADO** (abajo). |
| `tests/scrum601-copy-del-documento-vs-flag.test.mjs` | **re-anclaje 172 → 171 DECLARADO** (abajo); pide el sí del orquestador. |
| `docs/master/evidencias/SCRUM-2014/banco-editor.mjs` | banco de navegador (yaqu.app +qa/46, solo GET; `/facturar` contestado en la máquina). |

**Errores, solo con los códigos del contrato y 0 textos nuevos:** `trabajo_algo_ya_facturado` → R21 (firmado) +
T3; cualquier otro (400 `lineas_invalidas`…, 409 `cliente_distinto_del_trabajo`, `nada_que_facturar`, 5xx…) → el
aviso de siempre del editor (`mensajeDelServidor(e) || rotulosDelDocumento.errorAlEmitir()`) y se puede reintentar.

### Cambios de exigencia, declarados

- **`scrum1980c`**: sus casos ③ («Revisar y emitir» no emite / R19 / cuerpo `{parteIds, gastos}`), «Cancelar»,
  ④ (cruce) y el del error genérico probaban la revisión de solo lectura, que el diseño firmado retira. **Se
  mudan a `scrum2014c`** con la misma exigencia o más: abrir no emite (①), «Emitir factura» manda lo EDITADO con
  `parteIds`/`gastoIds` a `/facturar` y lleva a la factura (②), cruce con R21 + «Emitir» apagado + recarga, ahora
  por T3 (④), error genérico y reintento (⑤), volver sin emitir con lo marcado (⑥). En ② de 1980c, «Revisar y
  emitir» ×1 pasa a «Abrir factura» ×1 y «Revisar y emitir» ×0; en ⑤, el recuento de la primaria cuenta T1. Sus
  mutaciones de ③ (anclada al cuerpo viejo, que ya no existe) y ④ se van con sus casos: en 2014c, la de ④ igual
  y la de ③ sustituida por la de `gastoIds`.
- **`scrum601`** (censo de copy vs flag): ③ «a pelo» 172 → 171. **MEDIDO por CONJUNTOS** con `censoCopy` sobre
  `origin/main` `b2703a7ec` (8/12/172, el ancla de antes: control positivo) y sobre la rama (8/12/171): **sale una
  fila y solo una, R19** (`presupuestoDelTrabajo.js`), y **no entra ninguna**. Nada pasa de «flag» a «a pelo».
  Mismo caso que los re-anclajes de su historial (1780, 1899, 1980): **pedido al orquestador en la entrega**.

### Rojo primero

`tests/scrum2014c-editor-factura-del-trabajo.test.mjs` sobre el código de `main` (dist compilado de `b2703a7ec`):
**6 de 6 `not ok`**, todos por la razón correcta (la ficha monta; falta T1 «Abrir factura» / R18 sigue ahí).

Mutaciones: catálogo → `tests/scrum2014c-editor-factura-del-trabajo.test.mjs`.

### Verde, con su población

- `scrum2014c` 6/6 · `scrum1980c` 4/4 · `scrum1980` (presupuesto del trabajo) 9/9 = **19/19**.
- Mutaciones (BASE sin mutar en verde: 6/6 y 4/4; runner que restaura los BYTES y lo comprueba): las 5 de
  `scrum2014c` y las 2 de `scrum1980c` **MUEREN (7/7)**. En la primera pasada la del panel de gastos VIVÍA (A9).
- Vecinos: 316 ficheros (los que nombran `quotesView`, `presupuestoDelTrabajo`, `jobDetailView`,
  `renderQuotesView`, `renderJobDetailView`, `cuerpoDelDocumentoSuelto`, `/facturar`, 1980, 2014, SCRUM-601,
  `_microcopy` o leen todo `public/dashboard/js`), 11 lotes, 0 ciegos → **2810 tests: 2787 pass · 2 fail · 21
  skip** ANTES de este registro y del re-anclaje: los 2 fallos eran `scrum601` (el re-anclaje de arriba) y
  `scrum1340` (este registro no existía). La cifra de después, en «Antes de entregar».

### Verificación en navegador (local; NO se emite nada)

`node docs/master/evidencias/SCRUM-2014/banco-editor.mjs <salida> 77 [--arbol <rama>]`: yaqu.app, cuenta +qa
(merchant 46), trabajo 77, a **390 y 1280**. Solo GET: todo lo demás se ABORTA, y `POST /admin/jobs/77/facturar`
se CONTESTA en el navegador (la petición no sale de la máquina). Las piezas de la rama se sirven desde el árbol.
Fotos y `medida-{antes,despues}.json` en `D:/MILLONARIO/cobroFlash/qa-capturas/2014-p2/` (fuera del repo).

| | 390 | 1280 |
|---|---|---|
| antes: primaria de la selección | «Revisar y emitir» 173×44 | igual |
| después: primaria | «Abrir factura» 148×44 | igual |
| el editor se monta en la ficha, mismo hash, selección escondida | sí | sí |
| tira (en la cabecera del editor) | «Del trabajo Cliente de pruebas QA · 1 parte», T3 137×44, sin desborde | igual |
| cliente preseleccionado · líneas del parte 12 · sin panel de gastos | 83 · 4 · sí | igual |
| cuerpo enviado tras subir un precio de 25 a 26 | `{customerId:83, lines:[{…"price":26…}, …], payMethods:["card","bizum"], dueDate, parteIds:[12], gastoIds:[]}` | igual |
| 201 simulado | va a `#invoice-detail/225` (una factura ya existente; solo GET) | igual |
| 409 `trabajo_algo_ya_facturado` | R21 visible, «Emitir» apagado, sin aviso genérico; T3 recarga la lista | igual |
| 409 `cliente_distinto_del_trabajo` | «No hemos podido emitir la factura. Inténtalo otra vez.», «Emitir» activo; T3 vuelve con lo marcado | igual |
| desborde horizontal de la página | no | no |
| errores de página | 0 (en consola, solo la baliza POST abortada y el 409 simulado) | igual |

### Lo que NO entra, o queda abierto

- **Cliente cambiado en el editor**: el servidor contesta 409 `cliente_distinto_del_trabajo` y la pantalla da el
  aviso genérico, sin decir por qué. Decirlo pediría un texto nuevo (o bloquear el selector de cliente, que es
  tocar el editor común): **no se hace sin firma**. Propuesto al orquestador.
- **Trabajo sin título**: T2 sale «Del trabajo · 1 parte» (se omite el hueco del título). **0 partes** (solo
  gastos): «Del trabajo X · 0 partes · 1 gasto», literal de la plantilla firmada (solo se firmó omitir el tramo de
  gastos). Los dos, a confirmar por el orquestador.
- A 1280 el texto de la tira queda un poco más alto que el centro del botón T3 (`alb-confirmar-fila` no centra en
  vertical). Sin CSS nuevo; queda anotado.
- La verificación en yaqu.app tras el merge será **solo GET y pantallas, sin pulsar «Emitir»** (+qa/46 en modo
  fiscal, SCRUM-2035). La emisión real la prueban el banco de tests y el CI.

### Antes de entregar

- Después de los vecinos solo cambiaron el ancla de `scrum601`, el control positivo de `scrum2014c` ① y este
  registro. Se re-corrieron los que caían, con este registro escrito: `scrum601` + `scrum1340` + `scrum811c` **32/32**.
  El resto de la población de vecinos no lee ninguno de esos tres ficheros de test.
- `npm run guards:entrada` **187/187** · `npm run pre-push` **verde** (39 ficheros: guards 187/187 y los que
  tumban 170/170, 0 hallazgos, 0 ciegos).
- **Sin empujar**: el push espera el sí nominal del fundador, que pide el orquestador.
- Re-anclaje de `scrum601` **firmado** por el orquestador por delegación del fundador: SCRUM-1656 **c.23411**.
  Cambio de exigencia de `scrum1980c` aceptado. Empujado con el GO del fundador (#3640).

### El CI de #3640 (punta `b63f10f2c`): dos rojos de declaración que `pre-push` no mira

- `scrum719` (`censo:mudez`): el veredicto guardado no cubría `scrum601`, que cambió. Se regenera con
  `npm run censo:mudez -- --escribir` (1 ficha medida ahora: VIVO) y se commitea `tests/_veredicto-mudez.json`.
- `scrum810` (suelo contra la base de fusión): `scrum1980c` baja de 4 a 2 declaraciones. Es la mudanza declarada de
  arriba, así que se apunta en `RETIRADAS_A_PROPOSITO` (`scripts/_suelo-contra-main.mjs`) con su motivo.
- Después: 719 + 810 + 810b + 601 + 2014c + 1980c **67/67**. Ni el código ni los tests de la pieza cambian.

---

## SCRUM-2014d · «Facturar el trabajo» de «Lo que falta» abre la FACTURA DEL TRABAJO, no Albaranes (S2) · rama `scrum-2014d-facturar-el-trabajo-a-la-factura`

**Medido contra:** `origin/main` = `13994ea77e8b3f1db4c00ea60625aaf39cad21ab` · 2026-12-11T14:56:02Z

**Skill UI:** cargada (yaqu-premium-ui), ANTES de tocar `public/`. 0 CSS, 0 tokens, 0 `style=`, 0 componentes: es un
cambio de destino de un botón que ya existe.

A9: sin fallo que generalice — en esta pieza no se me torció nada medido; lo de esta tanda (un filtro de comentarios propio, el banco con el «⋯» del paso anterior abierto) está en el registro de SCRUM-2010e.

### El encargo, con su localizador

- Encargo del orquestador a S2, 11-dic («restos de pantalla de Trabajos»), tarea 3: **SCRUM-2014 c.23394 ①** (S6).
  En «Lo que falta», bajo «1.556,06 € aceptados y sin facturar», «Facturar el trabajo» llevaba a la pestaña
  «Albaranes» («Aún no hay albaranes.»). Tiene que llevar a la factura del trabajo (la selección con «Abrir factura»
  de 2014c). **SOLO navegación de pantalla**; si exigía tocar el servidor o el camino de emisión, parar (regla 40).
- Fuera de este encargo y NO tocado: c.23394 ② (el panel no ofrece lo aceptado del presupuesto: camino de emisión,
  decisión y GO aparte) y ③ (la pestaña «Facturas» vacía sin estado vacío: necesita texto firmado).

### Por qué basta con navegar (regla 40)

El comentario del código explicaba el destino viejo: sin ninguna factura, la sección «Facturas» no se pintaba. Desde
SCRUM-2014b (Pieza 1) la pestaña existe también sin facturas cuando ofrece «Factura del trabajo». Así que el hueco
abre esa pestaña y **pulsa su botón**, buscado por su gancho (`data-emision-de-todo-el-trabajo`). No cambia el botón,
ni su veta (solo admin, solo con `appDocumentoSuelto === 'factura'`), ni `renderPresupuestoDelTrabajo`, ni el emisor
(`POST /admin/jobs/:id/facturar`), ni el servidor. Emitir sigue siendo «Emitir factura» del editor, dos pasos más allá.

### Qué cambia

| fichero | cambio |
|---|---|
| `public/dashboard/js/jobDetailView.js` | en el `click` de los huecos de «Lo que falta»: con `accion === 'facturar-el-trabajo'` y el botón «Factura del trabajo» presente, `abrirSeccionDeLaFicha(Facturas)` + `click()` de ese botón. Sin ese botón (técnico, o sin facturación), el destino de antes: Albaranes. El comentario viejo («va a ALBARANES porque Facturas no está pintada») se sustituye por el porqué de ahora. |
| `tests/scrum2014d-facturar-el-trabajo-a-la-factura.test.mjs` | nuevo: ① y ②, catálogo de 4 mutaciones. |

**Textos nuevos: 0. Estados nuevos: 0.** Servidor y camino de emisión: 0 líneas.

### Rojo primero

`tests/scrum2014d-facturar-el-trabajo-a-la-factura.test.mjs` con el `jobDetailView.js` de `origin/main` (dist compilado):
① **rojo** por la razón correcta («"Facturar el trabajo" no abre la factura del trabajo»); ② verde, a propósito: es la
red de lo que NO debe cambiar (sin facturación, sigue llevando a Albaranes).

Mutaciones: catálogo → `tests/scrum2014d-facturar-el-trabajo-a-la-factura.test.mjs`.

### Verde, con su población

- `scrum2014d` 2/2.
- Mutaciones (BASE sin mutar 2/2; runner que aplica cada una, corre SOLO el test que la declara y restaura los BYTES
  comprobándolo con `Buffer.compare`): **4/4 MUEREN** (la rama no se toma · no se pulsa el botón · no se abre la
  pestaña Facturas · sin botón, no cae a Albaranes).
- Vecinos: 458 ficheros (los que nombran `jobDetailView`, `presupuestoDelTrabajo`, `jobCobroHuecos`,
  `facturar-el-trabajo` o montan `_banco-vistas`), 12 tandas de 40, 0 ciegas → **3720 tests: 3708 pass · 0 fail ·
  12 skip**. Los saltos son de banco: los ficheros gateados por `LIBRO_PG_URL`/`QA_DB_TEST` que ya salían en los
  vecinos de 2010e están en esta lista (el TAP de esta pasada no se releyó).

### Verificación en navegador (local; NO se escribe nada)

Banco de SCRUM-2010e, `docs/master/evidencias/SCRUM-2010/banco-pestanas-agendado-facturar.mjs <salida> 86 112
[--arbol <rama>]` (vive en la rama `scrum-2010e-pestanas-y-agendado`): yaqu.app, cuenta +qa (merchant 46), trabajo 112
(el del caso de S6: presupuesto #18 aceptado, 1.556,06 €, ninguna factura), a **390 y 1280**. Chrome sin
`--force-color-profile=srgb`. Todo lo que no es GET se ABORTA y se apunta: 6 veces `POST /admin/entorno` al cargar,
ninguna de un botón. Se pulsa «Facturar el trabajo» (navega) y NADA más: ni «Abrir factura» ni «Emitir». El «antes» es
producción (`/health` = `d2b773ed1`). Fotos y medidas en `D:/MILLONARIO/cobroFlash/qa-capturas/2010e/antes/` y
`D:/MILLONARIO/cobroFlash/qa-capturas/2014d/despues/` (fuera del repo).

| | 390 | 1280 |
|---|---|---|
| antes: tras «Facturar el trabajo» | pestaña **Albaranes**, «Aún no hay albaranes.» | igual |
| después: tras «Facturar el trabajo» | **«¿Qué entra en la factura?»** con «Abrir factura» | igual |
| desborde de la página · errores de página | no · 0 | no · 0 |

### Lo que NO entra

- c.23394 ②: el panel sigue sin ofrecer lo ACEPTADO del presupuesto (en el 112 solo salen el parte sin firmar y el
  gasto, «Base 0,00 €»). Es qué se puede facturar desde el trabajo: camino de emisión → S1 + diseño S4, con GO.
- c.23394 ③: la pestaña «Facturas» vacía sin estado vacío → texto firmado primero.
- En yaqu.app, tras el merge: solo GET. +qa/46 está en modo fiscal (SCRUM-2035): nadie emite ahí.

### Antes de entregar

- `npm run pre-push` **verde** (39 ficheros: guards:entrada 17 y los que tumban 22, 0 hallazgos, 0 ciegos). Con el
  test, los de declaración que tumbaron el CI de 2014c (`scrum719`, `scrum810`, `scrum810b`), el censo de textos
  `scrum601` y los 5 de árbol entero que solo corren en el CI (195, 414, 694, 710b, 737): **97/97**.
- Los 275 tests que barren el árbol (`readdirSync`, `ls-files`, `globSync`…), 7 tandas, 0 ciegas: **2464 tests: 2457
  pass · 1 fail · 6 skip**. El fallo es `scrum351` (topología de `node_modules`): recorre todos los worktrees de ESTA
  máquina y encuentra 30 `node_modules` rotos de otras sesiones. Es del entorno: sale igual en el árbol de
  SCRUM-2010e, y en el CI no hay otros worktrees.
- **Sin empujar**: el empuje lo hace el orquestador tras revisar el diff.

---

## SCRUM-2014e · El estado vacío de la pestaña «Facturas» de un trabajo: «Aún no hay facturas.» (S2) · rama `scrum-2014e-facturas-vacia`

**Medido contra:** `origin/main` = `908a9bffb8671d5fa935997f095bb61aaa870cde` · 2026-12-11T16:49:27Z

**Skill UI:** cargada (yaqu-premium-ui), ANTES de tocar `public/`. 0 CSS, 0 tokens, 0 `style=` nuevos, 0 componentes:
reutiliza `parrafoVacioDeSeccion`, el mismo párrafo del vacío de Partes y Albaranes.

A9: aviso → cicatriz S2 «Un instrumento que muta el árbol no se lanza para ver su ayuda: `meta-guard-mutaciones.mjs --help` arrancó el censo entero y le corté la salida a medias» — no se pudo comprobar: ningún guard ve qué lanzo ni con qué banderas; el árbol quedó limpio (`git status` y `git diff` con solo mis cambios), pero por suerte.

### El encargo, con su localizador

- Encargo del orquestador a S2, 11-dic (tarde): **SCRUM-2014 c.23394 ③** (S6). La pestaña «Facturas» de un trabajo sin
  facturas enseñaba el botón «Factura del trabajo» y nada más; «Partes» y «Albaranes» sí dicen su vacío.
- Paso 1 (medir y proponer, sin construir): yaqu.app, +qa/46, trabajo 112, solo GET, a 390 y 1280 → propuesta
  «Aún no hay facturas.», bajo la barra del botón.
- **Firma:** el orquestador, por delegación del fundador: **SCRUM-1656 comentario 23448** (leído en Jira antes de
  tocar nada). Ficha: `docs/microcopy/2026-12-11-SCRUM-2014-facturas-vacia.md`.
- Fuera y NO tocado: c.23394 ② (lo aceptado del presupuesto en la factura del trabajo: camino de emisión, GO del
  fundador). El texto, a propósito, no dice dónde se factura lo aceptado.

### Qué cambia

| fichero | cambio |
|---|---|
| `public/dashboard/js/jobDetailView.js` | `ROTULOS_PARTES.vacioFacturas` con su marca `// APROBADO por el orquestador por delegación del fundador … (SCRUM-1656 comentario 23448)`; en la sección Facturas, `else factSec.appendChild(parrafoVacioDeSeccion(…))` cuando no hay lista. El vacío NO crea la sección (SCRUM-319: solo con lista o botón). El comentario que explicaba la ausencia del vacío («SIN texto de vacío … sin firmar») se sustituye por el porqué de ahora. |
| `tests/scrum2014e-facturas-vacia.test.mjs` | nuevo: ① ② ③, catálogo de 4 mutaciones. |
| `docs/microcopy/2026-12-11-SCRUM-2014-facturas-vacia.md` | ficha nueva, cita c.23448. |
| `docs/master/evidencias/SCRUM-2014/banco-facturas-vacia.mjs` | banco de navegador (antes/después). |
| `docs/equipo/cicatrices/S2.md` | la cicatriz de la A9. |

**Textos nuevos: 1 (firmado). Estados nuevos: 0.** Servidor, esquema y camino de emisión: 0 líneas.

### Rojo primero

`tests/scrum2014e-facturas-vacia.test.mjs` con el `jobDetailView.js` de `origin/main`: ① **rojo** por la razón
correcta («la pestaña Facturas vacía no dice «Aún no hay facturas.»»); ② y ③ verdes, a propósito: son la red de lo
que NO debe cambiar (con una factura no sale el vacío; sin facturas ni botón no hay sección). El banco lleva control
positivo: antes de juzgar, exige ver el vacío hermano «Aún no hay albaranes.».

Mutaciones: catálogo → `tests/scrum2014e-facturas-vacia.test.mjs`.

### Verde, con su población

- `scrum2014e` 3/3.
- Mutaciones (BASE sin mutar 3/3; guion que aplica cada una, corre SOLO este test, exige que caiga el caso NOMBRADO y
  restaura los BYTES con `Buffer.compare`): **4/4 MUEREN** (sin el `else` · otro literal · el vacío también con
  lista · la sección sin condición).
- Vecinos + los de a mano, en una tanda: 116 ficheros (los 110 `tests/*.test.mjs` que nombran `jobDetailView` y los
  seis que el pre-push no corre: `scrum836`, `scrum411`, `scrum378`, `scrum719`, `scrum810`, `scrum810b`) → **1055
  tests: 1052 pass · 0 fail · 3 skip**. Los saltos: `scrum22` (gateado por `QA_DB_TEST`/`LIBRO_PG_URL`, de banco) y
  dos de `scrum759`/`scrum810b` («no pude materializar la base de fusión»: el `git archive` de la base no cuajó bajo
  la carga de la tanda). Esos dos ficheros, solos: **21/21, 0 skip**.
- El censo de convenio de microcopy (SCRUM-1157, lo corre `scrum1215i`): la hoja nueva sale `APROBADO` por la marca
  de SU línea; «fuera» 0 sobre 531 hojas. (Con una marca en minúsculas salía `SIN_COMENTARIO` y tumbaba `scrum1215i`:
  lo cazó la tanda de vecinos, y se corrigió la marca, no el censo.)

### Verificación en navegador (NO se escribe nada)

`docs/master/evidencias/SCRUM-2014/banco-facturas-vacia.mjs <salida> 112 [--arbol <rama>]`: yaqu.app, cuenta +qa
(merchant 46), trabajo 112 (presupuesto #18 aceptado, sin facturas), a **390 y 1280**, Chrome sin
`--force-color-profile=srgb`. Todo lo que no es GET se ABORTA y se cuenta: 2 × `POST /admin/entorno` al cargar, en
cada pasada; ningún botón pulsado salvo la pestaña «Facturas» (filtra en el cliente). El «antes» es producción
(`/health` = `908a9bffb`); el «después» sirve los 212 `public/dashboard/{js,css}` de la rama. Fotos y medidas en
`D:/MILLONARIO/cobroFlash/qa-capturas/2014e/{antes,despues}/` (fuera del repo).

| | 390 | 1280 |
|---|---|---|
| antes: pestaña Facturas | «Factura del trabajo» y nada más (0 párrafos) | igual |
| después: pestaña Facturas | «Factura del trabajo» y debajo **«Aún no hay facturas.»** (13 px, `rgb(106, 116, 110)`, el mismo gris del vacío de Albaranes) | igual |
| desborde de la página · errores de página | no · 0 | no · 0 |

### Antes de entregar

- `npm run pre-push` sobre el commit de la feature (`2fa4823d6`): **verde**, 39 ficheros (guards:entrada 17 y los que
  tumban 22), 170 tests, 0 hallazgos, 0 ciegos. La primera pasada de `guards:entrada` cayó en `scrum1294`: la frase
  de un aviso de cicatriz es el tramo ENTERO antes del «→», y yo citaba solo un trozo; se citó entero.
- Los seis que el pre-push no corre (836, 411, 378, 719, 810, 810b) van en la tanda de vecinos de arriba.
- Los 5 de árbol entero que solo corren en el CI (195, 414, 694, 710b, 737), a mano: **38/38, 0 skip**.
- **Sin empujar**: el empuje lo hace el orquestador tras revisar el diff.

## SCRUM-2014f · Las líneas del presupuesto ACEPTADO entran solas en la «Factura del trabajo» (S1) · rama `scrum-2014f-lineas-del-presupuesto`

**Medido contra:** `origin/main` = `7aa1e28ab251e176840260b543316cc9028ffcf7` · 2026-12-15T14:23:26Z (hora de GitHub)

**Skills:** `yaqu-verifactu-sif` y `yaqu-premium-ui`, cargadas el 15-dic al retomar, ANTES de tocar nada esta tanda; el código de servidor y de pantalla es del 11-dic (wip `4c7c1649a`). 0 CSS, 0 tokens, 0 `style=`, 0 componentes: la fila del gasto reutiliza `gastos-editor__fila--valorado` y el rótulo `TG.enPresupuesto` que ya existía.

A9: sin fallo que generalice — el ① de pantalla caía porque yo leía el texto de la FILA, y el banco de vistas no agrega `textContent` (lo dice su nota 4); se lee en el nodo del rótulo, y la norma ya está escrita en el propio banco.

### El encargo, con su localizador

- **SCRUM-2014 c.23394 ②** (S6): en la «Factura del trabajo» de un trabajo con presupuesto aceptado, la selección decía «Base 0,00 €» y el editor se abría sin sus líneas.
- **GO del fundador** para tocar el camino de emisión SOLO en esta pieza: «si-todo», 15-dic 13:22:51Z, tarjeta `go-1-11-cierre`, que me trajo el orquestador como punto A de la cola (antes: «sia todas las que veas necesarias», panel, 11-dic 18:11Z, para EMPEZAR).
- Sin esquema: 0 líneas en `prisma/schema.prisma`.

### Qué cambia

| fichero | cambio |
|---|---|
| `src/modules/jobs/domain/facturableDelTrabajo.ts` | `facturable.presupuesto`: solo el `Job.quoteId` aceptado, de una vez (plan ≤1 tramo), sin facturas con su `quoteId` (anuladas incluidas), sin suplidos, causa ni descuento C, y con sus gastos libres → `seleccionable`, o `motivo`. Trae sus líneas, número, base/total/IVA y los `gastoIds` que valora. Sin presupuesto, la respuesta es la de antes (sin la clave). |
| `src/modules/invoicing/domain/facturaDelTrabajo.ts` | **camino de emisión.** El modo editado acepta `presupuestoId` (el modo de siempre lo rechaza: `invalid_body`). Las líneas siguen siendo las del EDITOR (D1-A); el presupuesto solo dice qué se marca. La factura lleva su `quoteId` (lo que cuentan `/admin/quotes/:id/invoice` e `invoice-manual`). Dentro de la MISMA tx, `tomarCerrojoDeSerie` y el recuento de sus facturas ANTES de pedir número: con una ya emitida, 409 `trabajo_algo_ya_facturado` sin consumir número. Sus gastos se marcan con la factura y no se pueden elegir además por `gastoIds` (409). Código nuevo `presupuesto_no_seleccionable`, sin `message`: la pantalla no lo nombra y cae en su error genérico de siempre (0 textos). Huella, XML y remisión: 0 líneas. |
| `src/modules/expenses/domain/accesoAlGasto.ts` | `gastoIdDeLaLinea` pasa a `export`, sin cambiar su cuerpo: «valorado en» y «cobrado con» se leen con la misma regla. |
| `public/dashboard/js/presupuestoDelTrabajo.js` | con presupuesto `seleccionable`, el pie lo cuenta sin marcar nada, «Abrir factura» vale, su gasto sale «en el presupuesto {N}» sin casilla, el editor abre con SUS líneas delante de lo elegido y «Emitir factura» manda `presupuestoId`. No seleccionable o sin él: como antes. |
| `tests/scrum2014f-lineas-del-presupuesto.test.mjs` | servidor, 13 casos, catálogo de 5 mutaciones. |
| `tests/scrum2014f-lineas-del-presupuesto-front.test.mjs` | pantalla en el banco de vistas, 3 casos, catálogo de 3 mutaciones. |
| `tests/_censo-origen-factura.mjs` | el recuento del candado (`facturaDelTrabajo.ts::invoice.count#1`) censado `POBLACION`, como los de SCRUM-814: «facturas de ESTE presupuesto». Lo cazó `scrum289` en el `pre-push`, no la tanda de vecinos. |

**Textos nuevos: 0. Estados nuevos: 0. Esquema: 0.**

### Rojo primero

Los 4 ficheros de producto devueltos a `origin/main` (`git checkout origin/main --`), compilado, los dos tests, y restaurados desde HEAD (SHA-256 idéntico, build verde): **13 de 16 caen**. Quedan verdes, a propósito, los controles: «sin presupuesto, o sin aceptar, la respuesta es la de antes», «③ un presupuesto NO seleccionable no entra» (pantalla) y el SUELO del candado («sin carrera, el mismo envío SÍ factura»). El ③ «sin `presupuestoId` sale como antes» cae en `main` solo en su ÚLTIMA aserción, que lee `facturable.presupuesto` (la clave nueva); sus tres primeras (201, sin `quoteId`, el gasto sin marcar) pasan contra `main`.

Mutaciones: catálogo → `tests/scrum2014f-lineas-del-presupuesto.test.mjs` y `tests/scrum2014f-lineas-del-presupuesto-front.test.mjs`.

### Verde, con su población

- Los dos de 2014f: **16/16, 0 skip**.
- Mutaciones (BASE sin mutar 16/16; cada una aplicada, compilada, los dos ficheros, exige que caiga el caso NOMBRADO y restaura los bytes con SHA-256): **8/8 MUEREN** (servidor 5, pantalla 3).
- Vecinos: los 28 `tests/*.test.mjs` que nombran `facturaDelTrabajo`, `facturableDelTrabajo`, `accesoAlGasto`, `presupuestoDelTrabajo`, `/facturable` o `/facturar`, con `LIBRO_PG_URL` (banco desechable): **276 tests · 274 pass · 0 fail · 2 skip**. Los dos saltos son de `scrum1986` y declaran su motivo («la mitad del parte, carril J1, todavía sin arreglar»): no son de esta pieza.
- Tanda completa: NO corrida. El turno de memoria es de S5 (orquestador, 15-dic); la corre el CI.

### Antes de entregar

- `npm run pre-push`: **verde**, 39 ficheros (guards:entrada 17 y los que tumban 22), 0 hallazgos, 0 ciegos. La primera pasada cayó en `scrum289` (el recuento del candado sin censar): se censó, no se tocó el guard.
- A mano, los que el pre-push no corre y los de árbol entero del CI (419, 411, 1185, 710b, 836, 262, 414, 1480f, 195, 700, 719, 810, 810b, 601, 709, 1294, 694, 737, 1325, 1415, 378; 24 ficheros): **243/243, 0 skip**.
- CI de #3708, primer intento: cayó `scrum887` («no hay un SÉPTIMO consumidor de líneas de presupuesto fuera de la lista»). `facturableDelTrabajo.ts` llama dos veces a `stageLinesReconciled` sobre `lineasParaFacturar(q)`, o sea que sus líneas SÍ salen de la pieza, pero no estaba declarado. Se declara en `CAMINOS` (2 consumidores) y el suelo de caminos vistos pasa de 5 a 6: el juez lo examina ahora como a los demás, y su control sembrado sale rojo también sobre él. 10/10. **Regla 41:** no es relajar el guard: dar de alta un camino y subir el suelo lo ENDURECE (un fichero más bajo el juez); lo que exige no cambia. Aceptado así por el orquestador (mensaje a S1, 15-dic).

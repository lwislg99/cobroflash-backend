# SCRUM-1805 · La factura que nace de un presupuesto congela sus Observaciones y sus formas de pago

## SCRUM-1805 (puntos 2 y 3) · S1 · construido

**Medido contra:** `origin/main` = `734b017583bb0afc4cfca5079691060784f726f0` · 2026-11-25T13:28:34Z (hora de GitHub; sesión S1 del relevo del 25-nov, por encargo del `orquestador`). A las 13:50:18Z main iba 8 commits por delante (`2ab4549bd`), y ninguno toca los ficheros de este tramo (`git diff --stat` desde la merge-base sobre ellos: vacío).

A9: comprobación → `scripts/meta-guard-mutaciones.mjs`
(Mi guion de mutación de un solo uso, fuera del árbol, dio las cuatro primeras mutaciones por VIVAS con el test en rojo: cotejaba el nombre en la salida TAP, que escapa `#` como `\#`, y los nombres llevan `#1`…`#4`. Lo vi porque el código de salida era 1 en los cuatro y el veredicto decía VIVE; corregí el instrumento, no el test, y las cuatro murieron. El meta-guard de la casa no tiene ese clavo: lee los eventos de `run()` de `node:test`, sin reporter, desde SCRUM-745.)

Mutaciones: catálogo → `tests/scrum1805-congelar-desde-presupuesto.test.mjs`

**El GO.** Nominal, en SCRUM-1656 **c.22782**: un PR, rama `scrum-1805-congelar-desde-presupuesto`, un commit por tramo, y exactamente estos literales. Decisiones de fondo:
- SCRUM-1787 **c.22345** — ② el PIE (Observaciones) pasa a la factura y la cabecera NO; ④ la R1 NO hereda las Observaciones; ⑤ cada factura de un presupuesto por tramos lleva las Observaciones.
- SCRUM-1787 **c.22404** (b: la lista del presupuesto se congela tal cual) y **c.22429** (los cinco caminos de S1 llaman al ayudante igual).
- **1787l**: la columna `Invoice.docFooterText` (`prisma/schema.prisma:899`) y su pintado en el PDF.

**La duda (a) del tramo anterior, resuelta con el literal.** La pregunta ⑤ de c.22345 dice textualmente «En un presupuesto que se factura por tramos, ¿cada factura lleva las Observaciones? Recomiendo que sí.» y la respuesta del fundador fue «5-Sí»: SCRUM-1787 c.22345, pregunta ⑤ literal + respuesta 5-Sí (verificado en Jira por el orquestador, 25-nov). Por eso #4 (cobrar el resto) también lleva `docFooterText`. El literal en el repo era solo «1-Sí 2-Solo pie 3-GO 4-No 5-Sí» (`docs/master/SCRUM-1787.md:551`), y «cada tramo» era paráfrasis: se paró ahí y se pidió el texto, que llegó con el encargo de este tramo.

| commit | tramo | qué |
|---|---|---|
| `60b73652717415ae71eaf6761c0543b3fb85ef87` | ① Observaciones | `docFooterText: quote.docFooterText ?? null, // SCRUM-1787l (c.22345 ②⑤): las Observaciones; la cabecera NO` detrás de `stageLabel` en #1 C3 (`quotesAdmin.routes.ts`, `/:id/invoice`), #2 C4 (`/:id/invoice-manual`), #3 C1 (`quotes.routes.ts`, `/:token/decision`) y #4 C2 (`jobs.routes.ts`, `/:id/collect-rest`) |
| `bb88377cb076aa4533d5eae305760e2aa0756065` | ② formas #1–#4 | `payMethods: formasDePagoACongelar({ presupuesto: quote, merchant: quote.merchant, importe: Number(<importe>), moneda: quote.currency.toUpperCase() }) ?? undefined, // SCRUM-1805 (c.22404, c.22429)` con `<importe>` = #1 `tramo.invoiceAmount` · #2 `invoiceAmount` · #3 `invoiceAmount` · #4 `tramo.amount`, y el import del ayudante en los tres ficheros |
| (este) | ③ #5 C7 | `albaranes.routes.ts`, `/:id/convertir-en-factura`: la misma llamada con `presupuesto: quote, merchant, importe: Number(total), moneda: merchant.defaultCurrency \|\| 'EUR'`; `payMethods: true` en el `select` del presupuesto, y en el del comercio SOLO los cinco campos de `ComercioParaFormasDePago` (`billing/app/routes/formasDePagoActivas.ts:28`) que faltaban: `iban`, `clabe`, `bizumPhone`, `connectStatus`, `stripeAccountId` (`id`, `country`, `flags` y `whatsappPhone` ya estaban) |

El import va en la MISMA línea que el import de la emisión de cada fichero (`crearFacturaEmitida` / `emitInvoice`), como ya hace `invoicesAdmin.routes.ts:76`: así no se corre ninguna línea por encima de las de la emisión. El ayudante es de J1 (`src/modules/invoicing/**`): se importa, no se toca.

**Rojo primero, por tramo** (`tests/scrum1805-congelar-desde-presupuesto.test.mjs`, banco `_banco-emision-con-estado.mjs`):

| tramo | sin el código | con el código |
|---|---|---|
| ① | 5 de 6 en rojo (las cuatro de Observaciones; la de la R1 sale CIEGA porque su original sale de #1) | 6/6 |
| ② | 4 de 12 en rojo (las cuatro de formas; los controles de la suelta y el cobro, verdes) | 12/12 |
| ③ | 2 de 14 en rojo (#5 sin la lista del presupuesto; los `select` sin los campos nombrados) | 14/14 |

Mutaciones: 11 en el catálogo del test (4 de ①, 4 de ②, 3 de ③: la llamada y cada `select`); las 11 mueren, cada una tumbando el caso que su `cae` nombra.

**Qué mide el test y qué no.** De cada camino se lee por AST, en el fuente de hoy, el objeto que la ruta pasa a la emisión; se transpila, se evalúa con las variables de la ruta en ese punto y se emite con `crearFacturaEmitida` / `emitInvoice` DE VERDAD (`dist/`) sobre el banco; se lee la fila escrita. Una variable que el objeto use y el test no conozca lanza. Por camino: con lista → esa lista (`['card']`, que el comercio no tiene activa); sin lista → las activas para el importe de esa factura (`['bizum', 'transfer']` a 121 €). En #1–#4 el presupuesto se lee con `include` y sin `select` (comprobado por AST: viene la fila entera). En #5 los dos `select` leídos se EJECUTAN como proyección, con control negativo (con los de antes, la lista se pierde y la transferencia no sale) y comprobando que solo se añadió lo nombrado. Controles: la R1 de una factura con Observaciones no las copia (c.22345 ④); la factura suelta conserva su expresión de 1787s; la factura tras cobrar sigue dando la lista del cobro antes que la del presupuesto. **No mide** las puertas previas de cada manejador (firma, token, cobro, WhatsApp, casación del albarán): el manejador no se monta entero; cada una tiene su test.

**Medidos y fuera del alcance** (GO c.22782 (b)): `facturar-parcial` (`albaranes.routes.ts`, `emitInvoice` sin presupuesto), `recapitulativa.service.ts` y `facturaDesdeParte.ts` se quedan como están.

**Tanda** (`npm test` entera, en este árbol con el código de los tres tramos): 14.550 tests · 14.347 pass · 18 fail · 185 saltados. De los 18: 12 de `scrum267` y 1 de `scrum854` eran este registro todavía sin ancla ni commit, y 1 de `scrum976` era `guards:entrada` cayendo por lo mismo; 1 de `scrum1415` eran mis dos bucles de nombre construido (desenrollados con `casosEscritos` en el commit ③); 2 de `scrum1726` D1 son de ambiente (ICU de Node 24.8 en esta máquina pinta «, 0:30»; no tocan nada de este diff); 1 de `scrum351` es de ambiente (29 `node_modules` de OTROS worktrees que no resuelven: ENOENT). Tras el ancla y el desenrollado: este test + 1415 + 267 + 1294 + 525d → 46/46.

**Ningún guard de anclas del camino saltó**: el import va en la línea del import de la emisión y las líneas nuevas van dentro del objeto de la emisión, así que nada por encima de ellas se ha corrido; `scrum525d` verde.

# SCRUM-1805 ① · S2 · el editor en modo factura (1787k + 1787f)

**Medido contra:** `origin/main` = `13e5bb69532b7d56d8d0be4b8386210aa2e5202b` · 2026-11-26T21:26:01Z (relevo de S2 del 26-nov noche; rama `scrum-1805-editor-modo-factura`, con `origin/main` mezclado en `02757484d`).

A9: sin fallo que generalice — el tropiezo de esta tanda fue de mi guion de capturas (dejaba abierto el autocompletado del concepto porque salía del campo antes de que su búsqueda contestara); lo cazó la propia captura, se corrigió en el guion y el informe mide ahora `autocompletadoAbierto: false`.

Mutaciones: catálogo → `tests/scrum1805-editor-modo-factura.test.mjs` (6 en `MUTACIONES_QUE_ME_TUMBAN`, corridas con `mutacionesDeclaradas` + `correr` + `aplicarUna` de `scripts/meta-guard-mutaciones.mjs`: base limpia 9/0, y las 6 mueren cada una en el caso que nombra su `cae`; árbol restaurado). Además, `tests/scrum600e-condiciones-contra-el-emisor.test.mjs` lleva sus rojos DENTRO (①, ②, ②b, ③, ④, ⑤ y ⑥, cada uno mutando un solo lado en memoria), y el rojo-primero del test propio sobre los dos ficheros de `origin/main` dio 8 de 9 en rojo: el que queda verde es el control del presupuesto, que tiene que estarlo en los dos.

**Skill UI:** cargada · en el relevo, DESPUÉS de construir (el tramo A+B lo construyó mi antecesora; yo la cargué al ver el rojo de `scrum811c` en `guards:entrada`) y pasado el checklist AB6 sobre el diff: cero clases nuevas, cero `style=` nuevos, cero textos nuevos fuera de los firmados; el campo «Vence el» abierto mide 47 px de alto y su «Cambiar»/«Listo» 44 px, dentro del ancho a 390 y 1280 (`venceAbierto` en la medida, `captura-1805-vence-abierto-{390,1280}.png`); mismos estilos que «Válido hasta» (ninguno de los dos lleva clase propia).

**El GO.** Plan aprobado por el orquestador; decisión de fondo SCRUM-1787 **c.22325** (① «Vence el» firmado · ② la factura lleva paso Condiciones con formas de pago, vencimiento y ajustes, y SIN «Condiciones de pago» · ③ GO de regla 40 a `dueDate`/`payMethods`, que entraron con 1787i) y **c.22338 ①** (descripción y descuento de la línea, 1787k). Texto firmado del resumen: SCRUM-1656, delegación c.21978, **registro nº 13** — «<formas elegidas> · vence el <fecha corta>», y sin vencimiento solo «<formas elegidas>». **Decisión (a):** la descripción viaja como clave propia (`description`); NO se pega al `concept`, que es lo que se sella.

| commit | tramo | qué |
|---|---|---|
| `881935468361e6c279911c44e674f626cda81b2f` | A + B (código) | `cuerpoDelDocumentoSuelto.js`: `description` y `dto` por línea (el `dto` con el criterio de `descuentoParaPayload`: vacío, ilegible o ≤ 0 no viaja; > 100 → 100; coma decimal) y un tercer parámetro `condiciones` (`payMethods`, `dueDate`) que sin él deja el cuerpo idéntico. `quotesView.js`: descripción y «Dto. %» en la hoja de la línea también en la factura (y al cargar plantilla); paso «3 Condiciones» en la factura con la fila de formas de pago, «Vence el» (control propio `#invoice-due-date`, +30 días en la zona del negocio con la pieza de SCRUM-633, fin del día como `validUntil`) y la fila «Ajustes del documento» subida desde «Revisar y emitir»; sin la fila de cobro ni la caducidad; «Revisar y emitir» pasa a ser el 4 |
| (este) | guards + test + registro | los guards de la spec vieja, adaptados SIN bajar la vara (abajo), el test propio, las capturas y un comentario de `refrescarPasos` que decía que la factura no cuelga Condiciones |

**Guards de la spec vieja, re-anclados (regla 41: se adapta lo que la decisión cambió, no se relaja).**
- `scrum600e` + `_condiciones-vs-emisor.mjs`: la puerta era la del bloque entero; ahora son DOS, la de la fila de cobro y la de la caducidad, y el ROJO ① las abre las dos y sigue exigiendo los MISMOS tres campos nombrados (`paymentTerms`, `customBillingPlan`, `validUntil`). El andamio nuevo (fila de Ajustes, pie del paso) va a `NO_SON_CAMPOS` con su motivo. Los dos controles que sólo la factura cuelga de Condiciones —«Vence el» → `dueDate` y el IVA por defecto → `lineas[].tax`— NO se esconden ahí: van a un mapa propio, `SOLO_EN_EL_SUELTO`, y se miden con la regla ① como los demás. Tres rojos nuevos lo prueban: sin `dueDate` en el schema ni en el validador, «Vence el» cae (④); si deja de colgarse, su excepción sobra (⑤); si se colgara también en el presupuesto, cae (⑥). El POSITIVO pasa de `[]` a exactamente `['payMethodsWrapper']`.
- `scrum600b`: el cuerpo congelado de SCRUM-867 se sigue exigiendo BYTE A BYTE con «Vence el» vacío; un caso nuevo exige que el cuerpo por defecto sea el congelado más `dueDate` al final y nada más. «Condiciones» deja la lista de prohibidos y entran en su lugar, por rótulo propio, «Condiciones de pago», «Válido hasta» y la nota de caducidad; el paso se vigila por identidad (uno, con «Formas de pago que verá el cliente» y «Vence el»).
- `scrum600g` ④: la factura lleva ahora `['Condiciones', 'Ajustes del documento']`, y se exige que NO traiga «Condiciones de pago», «Válido hasta» ni «Dirección de la obra», con su suelo en el presupuesto.
- `scrum286-bloques-orden` (2): el literal de la caducidad lleva ahora su guarda `if (!esDocumentoSuelto)`.
- `scrum632` (en `881935468`): la descripción se pinta en la factura y viaja como clave propia; el concepto intacto.
- `scrum605`: el +30 d de la caducidad se ancla a SU línea (`diaPintadoPorDefecto`), porque «Vence el» usa la misma pieza; se sigue exigiendo UNA.
- `scrum930`: «una plantilla con descuento NO baja el importe de la factura» era cierto mientras la factura no pintaba ni emitía el «Dto. %». Ahora se exige lo que la regla pide con el dato nuevo: el campo ENSEÑA el 10 y el total baja con él (98,01 €), con el presupuesto de control.

**Regresión dirigida** (los 103 ficheros de `tests/` que nombran `quotesView`, `cuerpoDelDocumentoSuelto`, `renderQuotesView` o `renderDocumentoSueltoView`): 974 tests, y tras los arreglos de arriba sólo quedan los 2 de `scrum1199`, que son de ambiente (piden `node_modules/express` DENTRO del worktree, que cuelga del compartido) y no tocan nada de este diff. La tanda entera la paré a los ~4.400 tests: un fichero colgado delante tenía el TAP 10 min sin escribir; la pasa el check obligatorio.

**Test propio** `tests/scrum1805-editor-modo-factura.test.mjs` (9): el compositor (reglas del `dto`, descripción con concepto intacto, condiciones que sólo viajan si hay algo), y la pantalla montada en el banco de vistas: descripción y «Dto. %» viajan · formas marcadas y vencimiento viajan (fin del día) · «Vence el» vacío = sin clave · el resumen firmado del paso, con fecha y sin ella · numeración 3/4 · el presupuesto no cambia (sin «Vence el», con «Condiciones de pago» y «Válido hasta»).

**Capturas** (yaqu.app, cuenta +qa, `quotesView.js` y `cuerpoDelDocumentoSuelto.js` servidos desde el árbol por interceptación; datos de EJEMPLO; nada se emite). Guion: `docs/master/evidencias/SCRUM-1805/captura-1805-editor-factura.mjs` · medida: `captura-1805-medida.json` · fotos `captura-1805-condiciones-abierto-{390,1280}.png` y `captura-1805-condiciones-cerrado-{390,1280}.png`. En los dos anchos: resumen `💳 Tarjeta · 📲 Bizum · vence el 26/12/2026` (la cuenta +qa no tiene la transferencia configurada: su casilla nace sin marcar), pasos 3 y 4, 0 errores de página, sin desborde lateral, y la única escritura (`POST /admin/entorno`) interceptada.

**Visto en las capturas y declarado:** en la factura aparece ahora la guía del paso, «Ya van puestas las de siempre. Cámbialas sólo si este cliente es distinto.» — texto ya existente del presupuesto, no nuevo. **Decisión del orquestador (26-nov, antes del push): va TAL CUAL** — es literal ya firmado y en la factura sigue siendo verdad (las formas vienen precargadas igual); registrado como uso nº 14 de la delegación (SCRUM-1656 c.21978).
# SCRUM-1805 ①b · S2 · los cuatro guards de navegador de la spec vieja (registro nº16)

**Medido contra:** `origin/main` = `e602f08946427f3300970666070182e799f484e3` · 2026-11-28T19:51:19Z (rama `scrum-1805-editor-modo-factura` con ese `origin/main` mezclado en `adbe2b647`).

A9: comprobación → `scripts/guard-915g-ajustes-del-justificante.mjs`

Mi tropiezo: en la primera versión del caso A, después del paso 2 llamé otra vez a `llegarAlPaso(4)` sin recargar. Como un `goto` a la misma URL con hash no recarga, el recorrido arrancó a medias. Lo cazó el propio guard, que salió CIEGO («no llevó a Conceptos») en vez de dar un verde falso. Lo curó el `reload`, y ese ciego es la comprobación de arriba.

Además, la orden («cúralo en el código, guards intactos») se apoyaba en una premisa que el repo desmiente: que existe un justificante distinto de la factura. Antes de curar se midió esa premisa. `modoDocumentoSuelto` (`src/modules/invoicing/domain/facturaSuelta.ts:93-96`) sólo devuelve 'factura' o 'no' desde SCRUM-1027, y `rotulosDelDocumento.js:49-55` retira la rama (SCRUM-825 D1). Se paró y se llevó al orquestador en vez de deshacer c.22325 ②.

**El GO.** Opción (b), firmada por el orquestador como **registro nº16** de la delegación (SCRUM-1656 c.21978), con el motivo «la decisión c.22325 ② cambia la especificación». El alcance se limita a los dos guards de la spec (915d y 915g); los dos CIEGOS entran con la misma cita SÓLO si son de la misma familia, y lo son (abajo). La (a), revertir Condiciones en la factura, queda descartada.

**Qué falló (job 140379146791, re-medido en local):** `guard:pasos-del-editor` → 1 («los pasos del justificante son [Cliente, Conceptos, Condiciones, Revisar y emitir]; se esperaban [Cliente, Conceptos, Revisar y emitir]») · `guard:ajustes-del-justificante` → 1 (3 hallazgos: la fila no está en el último paso, y «Emitir» no se ve en revisar-cerrado ni en abrir-en-la-pagina) · `guard:caja-documento-suelto` → 2 (la caja del «botón primario» mide 0 a 929 y 390 px) · `guard:un-solo-presupuesto` → 2 (el caso B no llega a «Emitir factura»).

**Re-especificación (regla 41: cambia la especificación y la vara no baja). Cada fila tocada cita SCRUM-1805 ①, c.22325 ② y el registro nº16:**
- `scripts/guard-pasos-del-editor.mjs`: el documento suelto tiene CUATRO pasos (`Cliente, Conceptos, Condiciones, Revisar y emitir`). La cabecera conserva el párrafo de la v3 y añade el de la re-especificación.
- `scripts/guard-915g-ajustes-del-justificante.mjs`: pasos 1-4; la fila vive en el 3. A se mide ahora en los pasos 1, 2 **y 4** (con un `reload` para el 4: un `goto` a la misma URL con hash no recarga, y eso dio un ciego, medido). B exige la fila DENTRO de Condiciones, detrás de «Vence el», antes del pie, que NO cuelgue del último paso y que su «Continuar» se vea; y si falta el paso Condiciones, es un HALLAZGO. C exige que «Continuar» siga a la vista con la fila abierta. D, E y F se miden en Condiciones. Los textos firmados (15868) no cambian.
- MISMA FAMILIA, los dos ciegos: recorrían el documento suelto como si tuviera tres pasos. `guard-caja-documento-suelto.mjs` pasa de dos «Continuar» a tres, y `guard-965-un-solo-presupuesto.mjs` hace el mismo recorrido para los dos documentos. No se toca lo que juzgan.
- `package.json`: un ANEXO fechado en las descripciones de 915d y 915g. El texto anterior no se borra.

**Rojo-primero, en las dos direcciones** (servido el `public/` del árbol; `quotesView.js` y `cuerpoDelDocumentoSuelto.js` repuestos desde la merge-base y restaurados después):
- con el editor de antes de 1805 (tres pasos, Ajustes en Revisar), 915d sale **1** y 915g sale **1** (2 hallazgos: «el documento suelto no tiene paso Condiciones» y «desapareció el Continuar de Condiciones»);
- con el de 1805, 915d sale **0** · 915g **0** · caja **0** · 965 **0**, medidos otra vez tras mezclar `origin/main`.

Ninguno de los cuatro llama a `soloEjecutable` ni declara `MUTACIONES_QUE_ME_TUMBAN`: con este cambio no caduca nada en `_veredicto-mudez.json` ni en `meta:mutaciones`.

# SCRUM-1805e · S2 · la ficha del presupuesto en móvil: los conceptos apilados (receta de 1787e)

**Medido contra:** `origin/main` = `13e5bb69532b7d56d8d0be4b8386210aa2e5202b` · 2026-11-26T21:57:30Z (relevo de S2 del 26-nov noche; rama `scrum-1805e-ficha-movil`).

A9: aviso → cicatriz S2 «Un censo que contagia por NOMBRE se dispara con un `th.textContent` inocente: si una cifra derivada se mueve con un cambio que no toca textos, se busca qué nombre la contagió antes de re-anclarla.» — no se pudo comprobar: el contagio por nombre es el diseño del censo de SCRUM-601 (`tests/_censo-copy-vs-flag.mjs`), y cambiarlo no es de este ticket; se evitó en el código (una lista, sin `textContent`) y se dice aquí.

Mutaciones: catálogo → `tests/scrum1805e-ficha-presupuesto-movil.test.mjs` (4 en `MUTACIONES_QUE_ME_TUMBAN`, corridas con `mutacionesDeclaradas` + `correr` + `aplicarUna` de `scripts/meta-guard-mutaciones.mjs`: base 4/0 y las 4 mueren en el caso que nombran; árbol restaurado).

**Skill UI:** cargada · antes de tocar la ficha, en esta misma tanda; checklist AB6 abajo.

**El encargo.** Orquestador, relevo de S2 del 26-nov: `quotesDetailView.js:703-707`, a 390 px solo caben 2 de 5 columnas; «el arreglo es el MISMO de 1787e» (`docs/master/SCRUM-1787.md`, «Para Luis (S2): el presupuesto tiene el mismo defecto»).

**Qué entra.**
- `public/dashboard/js/quotesDetailView.js`: la tabla lleva `quote-conceptos-tabla`; cabecera y rótulos (`data-label`) salen de UNA lista `COLUMNAS` (los cinco textos de siempre, ni uno nuevo); cada celda numérica lleva el rótulo de su columna, el concepto no. El `style="text-align:right"` del «Total» (cabecera y celda) pasa a la clase `quote-conceptos-col-total` (CSP), y el trinquete de SCRUM-1773 se recongela 38 → 36 con su línea fechada (lo pide su propio mensaje de rojo; el test es del puesto de SCRUM-1773, se declara aquí).
- `public/dashboard/css/styles.css`, bloque S2 nuevo detrás del de 962f: la alineación del «Total» y, dentro de `@media (max-width: 640px)`, las reglas del bloque J1 de 1787e con `.quote-conceptos-tabla`.

**Dos diferencias con la receta, las dos medidas.**
1. **Rejilla.** Con `repeat(4, 1fr)`, a 390 px «12.099,99 €» partía el «€» a otro renglón (AB6, importes grandes: lo enseñó la primera captura). Ahora `minmax(0,.6fr) minmax(min-content,1fr) minmax(0,.6fr) minmax(min-content,1.2fr)`, y Precio y Total con `white-space:nowrap`. El primer intento, con `max-content`, ensanchaba la rejilla a 378 px de scroll propio: el concepto largo abarca las cuatro columnas y repartía su ancho entre ellas. La ficha de FACTURA (J1) tiene el mismo «€» partido con 9.999,99 €: se avisa al orquestador, no se toca.
2. **Rótulos de una lista, no de `th.textContent`.** La primera versión (la literal de la receta) movió 7 literales del censo de SCRUM-601 de «a pelo» a «tipo» sin tocar un texto: el censo contagia por nombre (`textContent` → `rotulos` → `label` → … → `isFullUpfront`) y daba por «derivados del tipo» los botones de facturar de más abajo. No se re-ancló la cifra: se quitó el contagio. `scrum601` vuelve a 5/5 con `{ flag: 8, tipo: 12, aPelo: 166 }`.

**Rojo primero** (`tests/scrum1805e-ficha-presupuesto-movil.test.mjs`, sobre `quotesDetailView.js` y `styles.css` de `origin/main`): 0 de 4. Con el cambio: 4/4.

**Capturas** (yaqu.app, cuenta +qa; ANTES = lo desplegado, DESPUÉS = mis dos ficheros por interceptación; el GET `/admin/quotes/1805` sustituido por un presupuesto de EJEMPLO con un concepto largo y 9.999,99 €; la única escritura, `POST /admin/entorno`, interceptada). Guion `docs/master/evidencias/SCRUM-1805/captura-1805e-ficha-presupuesto.mjs` · medida `captura-1805e-medida.json` · fotos `captura-1805e-{antes,despues}-{390,1280}.png`.

| ancho | lado | celdas de la 1.ª línea a la vista | scroll propio de la tabla | desborde de página | errores |
|---|---|---|---|---|---|
| 390 | antes | 0 de 5 | 743 px | no | 0 |
| 390 | después | 5 de 5 | 0 | no | 0 |
| 1280 | antes | 5 de 5 | 0 | no | 0 |
| 1280 | después | 5 de 5 (fila idéntica: `[295,910,938,67]`) | 0 | no | 0 |

**AB6 sobre el diff.** Cero textos nuevos; cero `style=` nuevos (dos menos); el `::before` del rótulo usa `var(--muted)`, el token de la receta; sin controles nuevos (nada que medir a 44 px); importes grandes medidos con 9.999,99 € y 12.232,89 €, cada uno en su renglón; concepto largo, a todo el ancho y sin desborde; la cabecera de apartado sigue siendo una celda a todo lo ancho.

**Regresión dirigida** (los 164 ficheros de `tests/` que nombran `quotesDetailView`, `renderQuoteDetailView` o `styles.css`): 1.287 tests, 0 fallos (con el trinquete y el censo de 601 ya en verde). `guards:entrada` verde. La tanda entera la pasa el check obligatorio.

# APÉNDICE SCRUM-1805 · r42 (c): las cinco emisiones en vivo (2-dic-2026, S5)

**Medido contra:** `origin/main` = `c21a9f6ef93de380c99b27ceb968d25f52dd5145` · 2026-12-02T16:18:52Z (hora de GitHub). `GET /health` → `"version":"c21a9f6ef93de380c99b27ceb968d25f52dd5145"`: lo desplegado es la punta. Encargo del `orquestador` (cabecera del 2-dic, pieza ①; firma SCRUM-1656 c.21408, delegación c.21978). El (a) y el (b) de este ticket están en el apéndice del 28-nov, justo debajo (PR #3509, ya en `main`); éste es el (c) que allí quedó NO MEDIDO.

A9: comprobación → `docs/master/evidencias/SCRUM-1805/r42c/c1805c.mjs`

**Qué falló (lo cuento yo).** El cerrojo de la sonda leía `GET /admin/customers/83` (`phone: null`, `email: null`) y daba al cliente QA 83 por «sin número». Esa ficha no devuelve `mobile`; la del Trabajo y la del presupuesto, sí: el 83 tiene un móvil real. C2 (`collect-rest`) manda SIEMPRE el cobro por WhatsApp (`jobs.routes.ts:1708`), y a las 16:16:25Z salió **un** mensaje de cobro de 1,21 € («[QA-1805c-C2]») a ese número (`whatsapp: {sent: true}`). El orquestador avisó al fundador en el momento. **Incidencia contenida:** el destino era el propio fundador, que lo confirmó en el chat el 2-dic («sí me llegó el wasap»); ningún tercero recibió nada. No se repitió: C3, C4 y C7 no envían nada al cliente (leído en sus rutas), y C1 y C7 se hicieron con el cliente 84 (`tieneNumeroDeContacto: false`), que la sonda exige ahora por la ficha del presupuesto, la que lee el mismo dato que el envío, antes de aceptar y antes de emitir. El número no se escribe aquí (repo público).

**Antes de escribir** (solo GET, entre las 16:12Z y las 16:15Z): `/admin/me` de +qa → merchant 46, `modoEmision: fiscal`, plan `equipo` (`/quote/create` no lo corta: `requireActivePlan` solo corta `trial`). `/admin/merchant` → `flags: null`, NIF `B00000000`. `/admin/invoices` → 0. Leído en el código: `sellarTrasEmision` solo sella con `SIF_ENABLED` encendido (`selladoEstado.ts:150-166`); `acceptQuoteAdmin` no emite (`quoteAdmin.ts:382`); la aceptación pública sí emite en modo fiscal (`quotes.routes.ts:568`).

**Sembrado: un presupuesto DISTINTO por camino**, todos de 1,00 € + 21 % = 1,21 €, con unas Observaciones de 141 bytes con salto de línea, acentos, «comillas» y «€» (`[QA-1805c-<camino>] …`) y una lista de formas de pago DISTINTA en cada camino, para que no se confundan.

| camino | ruta (la única emisión del camino) | origen sembrado | factura | código | pie (`docFooterText`) | formas (`payMethods`) |
|---|---|---|---|---|---|---|
| C3 | `POST /admin/quotes/221/invoice` | Q221 `FULL_UPFRONT`, aceptado en el panel | **F260001** (id 220) | 201 | IGUAL, 141 B | IGUAL `["transfer"]` |
| C4 | `POST /admin/quotes/222/invoice-manual` | Q222 `MANUAL`, aceptado | **F260002** (id 221) | 201 | IGUAL, 141 B | IGUAL `["bizum"]` |
| C2 | `POST /admin/jobs/96/collect-rest` | Q223 `FULL_UPFRONT`, aceptado; Trabajo J96 llevado a `terminado` | **F260003** (id 222) | 200 | IGUAL, 141 B | IGUAL `["transfer","bizum"]` |
| C7 | `POST /admin/albaranes/59/convertir-en-factura` (UNA vez) | Q224 `MANUAL`, aceptado; Trabajo J97; albarán A59 de 1 ud con `quoteLineIndex: 0`, emitido y firmado in situ | **F260004** (id 223) | 201 | `null` (lo construido: abajo) | IGUAL `["card","transfer"]` |
| C1 | `POST /quote/<token>/decision` `{decision:"accept"}`, sin cookie | Q225 `FULL_UPFRONT` en borrador, cliente 84 | **F260005** (id 224) | 200 | IGUAL, 141 B | IGUAL `["bizum","transfer"]` |

«IGUAL» = los bytes UTF-8 de `JSON.stringify` del campo de la factura son idénticos a los del MISMO campo del presupuesto (en el MISMO `GET /admin/invoices/:id`, que trae la fila del presupuesto en `quote`) **y** a lo que se mandó al crearlo. C3, C4 y C2 se hicieron con el cliente 83; C7 y C1, con el 84.

**C7 sin Observaciones es lo construido, no un hallazgo de esta medida.** El GO c.22782 puso el pie en #1–#4 y en #5 (C7) solo la lista de formas (tabla del primer tramo de este registro, fila ③); el `select` del presupuesto en `albaranes.routes.ts:1605` no lee `docFooterText`. Si el pie también tiene que viajar por C7, es una decisión nueva, no una cura. Es además el control negativo de la comparación: el mismo comparador dice DISTINTO (4 B frente a 141 B) cuando los campos difieren.

**Gatillo de seguridad: no saltó en ninguna de las cinco.** Tras cada emisión, el `GET` de la factura: `vfEstado: "no_aplica"`, `vfHash`, `vfPrevHash`, `vfTimestamp`, `vfAnul*` y `registerId` a `null`, `qrData: "PENDING_QR"`, y cero apariciones de «agenciatributaria» en la respuesta. La respuesta de la emisión decía `veriFactu: false` en C3, C4 y C7. La sonda solo habla con `https://yaqu.app` y no sigue redirecciones.

**Escrituras en producción: 20, todas declaradas** en `escrituras.jsonl` (hora del servidor, camino, método, ruta, código), con el token de C1 tapado: 5 altas de presupuesto (Q221–Q225), 4 aceptaciones en el panel, 3 transiciones de J96, 1 albarán (A59) emitido y firmado, y las 5 emisiones. **Salidas:** el WhatsApp de C2 de arriba. 🔴 **Regla 29: las cinco facturas se quedan** (no se editan ni se borran). Recuento final por GET: `/admin/invoices` → 5, una por presupuesto.

Guion `docs/master/evidencias/SCRUM-1805/r42c/c1805c.mjs` · estado `estado.json` · escrituras `escrituras.jsonl`.

**Veredicto r42 (c):** VERDE en los cinco caminos. Las Observaciones y las formas de pago se congelan byte a byte en C1, C2, C3 y C4, y las formas en C7, en yaqu.app, sobre facturas emitidas de verdad y sin sellar.
# APÉNDICE SCRUM-1805 · r42 en vivo de los cinco caminos (28-nov-2026, S5)

**Medido contra:** `origin/main` = `e602f08946427f3300970666070182e799f484e3` · 2026-11-28T19:33:20Z (hora de GitHub; la última lectura, a las 19:41:33Z sobre el mismo SHA). Encargo del `orquestador` (cabecera del 27-nov ~12:50); el punto (c) lo re-decidió él al ver la medida de abajo (mensaje del 28-nov: «(c) queda DECLARADO NO-MEDIDO»).

A9: sin fallo que generalice — la premisa falsa del encargo (que +qa podía emitir) se midió por GET ANTES de escribir nada y se paró ahí.

**(a) Lo desplegado.** `GET https://yaqu.app/health` → `"version":"e602f08946427f3300970666070182e799f484e3"`, la punta de main. #3455 (los cinco caminos) se mergeó el 25-nov a las 14:20:53Z y está debajo.

**(b2) Cobertura previa, por GET.** `GET /admin/invoices` de +qa (merchant 46) → `[]`: la cuenta NO tiene ninguna factura, ni antes ni después del deploy. Control positivo de que la sesión lee listas: `GET /admin/quotes` → 13 presupuestos (12 `draft`, 1 `accepted`, el 206). Ningún camino queda «cubierto por factura id X».

**(c) Emitir: NO MEDIDO, y por qué.** `GET /admin/me` de +qa → `"modoEmision":"receipt"`, `"motivoSinEmision":"sii_no_consta"`. En ese modo, C3, C4, C2 y C7 cortan con 409 `facturacion_no_disponible` antes de pedir número (`quotesAdmin.routes.ts:260` y `:585`, `jobs.routes.ts:1541`, `albaranes.routes.ts:1597`), y por cualquier camino que llegue a numerar (C1 incluido) `allocateInvoiceNumber` lanza `sii_no_consta` (`invoiceNumber.service.ts:452-455`). Emitir exige contestar «No» a la pregunta del SII en Configuración, y eso pasa la cuenta a emisión fiscal real: no es crear un dato de prueba, es cambiar el modo fiscal de la cuenta. El orquestador lo ratificó y se lo lleva al fundador; tampoco se usa `demo@` (mediría otra puerta). **La congelación (`docFooterText` + `payMethods` byte a byte) queda sin verse en vivo**: la mide el test de #3455 sobre el emisor de verdad en banco, no en yaqu.app. **Por eso SCRUM-1805 NO se cierra con este apéndice**: falta la decisión del SII de +qa y las ≤5 emisiones (o descartarlas).

**(b) ¿Cada acción llama a SU ruta?** yaqu.app sirve todo (se mide lo desplegado), cuenta +qa, Chromium 1223 sin service worker. **Toda petición no-GET se responde dentro del navegador con un 409 falso y no sale a la red.** Solo se sustituyen GET: se leen de verdad con la cookie de +qa y se retocan antes de servirlos — `/admin/me` con `modoEmision: 'fiscal'` (si no, los botones no se pintan: SCRUM-1160) y, por caso, el estado del documento. Guion `docs/master/evidencias/SCRUM-1805/r42-1805-rutas.mjs` · medida `r42-1805-medida.json` · fotos `r42-1805-{C1,C2,C3,C4,C7}.png`.

| camino | pantalla y lo retocado | botón pulsado | no-GET tras el clic |
|---|---|---|---|
| C3 | `#quotes-detail/206` tal cual (aceptado, `FULL_UPFRONT`, sin facturas) | `#btn-generate-invoice` «Generar factura (100%)» | `POST /admin/quotes/206/invoice` |
| C4 | el mismo, con `paymentTerms: 'MANUAL'` | `#btn-generate-invoice` «Generar factura (100%)» | `POST /admin/quotes/206/invoice-manual` |
| C2 | `#jobs-detail/77` con `status: 'terminado'` (resto 1,21 € real) | `button[data-accion="cta"]` «💰 Cobrar el resto (1,21 €)» | `POST /admin/jobs/77/collect-rest` |
| C7 | `#albaran-detail/56` con `estado: 'firmado'`, `SIN_VALORAR`, presupuesto 206 | «Facturar con el presupuesto» | `POST /admin/albaranes/56/convertir-en-factura` |
| C1 | página pública `/pay/quote/<token>` del presupuesto 217 (borrador; sin retocar nada) a 390 px | `#no-sig-check` + `#btn-accept` «Firmar y aceptar presupuesto» | `POST /quote/<token>/decision` |

En los cinco, la ÚNICA no-GET tras el clic es la de su ruta. Antes del clic, en las cuatro del panel, sale `POST /admin/entorno` (la del arranque del panel), también interceptada. El token de C1 se tapa en todo lo que se imprime y no está en la evidencia (comprobado: 0 coincidencias). Que la página pública de un borrador ofrezca aceptar es deliberado (`decisionDelCliente.ts:21`, SCRUM-1276), no un hallazgo.

**Control negativo:** C3 con el `/admin/me` REAL (`receipt`): `#btn-generate-invoice` NO ENCONTRADO, cero no-GET tras el «clic», `ok: false` (`r42-1805-C3-control-receipt.png`). La sonda no da verde por construcción.

**Escrituras en producción: cero.** Comprobado después por GET: `/admin/invoices` sigue en `[]` y el 217 sigue `draft` con su botón de aceptar.

**Veredicto r42:** (a) VERDE · (b) VERDE, 5 de 5 · (b2) sin cobertura previa · (c) NO MEDIDO, bloqueado por el modo `receipt` de +qa (decisión del fundador). SCRUM-1805 sigue abierto.

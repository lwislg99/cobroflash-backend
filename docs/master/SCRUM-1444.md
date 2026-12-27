# SCRUM-1444 · Censo del patrón gemelo en `src/`: existe un helper y hay sitios que no lo usan

**Medido contra:** `origin/main` = `d73c5ad9102dc0c5aba8a7ec4ea37ac383db06b0` · 2026-10-02T17:25:00Z

A9: aviso → cicatriz S1 «Antes de abrir un ticket o subir una pregunta, se busca en el repositorio si ya está contestada.» — no se pudo comprobar: `ya-esta` mira un número de ticket, no una pregunta, y nada obliga a correrlo

Sesión S1 (`s1-2octe`) · rama `scrum-1439-sondas-como-evidencia`. **Sólo evidencia.** Las líneas de cada
familia, con su carril, están en la descripción del ticket en Jira; aquí va el método y el instrumento.

## El método, antes de la cifra

`docs/master/evidencias/SCRUM-1444/censo-gemelos.mjs`:

    node censo-gemelos.mjs <repo> origin/main                      los recuentos
    node censo-gemelos.mjs <repo> origin/main --lineas <familia>   las líneas

Para cada familia, `git grep -n -E` en `src/` del helper y de la forma cruda, quitando las líneas que
son sólo comentario. **Es texto, no sintaxis.** Se queda fuera: un crudo partido en dos líneas, un crudo
escrito de otra forma que el patrón, `public/` entero, y las familias que no se me ocurrieron (las elegí
yo). **Es un suelo, no un techo.** «Lo lee una persona» se decidió leyendo la línea, sin abrir el fichero.

⚠️ No lo corre nadie: ni la tanda ni CI. Es evidencia de una medición, no un guard. Los dos guards que
saldrán de aquí (un `#${…id…}` en un texto que sale hacia fuera y un `toFixed(2)` pegado a una moneda)
son de S3 y van por AST.

## Lo que salió (2-oct-2026)

| Familia | Helper | Sitios en crudo que lee una persona |
|---|---|---|
| Número del presupuesto | `displayQuoteNumber`, 4 usos, todos en `quotes.routes.ts` | unos 31 |
| Importe | `formatMoneyEs` y familia | 7 |
| Aritmética de línea | `calcTotal`, `lineasQueSuman`, `precioConDto` | 6 (SCRUM-1442) |
| Fecha | `zonaDelMerchant`, `diaNaturalEn` | los que imprimen: ya censados en SCRUM-1093h (SCRUM-1445) |
| «Aceptado» | `presupuestoAceptado`, 2 usos | 16 comparaciones a mano: un gemelo dormido, no se toca |
| Id de columna | `cabeEnColumnaInt` | 34 en J1 y J2 (SCRUM-1379) y 3 en SCRUM-1441 |

**Tres nombres para un documento:** el mismo presupuesto se llama con su número de serie
(`displayQuoteNumber`), «#secuencia» en casi todo, y «#id global» en el correo de aceptación por el bot
(`whatsappIncoming.routes.ts` le pasa `quote.id` a `sendMerchantQuoteAcceptedEmail`).

## La víspera

`docs/master/evidencias/SCRUM-1444/sonda-fechas-vispera.cjs` (sin argumentos) ejecuta las mismas
expresiones `toLocaleDateString` que usa `src/`, en un proceso con `TZ=UTC` y en otro con
`TZ=Europe/Madrid`. Con UTC, un instante de las 00:30 de Madrid se pinta con la fecha del día anterior.

## Errores propios

- Escribí que para las fechas «no existe helper». Existe (`zonaDelMerchant`, `diaNaturalEn`) y lo usa la
  numeración; salió en mi propio grep y no lo até.
- Abrí SCRUM-1445 preguntando por la zona de producción. `docs/master/SCRUM-643.md` ya decía que es UTC,
  y SCRUM-1093h ya tenía el censo de fechas por AST. El ticket se reescribió el mismo día.

## Lo que NO está hecho

No se ha abierto cada sitio · `public/` sin mirar · ninguno visto en pantalla ni en un correo de verdad.

## Segunda tanda (6-oct) · el número de la página y del correo es el del papel

**Medido contra:** `origin/main` = `0dbf8eae7e47b8fd272aa644b810041c6ec3f9c0` · 2026-10-06T10:50:00Z

A9: aviso → cicatriz S1 «Un script que no conoce `--help` no lo ignora: arranca entero, y si es de los que escriben en el árbol, lo escribe.» — no se pudo comprobar: es una orden tecleada en la consola de la sesión, no pasa por ningún guard

Sesión S1 · rama `scrum-1444-numero-del-presupuesto-al-cliente`.

### El encargo no se sostuvo al medirlo, y se dice

El encargo era poner `displayQuoteNumber` (`P260012`) en lo que lee el cliente final. Abierto cada
sitio: **el PDF que el cliente recibe y que se abre desde la página pública imprime `#12`**
(`pdf.service.ts`, `numeroVisible`), igual que el panel y que la variable de la plantilla de WhatsApp.
`P260012` sólo lo pintan los cuatro avisos al PROFESIONAL de `quotes.routes.ts`. Poner el helper en la
página la habría hecho discrepar del papel que enlaza: un nombre más, no uno menos. **No se ha hecho.**
Cuál de los dos formatos es el bueno es un texto que ve el usuario (regla 39) y toca el PDF (J1) y la
plantilla de Meta (STOP): lo decide un jefe.

### Lo que sí era un gemelo, y se arregla

SCRUM-688 hizo que el papel de una revisión diga `#12.1`. La página donde se firma y el correo que lleva
el presupuesto seguían con `quoteNumber ?? id`: **la revisión se llamaba igual que su original**. Ahora
los seis sitios salen de `numeroQueImprimeElPapel` (`quotes/domain/revision.ts`, sobre `numeroConRevision`):

| Sitio | Fichero |
|---|---|
| Rótulo «Presupuesto #…» de la página | `quoteDecisionLanding.routes.ts` |
| Mensaje de WhatsApp de «Tengo una duda» | ídem |
| Mensaje de WhatsApp del presupuesto caducado | ídem |
| Mensaje de WhatsApp del presupuesto rechazado | ídem |
| «Hemos registrado el rechazo del presupuesto #…» | ídem |
| Asunto y cuerpo del correo del presupuesto | `messaging/domain/email.service.ts` |

Ningún literal nuevo: cambia el dato, y sólo en una revisión. Un original sale byte a byte como antes.

### Test — `tests/scrum1444-el-numero-de-la-pagina-es-el-del-papel.test.mjs` (10 casos)

Por las rutas reales de `dist/` con la base doblada, y `sendQuoteEmail` con un cliente de Prisma doble.
El caso del correo se vio rojo antes del arreglo; los seis sitios, con un mutante cada uno: base 10/10, y
cada mutante deja 9/10 tumbando sólo su caso. La mutación de `tests/scrum596-…` que anclaba en la línea
tocada se reancló (lo pidió el guard de SCRUM-836); imita lo mismo que antes.

### Lo que NO está hecho

- **No se ha visto en pantalla ni en un correo de verdad**: la cuenta QA está caducada desde el 3-oct.
- **No compara contra el PDF.** `pdf.service.ts` (J1) conserva su copia de la regla; si cambia allí, el
  test de aquí sigue verde.
- **Un presupuesto sin `quoteNumber` enseña su `id` global** al cliente, en la página, el correo y el
  papel. Se deja como está el papel. No sé cuántos hay en producción: no se ha podido mirar.
- Los nombres de fichero (`presupuesto-12.pdf`) no llevan la revisión, ni en la página ni en el correo.
- **Fuera de mi carril, nombrados y sin tocar:** el portal (`customerPortal.routes.ts:360`, J2) · el bot
  (`whatsappIncoming.routes.ts:462,476,499,564`, J2 y K1) y su correo al profesional, que recibe
  `quote.id` (`:524`) mientras el mismo correo desde la web recibe `P260012` · `botFlow.service.ts:561`
  (J2) · `invoicesAdmin.routes.ts:400` (J1).
- De mi carril, para el profesional y sin tocar: `expire.service.ts:22`, `reminder.service.ts:70`,
  `quotesAdmin.routes.ts:767`, `maintenance.service.ts:515`.

## SCRUM-1444c · `numeroVisible` en las respuestas de S1 (§3.2 de c.18501), al lado del número crudo

**Medido contra:** `origin/main` = `b8cdb771cb2554a072c10fd71bd10322559130ef` · 2026-10-18T18:28:05Z (hora de GitHub al escribir: 18:48:07Z)
A9: comprobación → `tests/scrum1444c-numero-visible-en-las-respuestas.test.mjs`

Carril S1 · árbol `s1-1444c` · rama `scrum-1444c-numero-visible-en-las-respuestas`. Encargo del orquestador
(`cobroflash-backend-f3`), 18-oct-2026. Sin cambio en pantalla: ninguna pantalla lee todavía el campo nuevo.

### La decisión que había que tomar antes (orquestador, 18-oct, opción A)

`numeroVisibleDelPresupuesto` (`revision.ts`, SCRUM-1483) lleva escrita la regla «la respuesta que use esta
función NO manda además `quoteNumber`». Cumplirla aquí obligaba a quitar el número crudo, y las pantallas de hoy
lo leen. **Opción A:** se AÑADE `numeroVisible` y el crudo (`number` / `quoteNumber` / `numero`) se queda; cada
pantalla que pase a leer `numeroVisible` pide quitar el crudo de SU respuesta. La excepción está escrita junto a
la regla, en `revision.ts`, con este ticket. **Condición de cierre de 1444 (la lleva el orquestador):** que no
quede ninguna respuesta con los dos.

### Re-medida de la tabla de c.18485 (12 días después), y qué se hizo con cada fila

| # | respuesta | hecho | crudo que se queda |
| --- | --- | --- | --- |
| 1 | `GET /admin/quotes` (`listQuotesAdmin`) | ✅ | `number` |
| 2 | `GET /admin/albaranes/presupuestos` (`filasParaElegirPresupuesto`) | ✅ (lo recibe de la fila 1) | `numero` |
| 3 | `GET /admin/quotes/:id` (`getQuoteDetailAdmin`) | ✅ arriba y en cada fila de `revisiones` | `number`, `numero` |
| 4 | `POST /quote/create` | ✅ sobre la fila recién creada | `number` |
| 5 | `GET /admin/metrics/home` e `/inicio` (`recentActivity`) | ✅ | `quoteNumber` |
| 6 | `GET /admin/jobs/:id` (`quote`) | ✅ y **`revision` añadida a `QUOTE_SELECT`** | `number` |
| 7 | `GET /admin/jobs` (`quote` de cada fila) | ✅ por el mismo `QUOTE_SELECT` | `number` |
| 8 | `GET /admin/albaranes/:id` (`quote`) | ✅ y **`revision` añadida a su `select`** | `number` |
| 10 | `POST /admin/quotes/:id/revisiones` | ✅ | `numero` |
| 7 (título), 9, 12 | el título «Presupuesto #N · cliente» de `tituloDeTrabajo` (Trabajos, gastos, historial del cliente) | ❌ **NO hecho, a propósito** | — |

**Por qué las filas de título no:** ahí el número no viaja en un campo, va DENTRO de un texto que compone el
servidor (`tituloDeTrabajo`, `trabajoDirecto.ts`). Cambiarlo cambia lo que se ve: una revisión pasaría de `#12`
a `#12.1`, y un presupuesto sin número dejaría de caer al `id` de la tabla (que es el gemelo de c.18405, punto 2).
Eso no es «sin cambio en pantalla» y queda para decidir.

**🔴 Y es un defecto pequeño y real, no sólo un formato viejo** (lo pidió declarar así el orquestador, 18-oct):

| | |
| --- | --- |
| qué se ve | un Trabajo que nació de la REVISIÓN `.1` del presupuesto 12 se titula «Presupuesto #12 · cliente» en Trabajos, en gastos y en el historial del cliente |
| qué debería verse | «Presupuesto #12.1 · cliente»: el número del documento que de verdad está detrás |
| por qué está mal | `#12` es el número del ORIGINAL, que es otro documento. Se le enseña al profesional un número que no es el del presupuesto que mira |
| por qué no se toca aquí | cambiarlo cambia la pantalla, y la opción A era «sin cambio en pantalla». Es una decisión de una línea del fundador: el orquestador la lleva al documento de estado del producto |
| dónde se arreglaría | `tituloDeTrabajo` (`trabajoDirecto.ts`), pasando a `numeroVisibleDelPresupuesto`. Con el mismo cambio, un presupuesto sin número dejaría de caer al `id` de la tabla. Las consultas de gastos e historial (`expenses.service.ts`, `historialDelCliente.ts`) tendrían que pedir además `revision` |

**`QUOTE_SELECT` está en `jobs.routes.ts`, donde vive también la facturación del Trabajo.** Comprobado antes de
tocarlo: lo usan sólo `loadJobRefs` y `quotesDeJob`, que alimentan los serializadores de la lista y del detalle.
Ninguna ruta de emisión. Añadir un campo leído no cambia nada de lo que se factura.

### Verificado, ejecutando

- Test nuevo, 8 casos (filas 1, 2, 3, 5, 6, 7, 8 y 10): el presupuesto de todos es la revisión `.1` del 12, y el
  doble de Prisma **honra el `select`**, así que una consulta que no pida `revision` no la recibe. Cada caso pide
  `numeroVisible = '#12.1'` y que el crudo siga.
- **Rojo primero:** sobre `dist/` de `main` sin el cambio (árbol aparte), **0 de 8**, todos por el campo ausente y
  ninguno por un 500. **Con el cambio: 8 de 8.**
- **Mutantes sobre `dist/`:** sin `revision` en `QUOTE_SELECT` → caen las filas 6 y 7; sin `revision` en el
  `select` del albarán → cae la 8. Restaurado: 8 de 8. (Sin `revision`, la función escribe `#12` en silencio:
  por eso se pide.)
- **Fila 4 (`POST /quote/create`) sólo por `tsc`**: por el banco generaría el PDF en disco. Es la misma función
  sobre la fila completa que devuelve el `create`.
- **Un test ajeno ampliado, y se dice (regla 41):** `tests/scrum302-presupuesto-y-fotos.test.mjs` ③ exigía con
  `deepEqual` que `quote` fuera `{ id, number }`. No caza un defecto: fija la forma, y la forma se amplía por la
  decisión A. Pasa a `{ id, number, numeroVisible }`, con `revision: 0` en su doble (la consulta ya la pide y la
  base la da). El `deepEqual` sigue exacto. **Aprobado por el orquestador (18-oct):** «no es tocar un guard en
  rojo para taparlo: ese test fija una FORMA, no caza un defecto, y la forma la ensanché yo al elegir (A)». Si
  alguien quiere revertirlo, que mire antes este párrafo: el campo nuevo es contrato decidido, no ruido.
- 658 ficheros de `tests/` vecinos: **6066 pasan, 64 saltados**. Caían 7: el de 302 (arriba), SCRUM-854 (faltaba
  esta entrada) y **5 que caen IGUAL en la base sin el cambio** (`scrum222` censo SQL, `scrum461` ①/control,
  `scrum733` ×2). Son del cliente de Prisma viejo de este árbol (sin `prisma generate`), no de este cambio.
- `tsc`: sólo el error conocido de `merchantAdmin.ts:147`.

### Lo que NO cubre

- Ninguna pantalla lee todavía `numeroVisible`: lo hace S2 (y S4 la del albarán, J3 la de `teamView`).
- La serie `P260012.1` sigue fuera (es otra decisión: la función escribe hoy lo mismo que el papel).
- Las filas de título (arriba).

## SCRUM-1444d · el mismo documento en pantalla y en papel, aplicado al DINERO (sólo medido)

**Medido contra:** `origin/main` = `ea8dece1df90430ae0b269e200be137ff5462b72` · 2026-10-19T11:35:20Z (hora de GitHub al escribir; los ficheros medidos no cambian hasta `afc677a2`)
A9: aviso → cicatriz S1 «Una cifra de una tabla se juzga con las filas del pie que van debajo: una línea en bruto con su descuento en otra fila no es una cifra falsa.» — no se pudo comprobar: es lectura de la sesión y ningún guard la mira

Carril S1 · árbol `s1-1444d`. Encargo del orquestador (19-oct): por cada importe que el cliente final ve en la página
pública del presupuesto (donde acepta y firma) y en su PDF, y en el albarán, **¿lo calculan con la misma función o
cada uno por su cuenta?** Dos cálculos independientes del mismo número ya están rotos aunque hoy coincidan. **No se
arregla nada aquí.** Las cifras de frecuencia salen de EJECUTAR las funciones reales de `dist/` sobre 20.000
presupuestos simulados por población (guiones fuera del repo, sólo leen `dist/`), con control negativo previo.

### Corrección a mi propia tabla de c.20043 (fila 7)

Escribí que en la página de firma «con descuento, las líneas no suman la base» como defecto. **No lo es.** Con
descuento, la página pinta el pie del PDF (`pieDePresupuesto`, SCRUM-888, firmado en c.15788): «Suma de líneas»
(la suma SIN descuento) · «Descuento» · base. Con 2 × 100 € y 10 %: línea 200 · suma 200 · descuento −20 · base
180. Cuadra. La línea va en bruto y el descuento en su fila, igual en la página y en el papel.

### La tabla

Presupuesto: página = `quoteDecisionLanding.routes.ts` (S1) · PDF = `pdf.service.ts` (J1). Albarán: pantalla =
`albaranPublicVista.ts` · PDF = `albaranPdf.service.ts`.

| # | concepto | lo calcula la pantalla | lo calcula el PDF | ¿misma función? | ¿coinciden hoy? |
| --- | --- | --- | --- | --- | --- |
| 1 | importe de cada línea | `importeDeLinea` (:322), `qty × price`, SIN IVA, rótulo «Importe» | :985, `qty × price × (1 + tax)`, CON IVA, rótulo «Total» (y columna «IVA%») | **NO**, cada uno a mano | **NO** en todo presupuesto con IVA: 1 × 100 € al 21 % → 100,00 € en pantalla, 121,00 en papel. Ninguna es falsa (cada una con su rótulo, y los totales cuadran por separado). **DECLARADO, no defecto** (orquestador, 19-oct): cuál vale es formato y lleva firma |
| 2 | línea de la tarjeta de cada opción | `importeDeLinea` (:341), sin IVA | :910, con IVA | **NO** | **NO**, igual que la 1 |
| 3 | suma de líneas · descuento · descuento global | `pieDePresupuesto` | `pieDePresupuesto` | SÍ | sí |
| 4 | base imponible sin descuento | `calcVatBreakdown(...).base` | `pieDePresupuesto` → la misma primitiva | SÍ | sí |
| 5 | IVA por tipo, SIN descuento | `calcVatBreakdown`: suma sin redondear y redondea una vez (`vat.service.ts:84`) | `pieDePresupuesto`: redondea la base del tipo y LUEGO la multiplica (`presentacionIva.ts:179`) | **NO**: dos cálculos (lo dice el propio comentario de la página, :476-478) | **NO siempre.** Con cantidades enteras, iguales. Con cantidades decimales (m², horas), un solo tipo: difieren en 1 céntimo en el **5,9 %** (21 %) y el **4,6 %** (10 %) de los presupuestos |
| 6 | IVA por tipo, CON descuento | `pieDePresupuesto` | `pieDePresupuesto` | SÍ | sí |
| 7 | total | `quote.total` (el guardado) | `quote.total` (el guardado, `presupuestoParaPdf.ts:147`) | mismo dato | sí en modo «sumar». **En «IVA no incluido» NO:** el PDF resta el IVA (`pdf.service.ts:1119`, SCRUM-1302m) y la página enseña el guardado con «Total · IVA incluido». Hueco ya declarado en la página (:474, SCRUM-888 (c)) |
| 8 | total de cada opción | `tier.total` | `tier.total` (menos IVA en «no incluido», :921) | mismo dato | igual que la 7 |
| 9 | tramos de cobro / señal | `buildBillingPlanView`, compartida con la emisión | el PDF del presupuesto no los pinta | — | — |
| 10 | albarán: importe de cada línea | `albaranPublicVista.ts:106`, `precioUnitario × cantidad` | `albaranPdf.service.ts:307`, la misma fórmula | **NO**: dos copias | sí, hoy |
| 11 | albarán: base y total | `calcAlbaranTotales` (en céntimos) | `calcAlbaranTotales` | SÍ | sí |

**Por su cuenta, el mismo importe: 4 conceptos** (1, 2, 5 y 10), y en el 7/8 la regla de «no incluido» vive sólo
en el PDF. Los de las filas 1, 2 y 5 son de J1 por el lado del papel; el 10 es de S1 por la fila general.

### 🔴 Lo que NO cuadra con su propio total (avisado al orquestador al encontrarlo)

**Base + IVA ≠ total del mismo documento, por 1 céntimo, en la página Y en el papel.** No es pantalla frente a
papel: los dos usan el mismo motor y los dos se equivocan igual.

- **Caso que se comprueba a mano:** 1 × 22,50 € al 21 %. IVA exacto 4,725 → 4,73. YaQu pinta IVA **4,72**, base
  22,50 y total 27,23: 22,50 + 4,72 = 27,22. Y al revés, 1 × 1.002,50 € al 21 %: IVA 210,53 (bien) y total
  **1.213,02** (es 1.213,03).
- **Causa:** `round2 = Math.round(n * 100) / 100` (`vat.service.ts:23`; la misma forma en `calcTotal`). En un empate
  de medio céntimo decide el número binario: 22,5 × 0,21 = 4,7249999… y baja. **No es una convención de redondeo**
  (SCRUM-619/623/624): con un solo tipo y cantidades enteras, por aritmética base + IVA = total siempre.
  Frecuencia en esa población: **0,30 %** al 21 %, **0,84 %** al 10 %, 0 al 4 %. No consta en `docs/` ni en `src/`;
  `pdf.service.ts:1084` dice «si el guardado y la suma se separasen […] hoy no se ha visto separarse».
- **Con cantidades decimales se suma la convención** (base y cuota redondeadas por separado frente al total de una
  vez): base + IVA ≠ total en el 25-30 % de esa población. Ésa ya está en la asesoría con SCRUM-619/623/624.
- **MI LECTURA, NO MEDIDA:** `calcVatBreakdown` es el motor fiscal; `verifactu.service.ts:297` saca la cuota del
  XML de `calcVatCuotaTotal` = `calcVatBreakdown(...).cuota`. Es camino de emisión: ⛔ sólo leído. Hoy no muerde
  (`INVOICING_ES_ENABLED` OFF, sin clientes reales).

### Lo que NO está hecho

- Nada arreglado ni propuesto como texto: la fila 1 es formato (firma del fundador) y el redondeo toca el motor
  fiscal (STOP, J1).
- No se ha pintado ni leído un PDF de verdad: las cifras salen de las funciones que el PDF llama, no del papel.

### Segunda tabla: el portal del cliente y el recibo (19-oct, encargo del orquestador)

Sólo lectura. Carril, por `node scripts/carriles.mjs de`: `customerPortal.routes.ts` → J2 · `receipt.routes.ts` → J2
· `pdf.service.ts` → J1. El PDF de la factura es camino de emisión: leído, no medido.

| # | concepto | lo calcula el portal / recibo | lo calcula el documento | ¿misma función? | ¿coinciden hoy? |
| --- | --- | --- | --- | --- | --- |
| P1 | presupuesto: importe de línea | portal :349, `qty\|\|1 × price\|\|0 × (1+tax)`, con IVA, sin `dto` | PDF :985, con IVA, sin `dto` | **NO**, dos copias | sí en «sumar» sin apartados. **NO** en «IVA no incluido» (el PDF la pinta sin IVA) ni en un apartado: el portal pinta «0,00 €» y el PDF la deja vacía |
| P2 | presupuesto: descuentos | el portal no los pinta | `pieDePresupuesto` | — | 🔴 **candidato a cifra falsa** (avisado al orquestador): con descuento, las líneas del portal suman más que el total de la tarjeta y no hay ninguna fila que lo explique. 2 × 100 € al 21 % con 10 %: línea 242,00 € · total 217,80 € |
| P3 | presupuesto: base e IVA | el portal no los pinta | — | — | — |
| P4 | presupuesto: total | `quote.total` | `quote.total` | mismo dato | sí en «sumar»; **NO** en «no incluido», el mismo hueco que la página |
| F1 | factura: importe de línea | portal :400, `qty\|\|1 × price\|\|0 × (1+tax)` | PDF :493, `cantidadDeLinea(qty) × price × (1+tax)` | **NO**, dos copias, y con distinta cantidad por defecto | sí con líneas normales: la factura ya lleva el `dto` en el precio y el global como línea negativa (`lineasParaFacturar`, SCRUM-887) |
| F2 | factura: total | `inv.total`, el guardado | PDF :562, `grandTotal` recalculado (suma flotante) | **NO** | defecto ② de SCRUM-624, ya conocido y ya MEDIDO para la factura única (remedición del 2-oct en `SCRUM-624.md`: 0,2-0,3 % con un solo tipo, ~25 % mezclando 21 y 10 %). Las facturas por tramos se miden en el tramo «SCRUM-624c» de ese registro. *(Corregido el 19-oct: esta celda decía «frecuencia no medida», escrito sin haber leído ese registro entero.)* |
| F3 | factura: IVA por tipo | el portal no lo pinta | PDF :548, su propio `vatMap` (no `calcVatBreakdown`) | — | el XML sí usa `calcVatBreakdown`: el IVA del papel y el del registro son dos cálculos (leído, no medido) |
| R1 | recibo: importe | página :311, `ch.amount` (el cobro) | su PDF es la FACTURA (`ensureInvoicePdf`, :498), con el total de F2 | dato distinto | coinciden si el cobro es de la factura entera. La factura se encuentra por el evento `invoiced` de ese cobro, que es la correcta; el atajo por `quote.chargeId` casi no se usa (sólo lo hereda una revisión). No medido |

**El modo de emisión:** el portal no lo mira para los números, y ningún importe depende de él. La palabra
«Factura» es otra cosa (SCRUM-1567).

### 🔴 Aviso (fila F3): el IVA del papel de la factura y el del registro fiscal salen de dos cálculos

El PDF de la factura agrupa el IVA por tipo con su propio `vatMap` (`pdf.service.ts`, bloque «Agrupar IVA por
tipo»): suma base y cuota sin redondear y sólo redondea al pintar. El registro fiscal —la cuota del XML de
VeriFactu (`verifactu.service.ts:297`, `calcVatCuotaTotal`), el libro y el 303— sale de `calcVatBreakdown`, que
redondea base y cuota por tipo. **El documento que recibe el cliente y lo que se declara a Hacienda son dos
cálculos del mismo IVA.** Hoy no muerde (`INVOICING_ES_ENABLED` OFF, sin clientes reales); antes de SIF-1, sí.

No lo he medido yo, y no hace falta empezar de cero: **SCRUM-623 ya lo midió** al decidir no unificarlos
(comentario de `pdf.service.ts`, bloque «DE DÓNDE SALEN LAS CIFRAS»): sobre 4.006 combinaciones, unificarlos
cambiaría una cifra impresa en 547. Y SCRUM-624 (MEDICIÓN 2) ya lo nombra como patrón: «el papel que ve el
cliente y el registro que ve Hacienda se calculan por dos motores distintos». Lo que falta es medirlo sobre el
camino de emisión de hoy (facturas por tramos incluidas, ver SCRUM-624c). Lo mide S3 (orquestador, 19-oct).

## SCRUM-1444e · El PDF de una revisión se llama como el número que lleva dentro

**Medido contra:** `origin/main` = `bb779847e405be1501fd6c285f1ac205fa585082` · 2026-12-24T06:24:01Z
A9: sin fallo que generalice — es el hueco que la segunda tanda dejó escrito («los nombres de fichero no llevan la revisión»)

**Texto firmado** por el orquestador, por delegación, el 24-dic-2026 (respuesta a SCRUM-1444 c.24789): en revisiones, `presupuesto-12.1.pdf`; sin revisión, `presupuesto-12.pdf`, como hasta ahora.

| sitio | antes (revisión 12.1) | ahora |
| --- | --- | --- |
| adjunto del correo, por Resend y por el respaldo SMTP (`email.service.ts`) | `presupuesto-12.pdf` | `presupuesto-12.1.pdf` |
| PDF de la página del cliente (`quoteDecisionLanding.routes.ts`) | `presupuesto-12.pdf` | `presupuesto-12.1.pdf` |

Los tres usan `numeroQueImprimeElPapel`, la misma regla que el rótulo de la página y el asunto del correo. `displayQuoteNumber` (`P260012`) NO se usa: el PDF imprime `#12`.

Prueba: `tests/scrum1444e-nombre-del-pdf-de-una-revision.test.mjs`, 5 casos; los tres de la revisión, rojos antes.
Mutaciones: catálogo → `tests/scrum1444e-nombre-del-pdf-de-una-revision.test.mjs`

**No hecho:** el PDF que abre el PROFESIONAL (`quotesAdmin.routes.ts`) sigue como `presupuesto-12.pdf` también en una revisión. El portal y el bot son de J2. No se ha visto en un correo de verdad.

## SCRUM-1444f · El PDF que abre el profesional, con la misma regla

**Medido contra:** `origin/main` = `6188c46754ad2059cd17badd708dd945c1ebab68` · 2026-12-24T06:38:03Z
A9: sin fallo que generalice — es el resto que 1444e dejó escrito en su «No hecho»

**Texto firmado** por el orquestador, por delegación: SCRUM-1444 c.24803. La ficha de los cuatro sitios (1444e y 1444f) es `docs/microcopy/2026-12-24-SCRUM-1444-nombre-del-pdf-del-presupuesto.md`.

`GET /admin/quotes/:id/pdf` (`quotesAdmin.routes.ts`): la revisión 12.1 se abre como `presupuesto-12.1.pdf` (antes, `presupuesto-12.pdf`). Sin revisión, igual que hoy. Usa `numeroQueImprimeElPapel`.

Prueba: `tests/scrum1444f-nombre-del-pdf-del-profesional.test.mjs`, 3 casos; el de la revisión, rojo antes. Los otros dos son controles y pasaban ya.
Mutaciones: catálogo → `tests/scrum1444f-nombre-del-pdf-del-profesional.test.mjs`

**No hecho:** no se ha visto en yaqu.app. El portal y el bot son de J2.

## SCRUM-1444g — El recordatorio al cliente y los avisos al profesional llevan la revisión

**Medido contra:** `origin/main` = `4e75e983f5a0962e726a8eb0d11cb23db4a63082` · 2026-12-24T07:29:39Z (hora de GitHub).

A9: sin fallo que generalice — son sitios que quedaban sin pasar por `numeroQueImprimeElPapel`, la regla que ya había.

Mutaciones: catálogo → `tests/scrum1444g-numero-con-revision-en-los-avisos.test.mjs`

| sitio | revisión 1 del 12, antes | ahora |
|---|---|---|
| Recordatorio al cliente por WhatsApp (`quote_decision_es`, variable 3) | 12 | 12.1 |
| Aviso «Recordatorio de presupuesto no entregado» en la ficha | #12 | #12.1 |
| Aviso «Presupuesto … caducado» en la ficha | #12 | #12.1 |

El original sigue saliendo como 12. Mismos textos y misma plantilla. La variable viaja como texto (`String(t)`) y la
comprobación previa al envío admite «12.1»; la función del número también devuelve texto. La aceptación por parte de Meta
no se ha probado: no se ha enviado nada.

**Visto de paso, sin tocar:** el PRIMER envío por WhatsApp (`sendQuote.service.ts`), su apunte en la ficha y el del correo
(`quotesAdmin.routes.ts`) también usan `quoteNumber ?? id`.

**No hecho:** no se ha visto en yaqu.app.

## SCRUM-1444h — El primer envío del presupuesto, sus apuntes y la cita llevan la revisión

**Medido contra:** `origin/main` = `4e75e983f5a0962e726a8eb0d11cb23db4a63082` · 2026-12-24T07:33:16Z (hora de GitHub).

A9: sin fallo que generalice — son los sitios que la 1444g dejó anotados, con la misma regla del número.

Mutaciones: catálogo → `tests/scrum1444h-numero-con-revision-en-el-primer-envio.test.mjs`

| sitio | revisión 1 del 12, antes | ahora |
|---|---|---|
| Primer WhatsApp al cliente: texto, botón y plantilla | 12 | 12.1 |
| Apunte «enviado por WhatsApp» en la ficha | #12 | #12.1 |
| Apunte «enviado por email» en la ficha | #12 | #12.1 |
| Título de la cita del calendario del trabajo | #12 | #12.1 |

**Sin revisión no cambia nada:** la prueba compara el envío entero, byte a byte, con un literal que se comprobó en verde
sobre el código anterior. También sin número, que sigue saliendo con el id de siempre. Sube en el mismo PR que la 1444g:
por separado, el cliente leería «12» en un mensaje y «12.1» en el otro.

**Permiso para subir la 1444g y la 1444h** (tocan mensajes de WhatsApp): el ampliado del fundador, uuid
`202e5a87-264d-48ec-8226-1a091c8b3010`, 2026-12-24T00:47:20Z, leído en su origen por S1: «los cambios de programa con
todas las pruebas en verde, también si tocan cobros, WhatsApp». No incluye enviar mensajes: no se ha enviado ninguno. El
orquestador leyó los dos cambios antes de subirlos.

**No hecho:** la ficha del Trabajo es de la S2 (1444i). No se ha enviado nada ni se ha visto en yaqu.app.
## SCRUM-1444i · La ficha del trabajo nombra la revisión del presupuesto

**Medido contra:** `origin/main` = `ce95cda8bcc066d3bcf964fce774af06ea086070` · 2026-12-24T07:40:25Z
**Skill UI:** cargada
A9: sin fallo que generalice — es la pantalla que 1444c dejó pendiente de migrar («`number` sigue mientras S2 migra»)

La ficha del trabajo llamaba «Presupuesto #12» a la revisión 12.1. Ahora usa `quote.numeroVisible`, que el servidor ya mandaba; sin él, el número de siempre. Ningún texto nuevo: es el número que ya imprime el papel.

| sitio | antes (revisión 12.1) | ahora |
| --- | --- | --- |
| subtítulo de la ficha (`jobDetailView.js`) | `Presupuesto #12` | `Presupuesto #12.1` |
| bloque «Presupuesto» del lateral (`jobRailBlocks.js`) | `#12 · 1 nov` | `#12.1 · 1 nov` |
| fila de documento del presupuesto (`jobDetailView.js`) | `Presupuesto #12` | `Presupuesto #12.1`, pero **esa fila se construye y no se pinta** (el reparto la manda al lateral, que la dibuja por su cuenta) |

Prueba: `tests/scrum1444i-numero-con-revision-en-el-trabajo.test.mjs`, 3 casos. El de la revisión, rojo antes de tocar el subtítulo; el lateral lo sujeta su mutación.
Mutaciones: catálogo → `tests/scrum1444i-numero-con-revision-en-el-trabajo.test.mjs`

**No hecho:** el título de la ficha del presupuesto (`quotesDetailView.js`) sigue leyendo `quote.number`. No se ha visto en yaqu.app.

## SCRUM-1444j · La ficha del presupuesto se titula con su revisión

**Medido contra:** `origin/main` = `efe204a9bfdbf9ff62151bedb1d34e12814d73ee` · 2026-12-24T07:49:49Z
**Skill UI:** cargada
A9: sin fallo que generalice — es el resto que 1444i dejó escrito en su «No hecho»

La ficha de la revisión 12.1 (`quotesDetailView.js`) se titulaba «Presupuesto #12», en la cabecera y en el título de la vista. Ahora usa `numeroVisible`, que `GET /admin/quotes/:id` ya mandaba; sin él, el número de siempre. La palabra sigue saliendo del locale.

Prueba: `tests/scrum1444j-titulo-del-presupuesto-con-revision.test.mjs`, 3 casos; los dos de la revisión, rojos antes.
Mutaciones: catálogo → `tests/scrum1444j-titulo-del-presupuesto-con-revision.test.mjs`

Al duplicar una revisión, el nombre que llega al editor es «Copia de #12.1» (antes, «Copia de #12»).

**No hecho:** no se ha visto en yaqu.app.

## SCRUM-1444k — Los dos últimos sitios que decían el número sin la revisión

**Medido contra:** `origin/main` = `198ea58a183f04a7a51072c79039eaeeb4a743ba` · 2026-12-24T09:05:05Z (hora de GitHub).

A9: sin fallo que generalice — son los dos restos que vio la S3 (c.24860) de la misma familia que 1444g y 1444h.

Mutaciones: catálogo → `tests/scrum1444k-numero-con-revision-en-dos-sitios.test.mjs`

| sitio | con revisión, antes | ahora | sin revisión |
|---|---|---|---|
| correo al técnico al aprobar su presupuesto | `#12` | `#12.1` | igual que antes |
| paquete de disputa, fila «Presupuesto» (la lee el banco) | `#12` | `#12.1`, como el PDF firmado | igual que antes |

La consulta de aprobar no traía `revision`: se añade. La del paquete ya traía el presupuesto entero. En
`invoicesAdmin.routes.ts` cambian esa fila y su import, nada más. Los textos no cambian.

**No hecho:** no se ha visto en yaqu.app.

## SCRUM-1444l — La respuesta al profesional tras «Aprobar y enviar» un mantenimiento

**Medido contra:** `origin/main` = `758adf9cbc651cac220f79c212df3579dd150cf5` · 2026-12-27T10:20:07Z (hora de GitHub).

A9: sin fallo que generalice — es el sitio que quedó «sin asignar» en c.24872, con la misma regla del número.

Mutaciones: catálogo → `tests/scrum1444l-numero-con-revision-en-mantenimiento.test.mjs`

`maintenance.service.ts` contesta por WhatsApp (texto libre, no plantilla) al **profesional** que pulsa el botón. Decía
`quoteNumber ?? id`; ahora usa `numeroQueImprimeElPapel`, como el mensaje que recibe el cliente en ese mismo envío.

| presupuesto | antes | ahora |
|---|---|---|
| revisión 1 del 12 | `#12` | `#12.1` |
| sin revisión | `#12` | `#12`, el mensaje entero igual |
| sin número | `#991` (el id) | igual |

**Hoy ese caso no se da por el camino normal, leído en el código:** el botón lleva el id del borrador que acaba de crear
el ciclo, que nace con revisión 0, y una revisión es otra fila con otro id. El cambio deja la regla en un solo sitio; no
corrige un mensaje que alguien esté recibiendo mal.

**No hecho:** no se ha enviado nada ni se ha visto en yaqu.app.

### SCRUM-1444l, segunda parte · El pie del PDF del albarán

Mutaciones: catálogo → `tests/scrum1444l-albaran-con-la-revision.test.mjs`

El pie decía «Presupuesto nº 12» aunque el trabajo saliera de la revisión 12.1. Ahora dice «Presupuesto nº 12.1», con
`numeroQueImprimeElPapel`. Lo lee el cliente. El rótulo no cambia y `referenciaPresupuesto` sigue aceptando lo de antes: el
número ya escrito viaja en un campo aparte.

**Un albarán ya firmado sale como se firmó.** El PDF se guarda en disco, pero se regenera cuando falta (cada despliegue), así
que cambiar la plantilla sin más habría cambiado papeles firmados. Mismo mecanismo que 1668b: la firma guarda
`papelConRevision: true` en su sobre, fuera del hash; sin la marca, el pie sale sin la revisión. Nunca se rellena a posteriori.
El número del presupuesto no entra en la huella, ni antes ni ahora.

| albarán | pie antes | ahora |
|---|---|---|
| sin firmar, revisión 1 del 12 | `12` | `12.1` |
| firmado antes de este cambio, revisión 1 del 12 | `12` | `12` |
| firmado después, revisión 1 del 12 | `12` | `12.1` |
| sin revisión, sin número o sin presupuesto | el de siempre | igual |

Comparado con main a reloj fijo, siete papeles: los seis que no deben cambiar salen iguales byte a byte y en imagen; el séptimo
es el sin firmar de la revisión. Límite: un papel sin firmar que ya se entregó decía «12» y, si se vuelve a sacar, dirá «12.1».

**No hecho:** no se ha visto en yaqu.app.
## SCRUM-1444m — un presupuesto con versión más reciente no se le manda al cliente

**Medido contra:** `origin/main` = `7cd5e4466cddf267972a1e75feac3abea0cf29bf` · 2026-12-27T11:09:12Z

**Skill UI:** cargada (`yaqu-premium-ui`). Un solo cambio de pantalla: una condición, sin estilos ni textos.

Desde SCRUM-1302 el enlace de una versión sustituida ya no deja aceptar, pero se podía seguir mandando por cuatro
puertas. Las cuatro se vieron en rojo antes del arreglo, con la base doblada y el envío simulado.

| Puerta, con una versión sustituida | Antes | Ahora |
|---|---|---|
| Botón antiguo del mantenimiento | sale la vieja y el plan avanza | no sale nada; «Ese borrador ya no existe (¿lo gestionaste desde el panel?).» |
| WhatsApp del panel | sale la vieja, y un borrador pasa a enviado | 409 `quote_has_newer_version`, sin escribir nada |
| Correo del panel | sale la vieja, y un borrador pasa a enviado | 409 `quote_has_newer_version`, sin escribir nada |
| Recordatorio automático | se recuerda la vieja | ni se recuerda ni se marca, y no quita sitio a las demás |
| Ficha, tras ese rechazo por WhatsApp | ofrecía copiar o mandar la vieja y le creaba la llave | dice el motivo y no ofrece nada más |

La vigente se envía y se reenvía igual. Una aceptada o rechazada también se puede reenviar, como ya permite su página.
El mismo número de otro año no cuenta como versión nueva.

La pregunta es una sola, `estaSustituido`, en `versionMasReciente.ts`, y se hace antes de crear la llave o de escribir.
El texto es el que ya había (`quoteHasNewer`). No se usa la segunda frase de `mensajeDeVersionMasReciente` porque le
habla al cliente («Abre el enlace de la versión nueva que te haya enviado…») y aquí lee el profesional.

A9: sin fallo que generalice — es lo que quedaba de SCRUM-1302: el enlace ya no dejaba aceptar la sustituida, pero se seguía mandando.

No se crea ningún envío, solo se quitan. Sin cambios de esquema.

Mutaciones: catálogo → `tests/scrum1444m-version-sustituida-no-se-envia.test.mjs` (7, las 7 caen).

**No hecho:** no se ha visto en yaqu.app. El bot (`botFlow.service.ts`, presupuestos enviados con «Ver y firmar») y el
«Acepto» por texto (`whatsappIncoming.routes.ts`) no miran la versión: leído, no probado, y sin tocar porque son de J2.
Las rutas `/enlace` y `/enlace-copiado` tampoco la miran.

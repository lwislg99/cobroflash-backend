# Auditoría del camino de emisión — qué existe HOY de VeriFactu

**Medido:** 19-ago-2026 · **Contra:** `origin/main` = `8fe28531` · **Rama:** `scrum-525-auditoria-emision`
**Alcance:** solo lectura. No se modificó ni una línea de código. No se tocó producción, ni leyendo.
**Instrumentos:** búsqueda de texto (`grep`) y lectura del árbol sintáctico (AST con `typescript`).

> **Cómo leer esto.** Cada sección empieza con **la conclusión en una frase**. Debajo va el detalle
> con fichero y línea. Toda afirmación sin coordenada está marcada **NO MEDIDO**, con esas palabras.
> Si un documento del proyecto y el código discrepan, **gana el código**.

---

## Resumen para quien tenga que explicarlo en una reunión

**Hoy YaQu prepara la factura entera y la sella, pero no la manda a ningún sitio. No hay envío a la
Agencia Tributaria, y no lo ha habido nunca desde este código.**

Y la respuesta a la pregunta de los dos carriles es la tercera: **no existe ninguno de los dos.** El
código no distingue «remito en nombre de otro» de «remito en nombre propio», porque **no remite**.

Lo que sí existe, y es mucho, es toda la parte de **preparar y sellar**: la huella encadenada, el QR
de cotejo, y el XML del registro con el formato oficial. Ese XML **se descarga**, no se transmite.

---

## 1 · El camino de una factura, de punta a punta

**En una frase: de nueve eslabones, siete existen y funcionan; los dos últimos —la cola de remisión
y el envío— no se han construido nunca.**

| # | Eslabón | Estado | Fichero y línea |
|---|---|---|---|
| 1 | Puerta de emisión (usuario y admin) | **EXISTE** | `src/modules/invoicing/app/routes/invoice.routes.ts:12` · `src/modules/system/app/routes/invoicesAdmin.routes.ts:115` |
| 2 | Decide qué documento sale (factura / justificante / ninguno) | **EXISTE** | `src/modules/invoicing/domain/facturaSuelta.ts:91-95` *(cita puesta al día el 21-nov-2026, SCRUM-1787i: era 85-89; la movieron las importaciones y los dos códigos de error del vencimiento y las formas de pago)* (`modoDocumentoSuelto`) — SCRUM-1027 (21-sep-2026) movió la línea: la afirmación sigue igual, «justificante» ya no es uno de los desenlaces posibles (regla 24 / SCRUM-612c) |
| 3 | Numeración de serie | **EXISTE** | `src/modules/invoicing/domain/invoiceNumber.service.ts:337` *(cita puesta al día el 9-dic-2026, SCRUM-1980 F2: era la 336, la movió el origen nuevo C7-trabajo; antes, el 20-nov-2026, SCRUM-1780c: era la 335; la movió el origen nuevo de SCRUM-1780c)* (`allocateInvoiceNumber`) — SCRUM-735 (23-sep-2026) movió la línea: el año de la serie pasó a derivarse de la zona del merchant; SCRUM-1216b (28-sep-2026) la volvió a mover: `seqDeLaSerieF`, la función pura del arranque declarado, va por encima; SCRUM-825 (28-sep-2026) la subió al retirar el generador de referencias `J-`, que estaba por encima |
| 4 | Huella SHA-256 y encadenado a la anterior | **EXISTE** | `prisma/schema.prisma:1014-1020` *(cita puesta al día el 27-dic-2026, SCRUM-2198u: el DNI del dueño en Merchant, con su comentario, la baja cuatro líneas (era 1010-1016); antes, el mismo día, SCRUM-2198: el nº de autorización en Merchant, con su comentario, la baja cuatro líneas (era 1001-1007); el 15-dic-2026, SCRUM-2008: el interruptor de pasar trabajos en Merchant, con su comentario, la baja tres líneas (era 998-1004); el 4-dic-2026, SCRUM-1941: la columna del lote de importación en Customer, con su comentario y su índice, la baja nueve líneas (era 989-995); el 3-dic-2026, SCRUM-1906: el contador de clientes en Merchant y el número con su índice único en Customer la bajan once líneas (era 978-984); el 28-nov-2026, SCRUM-1876b: las tres columnas y el índice de Customer que ya estaban en las bases suben seis líneas (era 972-978); el 24-nov-2026, SCRUM-665f: el merge de main suma las dos cosas de abajo, de ahí 972-978; SCRUM-665e: la huella del PDF y su comentario van entre las dos (eran 970-976); SCRUM-914d: era 970-971 por las dos relaciones con los equipos del cliente en Merchant y Customer; antes, SCRUM-1787i: era 957-958; la movieron las dos columnas nuevas de la factura, vencimiento y formas de pago, y la de las Observaciones de SCRUM-1787l)* (`vf_hash`, `vf_prev_hash`) — SCRUM-1107 (25-sep-2026) movió la línea: la retención de garantía de obra añadió campos por encima en el mismo modelo; SCRUM-1216b (28-sep-2026), dos columnas del arranque en `merchants`; SCRUM-1296 (30-sep-2026), la relación con la cola de remisión en `merchants`; SCRUM-1102f (1-oct-2026), las dos columnas del SII y del domicilio foral en `merchants`; SCRUM-1273 (14-oct-2026), `archived_at` en `quotes`. La afirmación NO cambia: la huella y el encadenado siguen exactamente donde estaban |
| 5 | Sellado en el momento de emitir | **EXISTE** | `src/modules/invoicing/domain/selladoEstado.ts:120` (`sellarTrasEmision`), invocado desde `src/lib/invoicing.ts:17` — SCRUM-1296 (30-sep-2026) movió la línea: una importación y el `email` del merchant, para reconocer al demo; SCRUM-1779d (20-nov-2026), otra importación |
| 6 | QR de cotejo para el cliente | **EXISTE** | `src/modules/invoicing/domain/verifactu.service.ts:185` (`buildVeriFactuQrUrl`) — SCRUM-735 movió la línea; SCRUM-1296, una importación de tipos |
| 7 | XML del registro, con el sobre oficial | **EXISTE — pero su destino es una DESCARGA** | `src/modules/fiscal/verifactu/registro.builder.ts:591` (`construirSobreRegFactu`) → `src/modules/invoicing/domain/verifactu.service.ts:715` (`buildVerifactuRegistrosXml`) → consumido en `src/modules/exports/app/routes/exports.routes.ts:253` y `:568` — SCRUM-1051 (23-sep-2026) movió la línea: el bloque S2 se insertó antes de la función; SCRUM-1296, una importación de tipos; SCRUM-1330, la guarda de «ya sellada»; puesta al día el 13-oct-2026 (SCRUM-1524c): la segunda decía 563 |
| 8 | Cola de remisión (`VfSubmission`) | **NO EXISTE una cola que alguien vacíe — hay una tabla que la emisión llena y que ningún proceso vacía** | Corregido el 8-oct-2026 (SCRUM-1500e, decisión del fundador en SCRUM-1500 c.18925): aquí decía «ningún modelo del esquema», cierto el 19-ago-2026 y falso desde el 30-sep-2026 (SCRUM-1296). Medido en SCRUM-1500d (Jira c.18919) y repetido idéntico el 8-oct-2026: el esquema tiene el modelo — `prisma/schema.prisma:2174` *(cita puesta al día el 28-dic-2026, SCRUM-1762ar: la columna papelCongelado del parte, con su comentario, la baja cuatro líneas (era la 2170); antes, el 27-dic-2026, SCRUM-2198u: las columnas de los cuatro huecos la bajan 15 líneas (era la 2155); antes, el mismo día, SCRUM-2198: las columnas y la tabla de los mantenimientos la bajan 78 líneas (era 2072); el 23-dic-2026, SCRUM-2127: la columna archivedAt de Job, con su comentario y su índice, la baja cinco líneas (era la 2067); antes, el 21-dic-2026, SCRUM-2063: las siete columnas de la lista de espera en QuoteRequest, con su comentario y una línea en blanco, la bajan nueve líneas (era la 2058); antes, el 15-dic-2026, SCRUM-2008: el interruptor de pasar trabajos en Merchant, con su comentario, la baja tres líneas (era la 2055); antes, el 9-dic-2026, SCRUM-1980 F2: la columna invoiceId de Expense, con su comentario y su índice, la baja siete líneas (era la 2048); antes, el 8-dic-2026, SCRUM-1941: la columna del lote de importación en Customer, con su comentario y su índice, la baja nueve líneas (era la 2039); antes, el 4-dic-2026, SCRUM-1940: la columna de los «qué hay que hacer» propios del parte, con su comentario, la baja siete líneas (era la 2032); antes, el mismo día, SCRUM-1939: el modelo nuevo de los tramos de tiempo del parte, con sus comentarios, entra en un solo bloque por encima y la baja 31 líneas (era la 2001); antes, el mismo día, SCRUM-1938: la columna texto de Attachment la baja una línea (era la 2000); antes, el 3-dic-2026, SCRUM-1898: la columna jobId de Expense, con su comentario y su índice, la baja ocho líneas (era la 1992); antes, el mismo día, SCRUM-1906: el contador de clientes en Merchant y el número con su índice único en Customer la bajan once líneas (era la 1981); el 28-nov-2026, SCRUM-1876b: las once líneas de los objetos que ya estaban en las bases, más sus comentarios, la bajan 19 (era la 1962); el 24-nov-2026, SCRUM-665f: el merge de main suma las dos cosas de abajo; SCRUM-665e: la baja cinco líneas la huella del PDF con su comentario (era la 1913); SCRUM-914d: era la 1908, la movió el modelo de los equipos del cliente y sus cuatro referencias por encima; antes, SCRUM-1787i: era la 1895, y antes la 1882 (SCRUM-1780c); la movieron las dos columnas nuevas de la factura, vencimiento y formas de pago, y la de las Observaciones de SCRUM-1787l)* (`model VfSubmission`) —; sellar una factura deja su alta en `pending` — `src/modules/invoicing/domain/encolarRemision.ts:61` (`vfSubmission.create`), que se ejecuta de verdad porque lo llama `sellarTrasEmision` en `src/modules/invoicing/domain/selladoEstado.ts:203` (`encolarAltaTrasSellado`; línea movida por SCRUM-2117 el 23-dic-2026, antes por SCRUM-1779d el 20-nov-2026) —; y el único código que la sacaría de ahí, `procesarObligado`, existe, tiene tests y no lo llama ni lo carga nadie: ni un cron, ni una ruta, ni el arranque. No se encola ninguna anulación. **NO MEDIDO:** ninguna base de datos —ni si la tabla existe en producción, staging o dev, ni cuántas filas tiene— ni el valor de `SIF_ENABLED` en Railway, sólo su valor por defecto en el código. Detalle: `docs/master/SCRUM-1500.md`, tramos «SCRUM-1500d» y «SCRUM-1500e»; ver medición abajo |
| 9 | Envío telemático a la AEAT | **NO EXISTE** | ninguna llamada de red; ver medición abajo |

**Los tres números cuadran:** EXISTE 7 + EXISTE PERO APAGADO 0 + NO EXISTE 2 = **9 eslabones**.

> 🔴 **Que la columna «APAGADO» esté a cero es el hallazgo, no un detalle.** No hay un interruptor
> esperando a que alguien lo encienda: los dos últimos eslabones **no están escritos**. Es una
> diferencia enorme para planificar — «encender algo» son horas; «construirlo» es otra cosa.

### ¿Dónde se para hoy el camino?

**Se para justo después de sellar.** Se genera el registro, se sella la huella, se encadena y se
pinta el QR. **~~No se encola y~~ no se envía.** *(Corregido el 8-oct-2026, SCRUM-1500f, decisión del fundador en SCRUM-1500 c.18970: aquí decía «No se encola y no se envía.», y «no se encola» es falso desde el 30-sep-2026 (SCRUM-1296). Medido en SCRUM-1500d (Jira c.18919): sellar una factura deja su alta en `pending` — hay una tabla que la emisión llena y que ningún proceso vacía. No se encola ninguna anulación. «No se envía» sigue en pie: llamadas a `procesarObligado`: 0; llamadas a `enviarSobre`: 0. NO MEDIDO: ninguna base de datos —ni si la tabla existe en producción, staging o dev, ni cuántas filas tiene— ni el valor de `SIF_ENABLED` en Railway. El tachado es deliberado: conserva lo que decía.)*

> **Nota del 25-sep-2026 (SCRUM-1127):** desde ese día existen
> `src/modules/fiscal/verifactu/sif.client.ts` (con una llamada `https.request`) y `sif.cola.ts`.
> **Ningún código los llama**, el endpoint no está en `src/` y solo se han probado contra un
> servidor falso. Los eslabones 8 y 9 siguen en **NO EXISTE**: hay piezas, pero no hay envío. Si
> se repite el instrumento AST de abajo, esa llamada aparece en la zona fiscal, y **no es una
> salida a la AEAT mientras no tenga llamante**. Expediente: `docs/master/SCRUM-1127.md`.

### ¿Se ha enviado alguna vez algo a la AEAT desde este código?

**No.** Y no es una impresión: es lo que dieron los dos instrumentos.

* **Instrumento de texto.** Buscando `aeat.es`, `agenciatributaria`, `SistemaFacturacion` y
  similares en `src/`, los únicos aciertos son: dos **espacios de nombres XSD**
  (`src/modules/fiscal/verifactu/registro.builder.ts:10-11`), la **URL del QR que escanea el cliente**
  (`src/modules/invoicing/domain/verifactu.service.ts:197`) y **enlaces a la especificación dentro de comentarios**
  (`src/modules/invoicing/domain/verifactu.service.ts:8`). Ninguno es un destino de envío.
* **Instrumento AST.** Contando llamadas de red en `src/modules/fiscal/` y `src/modules/invoicing/`:
  18 aciertos, y al mirarlos uno a uno **ninguno sale a la AEAT** — son definiciones de rutas de
  Express (`router.get` / `router.post`), lecturas de `Map` (`.get`) y una sola llamada real,
  `src/modules/invoicing/infra/pdf/pdf.service.ts:121`, que es un `axios.get` **para descargar el
  logo del profesional** y ponerlo en el PDF.
* **Control positivo del detector:** el mismo instrumento encuentra **16** llamadas de red en
  `src/integrations/` (por ejemplo `src/integrations/enviarCorreo.ts:112`, `src/integrations/gemini.ts:89`, `src/integrations/mercadopago.ts:51`). Si
  hubiera dado cero ahí, el detector estaría roto y su «cero» en la zona fiscal no valdría nada.
* **Suelo de ceguera, y saltó de verdad.** En su primera ejecución el instrumento no supo localizar
  la zona fiscal y **abortó diciendo `CIEGO: zona fiscal = 0`** en vez de informar «0 llamadas de
  red». Se corrigió el emparejado de rutas y se repitió. Queda escrito porque es la diferencia
  entre «medido que no hay» y «no supe mirar», y aquí esa diferencia es un incumplimiento
  tributario de un tercero.

---

## 2 · Los dos carriles de representación

**En una frase: no existe ninguno de los dos. El código no distingue en nombre de quién se remite,
porque no remite.**

**La respuesta es la (c).** Y con las palabras que pedía el encargo: **no existe**.

| Carril | ¿Existe código? |
|---|---|
| Colaborador social (YaQu remite con su certificado por apoderamiento) | **no existe** |
| Merchant (cada profesional aporta su certificado) | **no existe** |

**Cómo se midió.** Búsqueda en `src/` de `certificad`, `.p12`, `.pfx`, `pkcs12`, `mtls`,
`clientCertificate`, `apoderamiento`, `colaborador social`, `representante`. Los aciertos son
**todos ajenos** a la remisión:

* `src/modules/exports/app/routes/exports.routes.ts:525` — un **comentario** que dice que el envío
  telemático requiere certificado y está pendiente.
* `src/modules/invoicing/domain/verifactu.service.ts:696` — otro **comentario** con el mismo aviso.
* `src/modules/jobs/domain/albaranFirmante.ts:53-63` — «representante» referido a **quién firma un
  albarán en obra**, no a representación ante la AEAT.
* `src/modules/jobs/infra/albaranPdf.service.ts:412` y `src/modules/jobs/domain/albaran.service.ts:896` — «certificado de
  evidencias» de una **firma en obra**, nada que ver con un certificado digital de la FNMT.

**No hay lectura de ningún fichero de certificado, ni configuración de mTLS, ni ningún campo que
distinga «en nombre propio» de «en nombre de otro».**

> ✅ **La hipótesis del fundador era correcta.** Se midió para desmentirla y no se pudo: el carril
> colaborador **no está construido**. Lo que sí existe es lo de la sección 3.

---

## 3 · Los semáforos: son tres y ninguno mira antes de enviar

**En una frase: los tres «semáforos» son cosas distintas, ninguno comprueba nada antes de enviar, y
dos de los tres son documentación, no código.**

| Semáforo | Qué mide | ¿Vivo o documentación? | ¿Antes o después de enviar? |
|---|---|---|---|
| `docs/legal/SEMAFORO_CALIBRACION.md` | Gravedad de cada **código de error de la AEAT** (rojo/ámbar/verde) | **Documentación.** Su propia cabecera dice «RECON fiscal. **Cero código**» (`docs/legal/SEMAFORO_CALIBRACION.md:3`) | **DESPUÉS** — clasifica lo que la AEAT respondería |
| `docs/legal/SEMAFORO_MAPA_EMISION.md` | Mapa del camino de emisión | **Documentación**, y con coordenadas desfasadas (SCRUM-513) — las coordenadas del mapa están en `docs/legal/SEMAFORO_MAPA_EMISION.md:226` y `:258` | Ninguno: es un mapa |
| `public/dashboard/js/semaforoFiscal.js` | Avisos fiscales en pantalla | **Código vivo y cargado** (`public/dashboard/index.html:230`), pero su texto sale con marcador `PENDIENTE_ASESOR` (`public/dashboard/js/semaforoFiscal.js:37`) | **Ninguno de los dos** — no mira envíos |

> 🔴 **Aquí está deshecha la confusión del encargo.** El semáforo que se recordaba «del carril
> colaborador» existe —es `SEMAFORO_CALIBRACION.md`— pero **es un semáforo de conformidad del
> registro, no de representación**, y además **es un documento, no código**: lo dice su propia
> cabecera. Clasifica qué gravedad tendría cada error que devolviera la AEAT; es decir, sirve para
> **interpretar una respuesta que hoy no se puede recibir, porque no se envía nada**.

---

## 4 · Las comprobaciones previas al envío

**En una frase: lo que valida la FORMA del registro está construido; lo que gobierna el ENVÍO no
existe, porque no hay envío.**

| Comprobación | Estado | Fichero y línea |
|---|---|---|
| Validación contra los XSD oficiales | **CONSTRUIDA** | `tests/scrum240-sobre-unico.test.mjs` (citado en `src/modules/invoicing/domain/verifactu.service.ts:855`); espacios de nombres en `src/modules/fiscal/verifactu/registro.builder.ts:10-11` |
| Huella encadenada (cada factura apunta a la anterior) | **CONSTRUIDA** | `prisma/schema.prisma:931-932`; sellado en `src/modules/invoicing/domain/selladoEstado.ts:119` |
| Estado de sellado explícito (`pendiente_de_sellado` / `sellado`) | **CONSTRUIDA** | `prisma/schema.prisma:921` |
| Campos obligatorios del registro | **CONSTRUIDA** | `src/modules/fiscal/verifactu/registro.builder.ts:552` (generador único del contenido) |
| Puerta que impide producir documento sin huella | **CONSTRUIDA** | `src/lib/invoicing.ts:122` y `:327` (`exigirDocumentoEmitible`) — SCRUM-1304, SCRUM-1330, SCRUM-1470c, SCRUM-1779d (20-nov-2026) y SCRUM-665e (23-nov-2026: el PDF congelado) movieron la línea |
| `Subsanacion` / `RechazoPrevio` / `SinRegistroPrevio` | **NO MEDIDO** | no se buscaron una a una en esta tanda |
| Cola `VfSubmission` | **LA TABLA EXISTE Y LA EMISIÓN LA LLENA; NINGÚN PROCESO LA VACÍA** | Corregido el 8-oct-2026 (SCRUM-1500e, decisión del fundador en SCRUM-1500 c.18925): aquí decía «INEXISTENTE», que el esquema tenía 25 modelos y ninguno se llamaba `Vf*`, `*Submission` ni `*Verifactu`, y que ningún fichero de `src/` mencionaba `vfSubmission`. Era cierto el 19-ago-2026 y es falso desde el 30-sep-2026 (SCRUM-1296). Medido en SCRUM-1500d (Jira c.18919) sobre 321 ficheros `.ts` de `src/` leídos por AST, 0 sin parsear: el esquema tiene `model VfSubmission`; toda llamada `<algo>.vfSubmission.<método>()` de `src/` son 7, y un acceso más por nombre de modelo; de las tres que escriben sólo se ejecuta la que crea la fila en `pending` — `src/modules/invoicing/domain/encolarRemision.ts:61` (`vfSubmission.create`) —, y las tres lecturas que se ejecutan sólo cuentan. Llamadas a `procesarObligado`: 0. Llamadas a `enviarSobre`: 0. **NO MEDIDO:** ninguna base de datos —ni si la tabla existe en producción, staging o dev, ni cuántas filas tiene— ni el valor de `SIF_ENABLED` en Railway. Detalle: `docs/master/SCRUM-1500.md`, tramo «SCRUM-1500d» |
| Control de flujo de envío (reintentos, ritmo) | **EL CÓDIGO EXISTE Y NADA LO EJECUTA** | Corregido el 13-oct-2026 (SCRUM-1500h, decisión del fundador en SCRUM-1500 c.18993): aquí decía «INEXISTENTE · no hay envío que gobernar». Desde el 30-sep-2026 (SCRUM-1296) el código de reintentos existe (`sif.cola.ts`: `MAX_INTENTOS`, `backoffS` y el paso a `manual_review`) y nada lo ejecuta: el proceso no carga ese fichero y `procesarObligado` tiene 0 llamadas (Jira c.18919). «No hay envío que gobernar» sigue siendo cierto. NO medido: sus tests no se han corrido hoy, ni ninguna base de datos, ni el valor de `SIF_ENABLED` en Railway. |

---

## 5 · Las banderas, y su valor real

**En una frase: las dos banderas fiscales están en `false` por decisión escrita en el código, y ese
`false` es una decisión, no un hueco.**

| Bandera | Dónde se declara | Valor por defecto | ¿Decisión o hueco? |
|---|---|---|---|
| `INVOICING_ES_ENABLED` | `src/core/flags.ts:16` | `false` | **DECISIÓN.** El propio fichero escribe el motivo al lado: «OFF hasta SIF-1 v2 8/8» |
| `SIF_ENABLED` | `src/core/flags.ts:17` | `false` | **DECISIÓN.** Con su motivo: «OFF hasta pruebas AEAT (S1-D)» |

**Cómo se resuelve el valor** (`src/core/flags.ts`, función `isFlagEnabled`): primero el país —las
dos son solo para España—, luego un posible override por merchant, luego la variable de entorno, y
si no hay nada, el valor por defecto de arriba.

> ⚠️ **«Ausente» y «false» aquí no se confunden, y conviene decirlo bien.** El `false` de
> `src/core/flags.ts:16-17` está **escrito y razonado en el código**: es una decisión. Lo que queda
> **NO MEDIDO** es si esas variables están además presentes o ausentes en el entorno de producción
> — **este ticket no toca producción, ni leyendo**. El efecto práctico hoy es el mismo (apagadas),
> pero la fuente de esa decisión sí está medida: es el código.

**Qué hace `SIF_ENABLED` hoy:** se **consulta y se guarda**, no decide un envío. En
`src/modules/invoicing/domain/invoiceNumber.service.ts:406-411` se lee junto a `INVOICING_ES_ENABLED`
para **congelar el modo fiscal del momento en el registro de auditoría**. No hay ninguna rama del
código que, al ponerla en `true`, empiece a transmitir: **ese código no existe**.

---

## 6 · Lo que falta para poder enviar de verdad

**En una frase: falta una decisión que no es técnica, y falta construir los dos últimos eslabones.**

### Decisiones (no las toma quien programa)

1. **Elegir el carril de representación.** Está planteada como pregunta abierta en
   `docs/legal/PREGUNTAS_ASESOR.md` punto 1, y ese documento dice literalmente que **sin esa
   respuesta no se construye S1-D** (la remisión telemática). **Decisión del fundador con su
   asesor.** Hoy está aplazada.
2. **Aprobar el microcopy fiscal que ya está marcado.** `public/dashboard/js/semaforoFiscal.js:37` sale con
   `PENDIENTE_ASESOR`. **Decisión del asesor.**
3. **Decidir cuándo se encienden las dos banderas**, hoy apagadas por decisión escrita
   (`src/core/flags.ts:16-17`). **Decisión del fundador.**

### Construcción (después de la decisión 1, y solo entonces)

4. **La cola de remisión** (`VfSubmission` o equivalente): tabla, estados y reintentos. Hoy
   ~~**inexistente**~~ **una tabla que la emisión llena y que ningún proceso vacía** *(corregido el 8-oct-2026, SCRUM-1500e, decisión del fundador en SCRUM-1500 c.18925; medición de SCRUM-1500d, Jira c.18919: la tabla y sus cinco estados están en el esquema desde el 30-sep-2026 (SCRUM-1296) y la emisión la llena. Lo que sigue por construir es quien la vacíe: cron, worker o reintento, no hay; el único código que sacaría una fila de `pending` no lo llama ni lo carga nadie. No se encola ninguna anulación. NO MEDIDO: ninguna base de datos, ni filas, ni `SIF_ENABLED` en Railway. El tachado es deliberado: conserva lo que decía.)*
5. **El cliente de envío a la AEAT**, con el certificado del carril que se elija y su mTLS. Hoy
   **inexistente**.
6. **La lectura de la respuesta de la AEAT**, aplicando la clasificación que ya está calibrada en
   `SEMAFORO_CALIBRACION.md` — que hoy no puede usarse porque no llega ninguna respuesta.
7. **Las banderas `Subsanacion` / `RechazoPrevio` / `SinRegistroPrevio`** — **NO MEDIDO** si alguna
   parte existe ya; hay que medirlo antes de estimar.
8. **Que el profesional vea en qué modo está.** El máster (parte A8) describe los dos modos —«se
   guarda» y «se envía»— y dice que falta esa visibilidad.

---

## Discrepancias entre documentación y código

Se anotan porque el encargo lo pide, **y no se arreglan aquí** (SCRUM-513 tiene ticket propio):

* `docs/legal/SEMAFORO_MAPA_EMISION.md` tiene **coordenadas desfasadas** (están en `docs/legal/SEMAFORO_MAPA_EMISION.md:226` y `:258`, que es todo lo que el mapa cita). Constatado, no corregido.
* `src/modules/invoicing/domain/verifactu.service.ts:930` *(cita puesta al día el 13-oct-2026, SCRUM-1524c, permiso del fundador en SCRUM-1524 c.19292: el 16-sep-2026 era la 674, y «la 674» y «la 673» de este párrafo son las de aquel día)* — **MEDIDO el 16-sep-2026 (SCRUM-525c);
  esto ya no es «NO MEDIDO».** El encargo de aquella tanda daba por hecho que ahí había un comentario
  que **mentía sobre las rectificativas**. Esa afirmación queda **SIN CONFIRMAR**, porque lo que hay
  hoy en la 674 afirma lo contrario: «`TipoRectificativa` · **LA R1 SÍ ENTRA HOY EN EL REGISTRO**».
  La línea 673 que se citaba está **vacía**. No era un problema de ancla: era una afirmación que ya
  se puede cerrar.
* `src/modules/invoicing/domain/modoVisible.ts:21` afirma en un comentario que «**se envía** NO
  EXISTE. Cero clientes SOAP/mTLS». **Esta auditoría lo confirma por su cuenta**, con los dos
  instrumentos y el control positivo — no por creerse el comentario. [Corregido el 13-oct-2026, SCRUM-1500h, decisión del fundador en SCRUM-1500 c.18993: lo que esta auditoría confirmó es que nada envía, y eso sigue en pie. «Cero clientes SOAP/mTLS» es falso como «no existe ningún cliente» desde SCRUM-1127. Medido en SCRUM-1500g (Jira c.18986) y vuelto a leer el 13-oct-2026: hay UN cliente, `src/modules/fiscal/verifactu/sif.client.ts` —538 líneas, sobre SOAP, con opciones de mTLS que le llegan de fuera y una sola llamada de red, dentro de `enviarSobre`—, y NADIE lo llama: 0 importaciones de valor, y `enviarSobre` tiene 1 definición y 0 llamadas en `src/`. NO medido: el cliente no se ha ejecutado, y tampoco ninguna base de datos ni el valor de `SIF_ENABLED` en Railway. El comentario de `modoVisible.ts` se corrigió ese mismo día y dice ahora «Nada envía a la AEAT».]

## Qué queda NO MEDIDO

1. El valor de las banderas **en el entorno de producción** (no se toca producción).
2. Las banderas `Subsanacion` / `RechazoPrevio` / `SinRegistroPrevio`.
3. ~~El comentario de `src/modules/invoicing/domain/verifactu.service.ts:673` sobre
   rectificativas.~~ **JUBILADO el 16-sep-2026 (SCRUM-525b): ya no queda por medir.** No se borra,
   se dice qué pasó — **SCRUM-513 lo midió y lo corrigió**. Hoy ese comentario vive en
   `src/modules/invoicing/domain/verifactu.service.ts:930` *(cita puesta al día el 13-oct-2026, SCRUM-1524c: el 16-sep-2026 era la 674)* (la 673 se quedó vacía al reescribirlo)
   y declara él mismo que durante 18 días afirmó en falso que la R1 quedaba excluida del registro.
   Quien vuelva a esta lista no tiene que ir a mirarlo.
   **El tachado de arriba es deliberado, no un error de formato.** Se conserva la coordenada
   original —`:673`— tachada al lado de la viva —`:674`— para que la DERIVA de la línea se vea
   de un vistazo. Borrar el tachado haría que el punto pareciera no haber existido nunca; corregir
   el número en silencio haría invisible la deriva, que es justo lo que este apéndice mide.

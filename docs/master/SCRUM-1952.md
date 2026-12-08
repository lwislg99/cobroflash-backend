# SCRUM-1952 · Ver la FIRMA en el parte firmado y verlo como PDF (S4) · rama `scrum-1952-firma-y-pdf-del-parte`

**Medido contra:** `origin/main` = `94ede414ab316817db4d97b279b9396dd1e07814` · 2026-12-04T16:08:12Z (hora de GitHub)

Versión: Hotfix del piloto 2 (SCRUM-1937)

**Skill UI:** cargada (yaqu-premium-ui; tokens de styles.css/DESIGN.md: `--border`, `--r-md`, `--surface`,
`--muted`; un componente: el recuadro firmado de la ficha del parte, más su botón «Descargar PDF»).

A9: comprobación → `tests/scrum1952-firma-y-pdf-del-parte.test.mjs`

Mutaciones: catálogo → `tests/scrum1952-firma-y-pdf-del-parte.test.mjs`

Lo que salió mal (A9, contado por mí): ① el primer rojo fue de MÓDULO ausente (el fichero entero no cargaba),
no de cada caso; el rojo por caso se demostró después por mutación (4/4 mueren, abajo). ② Dos asserts de mi
test mentían sobre el instrumento y no sobre el código: contaban `/Subtype /Image` (pdfkit guarda un PNG con
alfa como imagen + máscara: 6 donde se ven 3) y leían el `textContent` de una caja, que el DOM del banco no
compone desde `innerHTML` («» con tres párrafos dentro). Corregidos con un contador que resta las máscaras
(con su control: el PDF con tres da 3) y leyendo los párrafos. ③ En mi pasada de mutación, la tercera
(pantalla, `.js`) corrió con el `dist` de la segunda aún compilado, y por eso sus «caídos» incluyen dos de
DOMINIO; su test nombrado cae igual.

Puesto S4, encargo del orquestador (cabecera del 4-dic). Espec: la descripción de SCRUM-1952 (literal del
fundador del 4-dic: «¿no estaría bien que en el parte se vea la firma, o haya forma de ver la firma, o verlo
rollo en un PDF de firma?»).

## ① Medición (antes de tocar nada; leído en el código de `origin/main`, no supuesto)

| pregunta del ticket | lo que hay hoy | dónde |
|---|---|---|
| ¿Cómo se guarda la firma del cliente al firmar un parte? | Trazo como **data-URI** (PNG/JPEG base64, tope 1.400.000 caracteres) en `partes_trabajo.signature_url`; con él `firmado_at`, `firmado_por_nombre`, `firmado_por_calidad`. La del técnico, en `signature_tecnico_url` + `firmado_tecnico_at` + `firmado_tecnico_nombre`. El sello (`contenido_hash`/`contenido_version`) es del CONTENIDO, no lleva al firmante ni el trazo. | `prisma/schema.prisma` (`ParteTrabajo`), `partes.routes.ts` `POST /:id/firmar` y `/:id/firmar-tecnico` |
| ¿Partes firmados SIN trazo? | Sí puede haberlos: hasta SCRUM-653 la ruta validaba el trazo y **lo tiraba** (comentario del esquema, medido el 3-sep-2026). Esos tienen `firmado_at` y nombre, y `signature_url` nulo. La pantalla y el PDF tienen que decir «firmado por X» sin inventar una imagen. | `schema.prisma` líneas del bloque SCRUM-653 |
| ¿Existe PDF del parte? | **No.** Ni ruta (`/admin/partes/:id/pdf` no existe; el router tiene 19 rutas y ninguna es PDF) ni generador. `albaranPdf.service.ts` dice en su cabecera «PDF del albarán / parte de trabajo», pero «parte de trabajo» ahí es el **albarán** (herencia de nombre, lo avisa `adminRouteDeclarations.ts`); no tiene una línea de `ParteTrabajo`. El albarán tiene `GET /admin/albaranes/:id/pdf` (`ensureAlbaranPdf`, pdfkit, a disco); el presupuesto, `generateQuotePdf` en `invoicing/infra/pdf/pdf.service.ts`. | `partes.routes.ts`, `jobs/infra/albaranPdf.service.ts` |
| ¿Qué enseña hoy el detalle del parte firmado? | En la sección «Firmas», por cada recuadro firmado, **solo texto**: «Firmado por el cliente {nombre}» / «Firmado por el técnico {nombre}». Ni trazo, ni fecha, ni calidad. Y no puede enseñar el trazo aunque quiera: `serializeParteParaElTecnico` **no manda los trazos** a propósito («la pantalla necesita saber si ya se firmó y quién, no repintar la imagen — y un data-URI por firma engorda cada respuesta del listado»). | `parteDetailView.js` `pintarLasDosFirmas`; `partes.routes.ts` `serializeParteParaElTecnico` |
| ¿Cómo lo hace el presupuesto? | El detalle trae `signatureUrl` y `firmaConTrazo` (criterio de píxeles del servidor, SCRUM-892) y pinta la imagen pequeña en línea junto a «✅ Firmado digitalmente». | `quotesDetailView.js` (bloque «Firma digital») |
| ¿Fotos y tiempo, para el PDF? | Fotos: `attachments` con `entityType: 'parte'`, bytes en Postgres (`data`), jpeg/png/webp, máx. 10. Tiempo: `parte_tramos` → `vistaDeTramos` (día, horas en la zona del negocio, duración de lo cerrado, `origen` «a mano»). | `partes.routes.ts` `fotosDelParte`, `tiempoDelParte`; `domain/parteTramos.ts` |

**Consecuencias para la obra:**

- (a) El trazo tiene que **viajar** para verse: va SOLO en el detalle (`GET /admin/partes/:id`), no en el
  listado ni en las respuestas de escritura — así el motivo de no mandarlo (engordar el listado) sigue en pie.
  `serializeParteParaElTecnico` no se toca.
- (b) El PDF se hace con **el motor de la casa**: pdfkit + el patrón visual y los ayudantes del PDF del
  albarán (`loadLogoBuffer`, `zonaDelMerchant`, tokens). Fichero propio en `jobs/infra/`, como el albarán
  tiene el suyo: **no se modifica** ni `albaranPdf.service.ts` (sus albaranes salen byte a byte) ni nada de
  `invoicing/` (regla 38: solo se IMPORTA `loadLogoBuffer`, igual que ya hace el albarán). Sin precios: las
  líneas salen de `lineasParaElTecnico` (las del papel firmado; la columna IMPORTE del impreso va en blanco).
  Sin la palabra «factura» en ningún sitio, tampoco el pie legal del albarán.

## ② y ③ Obra

Rótulos: 5 nuevos (R1–R5) firmados por el orquestador por delegación del fundador, **SCRUM-1656 comentario
23199** (uso nº53), R1 también en el PDF por confirmación del firmante en el mismo uso; el resto, reusos que
estrenan sitio. Ficha: `docs/microcopy/2026-12-04-SCRUM-1952-firma-y-pdf-del-parte.md`.

- **Dominio** (`src/modules/jobs/domain/firmasDelParte.ts`, nuevo): `firmasParaVer(parte, zona)` — por firma,
  el trazo SÓLO si es `data:image/(png|jpeg);base64,…` entero (va al `src` de una imagen), el nombre, la
  calidad con su etiqueta (`etiquetaCalidad`; un id desconocido da `null`, nunca el marcador), y fecha y hora
  en la zona del negocio. Ranura sin fecha = `null`. Los partes firmados antes de SCRUM-653 salen con
  `trazo: null`. SÓLO LEE.
- **(a) Ficha** — `GET /admin/partes/:id` añade `firmas` (sólo el DETALLE: `serializeParteParaElTecnico`, que
  sirven el listado y las escrituras, sigue sin trazos). `parteDetailView.js`: bajo «Firmado por …», el trazo
  (`.parte-firma-trazo`), «En calidad de: …» y «Firmado el … a las …». Tras firmar la ficha se vuelve a pedir
  al servidor, así que el trazo aparece sin recargar.
- **(b) PDF** — `src/modules/jobs/infra/partePdf.service.ts` (nuevo): pdfkit y el patrón del PDF del albarán
  (banda, logo, tokens). Emisor, cliente (nombre + NIF), datos del parte, las líneas del técnico por bloque
  (sin precios), notas, el tiempo (tramos cerrados + total), las fotos en miniatura (110 pt; WebP o sin bytes
  se saltan sin tumbar el papel), las dos firmas (trazo, firmado por, en calidad de, cuándo; la que falta lo
  dice) y la huella tal cual. Sin la palabra «factura» ni nada fiscal; sin pie legal. Se genera en cada
  petición (no se guarda en disco). `GET /admin/partes/:id/pdf`: `findParte` (merchant y sus obras), **409
  `parte_sin_firmar` en borrador**, `Cache-Control: private, no-store`. Declarada en `adminRouteDeclarations.ts`
  (técnico permitido, como el PDF del albarán). En la ficha, «Descargar PDF» (secundario) sólo con el parte
  firmado.
- **Regla 38**: del módulo de documentos fiscales sólo se IMPORTA `loadLogoBuffer`, como ya hace el albarán.
  Ni `albaranPdf.service.ts` ni nada de `invoicing/` cambia. El sello del parte no se calcula ni se escribe.

### Mutaciones (una pasada, sobre base verde 12/12)

| mutación | test que tiene que caer | resultado |
|---|---|---|
| `trazoQueSePuedePintar` deja pasar cualquier cadena | DOMINIO: un trazo que no es una imagen… | MUERE |
| la hora de la firma en UTC en vez de la zona | DOMINIO: las dos firmas… | MUERE |
| la ficha no pinta «Descargar PDF» | PANTALLA: «Descargar PDF» sólo desde la primera firma… | MUERE |
| el PDF no cierra con 409 en borrador | RUTAS (estructura)… | MUERE |

### Visto

PDF generado en local con datos de muestra y leído página a página: cabecera, emisor/cliente, datos, dos
bloques, notas, tiempo, 5 miniaturas, las dos firmas con su trazo y el pie. Sin precios ni texto fiscal.
El caso contra Postgres (rutas, tenencia, rol, 409, listado sin trazos) está gateado por `LIBRO_PG_URL`: en
local salió SALTADO (no lo he corrido aquí); lo corre el check obligatorio «build + tests (con banco
desechable)». Pendiente tras el merge: verlo en yaqu.app con la cuenta +qa.

### Censos que declaran lo nuevo (no se relaja ninguno)

- `tests/scrum992-partes-recortan-por-rol.test.mjs`: 18 → **19** rutas de partes; GET `/:id/pdf` decidida NO
  admin y por `findParte` (lo que ese test exige a toda ruta con `:id` no admin).
- `tests/scrum1762d-parte-ancho-y-hallmark.test.mjs`: la lateral del parte firmado lleva una salida más,
  «Descargar PDF», entre «Volver al trabajo» y «+ Nuevo presupuesto» (sigue: firmas y salidas dentro, datos fuera).
- `tests/scrum419-ci-declara-lo-que-no-corre.test.mjs`: +1 gateado por `LIBRO_PG_URL` (el caso de rutas).
- `GET /:id` con la zona ilegible: `firmas: null` y el parte se abre igual (lo destapó `scrum1780i`, cuyo doble
  no tiene `merchant`: con la primera versión el detalle daba 500). `trazoQueSePuedePintar` y
  `fechaYHoraDeFirma` quedan privados del módulo (scrum411: sin llamador fuera, no se exportan).

Vecinos corridos (todo `tests/*.test.mjs` que nombra `parteDetailView`, `partes.routes`,
`adminRouteDeclarations` o `/admin/partes`): **102 ficheros · 935 tests · 903 pass · 0 fail · 32 saltados**
(los gateados por banco). `npm run pre-push`: verde.

## 8-dic · la cola a verde (S3)

- Merge de `origin/main` (50787fcf7), limpio.
- Rojo REAL de la rama en el CI del 4-dic: **scrum1325b** — cuatro expresiones nuevas con `\w` o letras
  sin declarar (nombre del PDF en `Content-Disposition`, el data-URL del trazo de la firma dos veces, los
  marcadores `{clave}` de la plantilla del PDF). Las cuatro son de MÁQUINA y van declaradas así en
  `tests/_expresiones-de-texto.json`, con su motivo: es el dato que pide el guard, no el guard.
- Local tras el arreglo: scrum1325/1325b 19/19 · scrum411 + 652d + 683b + 419 + los de la rama (79 pass, 2 skip, 0 fail).

## 8-dic · el último rojo: el trinquete de SCRUM-903 (S4)

- CI de fc58f8d73 (run 48120727534): `build + tests` cae en **«SCRUM-903 · ⛔ TODO generador de PDF filtra
  sus marcadores»**. `partePdf.service.ts` es un generador de PDF (`new PDFDocument`) que no estaba en la
  lista ni pasaba por `textoParaDocumento`. Cura sin aflojar el guard (regla 41):
  ① `partePdf.service.ts` filtra sus rótulos y el «en calidad de» de cada firma con `textoParaDocumento`
    al entrar, antes de abrir el documento y fuera de todo `try` (el patrón del albarán). Sin textos nuevos.
  ② El trinquete de 903 pasa de dos a tres generadores, y exige que el del parte filtre.
  ③ Un caso de conducta nuevo en 903 (calidad con marcador → el PDF no se genera; con una válida sale),
    con su mutación en `MUTACIONES_QUE_ME_TUMBAN`, medida en rojo a mano antes de restaurar.
- Local: scrum903 + scrum1952 → 22 tests · 21 pass · 0 fail · 1 saltado (el de rutas, sin `LIBRO_PG_URL`).
- Fuera de esta rama: `meta-guard · parte 3` cae por **scrum1925 MUDO**, igual en `main` (run 48129430171).

# SCRUM-1938 · Fotos en el parte de trabajo (antes / después), con histórico en el trabajo (S1) · rama `scrum-1938-fotos-parte`

**Medido contra:** `origin/main` = `12798510894197275d42e565403447fcf98b360a` · 2026-12-04T11:10:40Z (hora de GitHub)

Versión: Hotfix del piloto 2 (SCRUM-1937)

**Skill UI:** cargada (yaqu-premium-ui; tokens de styles.css/DESIGN.md: `--neutral-100/200`, `--ink`, `--muted`,
`--border`, `--radius-sm`, `--r-md`, `--ring`, `--red-600`; una sección del parte y una pestaña del trabajo).

Puesto S1, encargo del orquestador (cabecera del 4-dic). Espec: `DISEÑO-1938-FOTOS-PARTE.md` (opción A) +
SCRUM-1938 c.23184. Textos firmados por delegación, uso **nº48** (SCRUM-1656 c.23182); literales en
`docs/microcopy/2026-12-04-SCRUM-1938-fotos-del-parte.md`. ALTER ② (`attachments.texto`) aplicado en
PRODUCCIÓN por el fundador el 4-dic («listo hecho»); **staging y dev pendientes** (equipo J).

A9: comprobación → `tests/scrum1938-fotos-del-parte.test.mjs`

Lo que salió mal (A9, contado por mí): el orden fue implementación → test, no rojo primero; los tests se
escribieron con el código ya puesto. El rojo se demostró después, por MUTACIÓN sobre una base verde: el catálogo
`MUTACIONES_QUE_ME_TUMBAN` de ese test (5; abajo, 5/5 mueren), que el meta-guard vuelve a correr. Y el primer
pase de mi instrumento de mutación mintió dos veces —nombres `cae` que no casaban con los tests (salía «VIVE»
con 7 rojos) y una mutación que no compilaba y abortó la pasada— y se corrigió antes de dar nada por bueno.

### Obra

- **Datos** (`prisma/schema.prisma`): `Attachment.texto String?` — solo aditivo, el ALTER ya aplicado en
  producción. `prisma generate` desde el `node_modules` PROPIO del worktree (`npm ci`), guard `✔`.
- **Dominio** (`src/modules/jobs/domain/fotosDelParte.ts`): los topes del albarán (jpeg/png/webp, 5 MB, 10),
  `TEXTO_FOTO_MAX = 500`, los mensajes (los dos 409 firmados + tres literales reutilizados del albarán),
  `textoDeFoto` (vacío = `null`, se recorta, lo que pasa del tope se RECHAZA, no se corta) y
  `agruparFotosPorParte` (un grupo por parte en el orden de los partes; sin grupos vacíos; una foto de un
  parte que no está en la lista no se cuela).
- **Rutas del parte** (`partes.routes.ts`, las tres por `findParte`, SCRUM-992):
  - `POST /admin/partes/:id/fotos` — calco del albarán: 415/413/400 con sus literales, idempotente por bytes
    (`fotoYaSubida`; la repetida da 200 con la primera y NO pisa su texto), tope 10 con 409 `max_fotos`,
    `texto` opcional; candado `puedeEditarContenido` → 409 `parte_locked` con la frase firmada.
  - `GET /admin/partes/:id/fotos` — `{id, url, mime, texto, createdAt}` ascendente; ni bytes ni sha.
  - `PATCH /admin/partes/:id/fotos/:fotoId` — SOLO `texto` (otra clave → 400), solo en borrador (409 con el
    motivo del candado de siempre); la foto tiene que ser de ESE parte (otra → 404).
  - `GET /admin/partes/:id` trae además `fotos` (misma consulta): la ficha del parte sigue pidiendo UNA cosa al
    abrirse (contrato de SCRUM-1697 (b), que su test vigila). Si la lectura falla, `fotos: null` («no pude
    mirar»), nunca `[]`.
- **Histórico** (`jobs.routes.ts`): `GET /admin/jobs/:id/fotos` con el candado de `GET /admin/jobs/:id/gastos`
  (merchant + SUS trabajos por los tres ejes); dos consultas con `merchantId`; `{ grupos }`.
- **Censo de rutas** (`adminRouteDeclarations.ts`): las cuatro en `TECNICO_ALLOWED`, con su motivo (trabajo de
  campo, sin importes, como las fotos del albarán).
- **Pantalla** (`public/dashboard/js/parteFotos.js`, nuevo; en `index.html`, `sw.js` y el banco):
  - Parte: sección «Fotos» entre Materiales y las firmas (`parteDetailView.js`, `renderParte`). Borrador:
    «📷 Hacer foto» (input oculto, `capture=environment`) → `fotoParaGuardar` → POST → repinta la galería con
    `GET /:id/fotos`; miniaturas 72×72 con fecha y casilla «¿Qué se ve? (opcional)» que guarda al salir
    (PATCH; si falla, vuelve a lo guardado y se dice). Firmado: la misma galería en solo lectura (texto o
    «—»); firmado y sin fotos, nada. El rechazo del servidor se pinta con SU frase (`mensajeParaPersona`).
  - Trabajo: sección `data-seccion="fotos"` con su `<h3>Fotos</h3>` justo detrás de «Partes»: el mecanismo de
    SCRUM-1768 la hace pestaña sin tocarlo. Grupo = `numero · fecha` del parte; vacío «Aún no hay fotos.».
  - `styles.css`: bloque «SCRUM-1938» (botón con el relleno neutro de «Ordenar», ≥48 px; casilla 16 px, ≥44 px;
    foco con `--ring`). Ni un `style=` en la pieza nueva (lo vigila su test).

### No tocado (a propósito)

- ⛔ `GET /admin/attachments/:id` sigue filtrando SOLO por merchant (hallazgo heredado del albarán, anotado en
  c.23184): ni se arregla ni se empeora aquí. Las fotos del parte se sirven por esa misma ruta, como las del
  albarán.
- El sellado del parte (`contenidoHash`) NO cubre las fotos: son adjunto, no contenido firmado (como
  `equipmentId`). No es una laguna.
- Fuera de v1 (diseño §5): borrar fotos, fotos tras la firma, fotos en el PDF / vista de oficina, fecha EXIF,
  subida offline encolada, reordenado manual.
- Ni camino de emisión, ni importes, ni plantillas.

### Hueco declarado

- Un fallo de RED al subir (sin respuesta del servidor) no tiene frase firmada: la pantalla no dice nada y la
  foto no aparece. Los rechazos del servidor (409/413/415) sí se dicen con su frase. Si se quiere un aviso
  para la caída de red, es un texto nuevo → firma.
- La pestaña «Fotos» va tras «Partes» y antes de «Albaranes»; el diseño decía «entre Partes y Gastos», pero
  desde SCRUM-917g «Gastos» no es pestaña (vive dentro de «El trabajo»).

### Medido

- **Tests** (`tests/scrum1938-fotos-del-parte.test.mjs`): 13/13 en verde, el de rutas CORRIDO contra Postgres
  desechable propio (cluster en el scratchpad, `127.0.0.1:55938/yaqu_1938_test`, esquema de esta rama por
  `migrate diff --from-empty`), no saltado. Cubre: calco de topes y literales contra el fuente del albarán,
  firmados letra a letra, pantalla (orden de la sección, borrador/firmado/vacío/`null`, subida, 409 y PATCH
  que falla) y rutas (subir, texto, idempotencia, 415, lista sin bytes, PATCH solo texto y de su parte, tope
  10 + repetida con cupo lleno = 200, candado en POST y PATCH, tenencia contra otro merchant y contra el
  parte/trabajo de otro técnico, histórico agrupado y ordenado).
- Base sin mutar 0 fallos; 5/5 mutaciones mueren: tope 12, orden del histórico invertido, sección pintada en
  firmado sin fotos, sección quitada de `renderParte`, candado del POST quitado.

Mutaciones: catálogo → `tests/scrum1938-fotos-del-parte.test.mjs`
- **Tanda completa:** ver tramo «Tanda» abajo.

### Aceptación → dónde se ve

| aceptación (literal del encargo) | dónde se ve |
|---|---|
| Reutilizar ÍNTEGRO el camino de fotos del ALBARÁN con entityType 'parte'; compresión `fotoParaGuardar` | `src/modules/jobs/app/routes/partes.routes.ts` · test «los topes y los formatos del parte son LOS DEL ALBARÁN» y «subir: reduce con `fotoParaGuardar`» |
| Sección «Fotos» en el parte entre Materiales y las firmas (miniatura + fecha + texto) | test «BORRADOR: la sección «Fotos» va entre Materiales y las firmas» · yaqu.app: PENDIENTE de despliegue (no verificado aún en producción) |
| Pestaña «Fotos» en la ficha del trabajo agrupada por parte | test «el TRABAJO: pestaña «Fotos» tras «Partes»» · yaqu.app: PENDIENTE de despliegue |
| Parte firmado = solo lectura con 409 del servidor | test «FIRMADO: misma galería en SOLO LECTURA» y «RUTAS: … candado» |
| Rótulos del §4 firmados, ni una palabra distinta | test «los cuatro rótulos … son los firmados (nº48)» y «los dos 409 son los FIRMADOS» · `docs/microcopy/2026-12-04-SCRUM-1938-fotos-del-parte.md` |
| schema `texto String?` + prisma generate | `prisma/schema.prisma` (Attachment) |
| No tocar el hallazgo de `GET /admin/attachments/:id` | sin diff en `src/modules/quoteRequests/app/routes/attachments.routes.ts` |
| Multi-tenant | test «RUTAS: …» (otro merchant 404 en las cuatro; técnico ajeno 404) |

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

### Tanda — triage de los rojos del CI (relevo S1, 4-dic-2026)

Medido contra el CI del PR #3570 sobre `23c6ff5fe` (run 47325516305, job «build + tests»: 15206 tests, **24 fallos**,
17 saltados). Los tres meta-guard caían en su pasada LIMPIA por esos mismos rojos (no es rojo propio). Ningún rojo
era del entorno: los 24 salen de esta rama. Ningún guard tocado en su criterio (regla 41): se curó el código o se
declaró el dato donde el guard lo pide.

| guard | causa | cura |
|---|---|---|
| 683b (el dictado no escribe) | el guard acota el dictado hasta el final del fichero; el bloque de fotos (con `.update(`) iba detrás | CÓDIGO: el bloque de fotos se mueve DELANTE del dictado (`partes.routes.ts`, sin cambiar una línea) |
| 860 (lectura sin `select`) | `GET /admin/jobs/:id/fotos` leía el trabajo entero | CÓDIGO: `select: { id, operarioId }` |
| 1185 (pieza sin consumir) | la sonda no reconstruía la URL del PATCH (`var base`) | CÓDIGO: la URL entera en la llamada de `parteFotos.js` |
| 666b (clase desnuda) | `.parte-fotos` y `.parte-fotos-fichero` sin regla ni uso | CÓDIGO: fuera del marcado (los ganchos son los `data-*`) |
| 694 / 700 (filtro de comentarios propio) | el test nuevo filtraba con regex | CÓDIGO: `soloCodigo` de `_solo-codigo.mjs` |
| 222 / 461 / 733 (censo SQL) | `docs/sql/deriva-prod.sql` sin `attachments.texto` | regenerado con `generar-sql-deriva.mjs` (579 columnas) |
| 1194d (vocabulario ofrecido) | MIME y `ESTADOS_PARTE` en POST/PATCH de fotos | DECLARADO: 3 pares, mismo motivo que los del albarán y el parte |
| 1325 (expresión sobre texto) | `/^data:[^;]+;base64,/` en `partes.routes.ts` | DECLARADO `maquina` (la misma que el albarán) |
| 411 (export huérfano) | `TEXTO_FOTO_MAX` | DECLARADO `REGLA_COPIADA_AL_FRONT` (copia en `parteFotos.js`) |
| 419 (lo que no corre) | el caso de rutas pide banco desechable | DECLARADO: `scrum1938-fotos-del-parte.test.mjs: 1` |
| 427 (composición del detalle) | sección «Fotos» del trabajo | ENMIENDA ⑧ en `docs/diseno/bloque-g.md` + `ENMIENDAS.fotos` (c.23184; rótulos c.23182 nº48) |
| 1547 / 497 (dato personal) | `attachment.texto`, texto libre nuevo | `SIN_DECIDIR` con su pregunta (decide el fundador), trinquete 98 → 99, como `job.queHayQueHacer` y `attachment.fileName` |
| 525d (ancla) | `AUDITORIA_CAMINO_EMISION.md:40` → `schema.prisma` bajó una línea | cita 2000 → 2001, fechada |
| 992 (población de rutas de partes) | 10 → 13 | DECIDIDO en el guard: las tres son del técnico y pasan por `findParte` |
| 1560 (banco: ruta sin contrato) | `/admin/jobs/:n/fotos` | contrato en `scripts/_datos-del-censo.mjs` (`{ grupos: [] }`) |

Local, sin la tanda entera (máquina corta de memoria): `npm run build` + los 18 ficheros de arriba y todos los
`tests/*parte*.test.mjs` → 70 ficheros, 567 tests, **0 fallos**, 9 saltados (bancos). El veredicto completo es el del CI.

**Segundo CI** (run 47331836146 sobre `ba20be733`): los dos obligatorios en VERDE; el meta-guard parte 2 salió
CIEGO en la mutación «candado del POST quitado», porque su `cae` era el caso de RUTAS y el meta-guard corre sin
banco (sale saltado). Cura en la rama: caso nuevo SIN banco, «el POST de fotos cierra con 409 si el parte ya no es
borrador», que lee el handler con `soloCodigo` y exige candado → 409 firmado → antes del `create`; la mutación
apunta a él. Medido en local: base verde, con la mutación aplicada el caso cae, fuente restaurado sin diff.

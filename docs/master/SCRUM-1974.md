# SCRUM-1974 · Fotos del TRABAJO: añadir y quitar desde la pestaña «Fotos» del trabajo

**Medido contra:** `origin/main` = `79763014a2ada641a28d85b23a4bf0df434e72ed` · 2026-12-08T17:13:06Z (cabecera `Date` de GitHub)

Versión: 1.10 (SCRUM-1973)

**Skill UI:** cargada (yaqu-premium-ui). Sin componentes nuevos: reutiliza el botón «📷 Hacer foto»
(`.parte-fotos-hacer`), «Quitar» (`.parte-foto-quitar`), el aviso (`.parte-fotos-aviso`), la galería y el
visor de SCRUM-1945. Una regla de CSS nueva (`.trabajo-fotos-lista`, margen). Sin `style=` en línea.

## Tramo 1 (S2, 8-dic-2026)

Literal del fundador (8-dic, probando staging): «las fotos no se pueden añadir ni eliminar en el trabajo
completo». La pestaña era un escaparate de las fotos de los partes.

### ① MEDIDO el modelo — sin ALTER

- `Attachment` es polimórfico: `entityType` (texto libre) + `entityId` (Int). Colgar una foto del
  TRABAJO es `entityType: 'job'`, sin tocar `prisma/schema.prisma`.
- Lectores medidos de `attachments` (`git grep entityType`): el servido `GET /admin/attachments/:id`
  filtra solo por `merchantId` (vale para cualquier tipo); el borrado de cuenta (`borradoMerchant.ts`)
  barre la tabla por `merchantId`; los trabajos no tienen DELETE; historial del cliente y exportación
  solo leen `'albaran'` / `'customer'`. Ningún lector se queda con fotos huérfanas.

### Decisión (la del ticket; confirmada por el orquestador, 8-dic)

- La foto va al parte en **BORRADOR más reciente** del trabajo, por la ruta de SCRUM-1938 tal cual
  (`POST /admin/partes/:id/fotos`). Sin ninguno → al **trabajo** (`POST /admin/jobs/:id/fotos`, nueva).
  Lo decide el servidor (`destinoDeLaFoto`, `fotosDelParte.ts`) y lo manda en `GET /admin/jobs/:id/fotos`
  (`destino`). Si no viene `destino`, la pantalla no pinta el botón.
- «Quitar»: parte en borrador → la ruta de SCRUM-1945 (409 si se firmó entretanto; se dice su frase y la
  foto se queda); parte firmado → no se ofrece; foto del trabajo → `DELETE /admin/jobs/:id/fotos/:fotoId`
  (nueva; un trabajo no se firma, se quita con confirmación). El texto de cada foto se sigue editando en
  el parte.

### Obra

- `src/modules/jobs/domain/fotosDelParte.ts`: `FOTOS_MAX_POR_TRABAJO` (20) y su frase,
  `destinoDeLaFoto`, `fotoDelCuerpo` (las reglas del cuerpo del parte: mime, texto, base64, 5 MB, con los
  mismos textos) y `editable` en cada grupo de `agruparFotosPorParte`. La ruta del parte NO se reescribió
  para usar `fotoDelCuerpo` (sus guards de SCRUM-1938 leen su cuerpo tal cual).
- `src/modules/jobs/app/routes/jobs.routes.ts`: `findTrabajo(req)` (merchant + técnico solo SUS trabajos;
  el candado que ya tenía el GET, sacado para que lo compartan las tres rutas), el GET ampliado
  (`delTrabajo`, `destino`, `editable` por grupo), `POST /:id/fotos` (idempotente por bytes, tope 20) y
  `DELETE /:id/fotos/:fotoId` (atado a merchant + `'job'` + ESTE trabajo: una foto de parte da 404).
- `src/core/http/adminRouteDeclarations.ts`: las dos rutas nuevas, del técnico (SUS trabajos).
- `public/dashboard/js/parteFotos.js`: `trabajoPintarFotos` con «Hacer foto», el grupo «Del trabajo» y
  «Quitar» por grupo, cada uno a su ruta y con su pregunta; `pintarFoto` gana `conTexto` (la casilla de
  texto, separada de «Quitar»; el ancla de la mutación de SCRUM-1945 se conserva).
- Textos: 3 nuevos firmados por delegación (SCRUM-1656 c.23245): «Del trabajo», «¿Quitar esta foto del
  trabajo?», «Máximo 20 fotos por trabajo.». Ficha: `docs/microcopy/2026-12-08-SCRUM-1974-fotos-del-trabajo.md`.

### Tests

- `tests/scrum1974-fotos-del-trabajo.test.mjs`: dominio (destino, cuerpo, tope firmado), pantalla (subir
  con borrador → al parte; sin borrador → al trabajo; sin destino no hay botón; quitar en parte borrador /
  firmado / del trabajo; 409 se dice y la foto se queda; visor sobre las del trabajo), fuente (las tres
  rutas por `findTrabajo`, el borrado atado al tipo) y RUTAS contra Postgres desechable (`LIBRO_PG_URL`,
  lo corre el CI).
- Local: 1974 + 1945 + 1938 → 40 tests, 37 pasan, 0 fallan, 3 saltados (los tres de RUTAS, sin
  `LIBRO_PG_URL` en esta máquina).
- Mutaciones: catálogo → tests/scrum1974-fotos-del-trabajo.test.mjs
  (3 declaradas; corridas a mano con la BASE sin mutar en verde: las 3 MUEREN. La primera versión de la
  de pantalla VIVÍA —ataba «Quitar» en un grupo firmado que no pinta el botón, una mutación sin efecto— y
  se cambió por la que pinta «Quitar» en todo grupo.)

A9: sin fallo que generalice — un tropiezo cazado antes del commit: renombré el parámetro de «Quitar» en `pintarFoto` y rompía el ancla de una mutación del catálogo de SCRUM-1945; lo invertí (`editable` sigue mandando sobre «Quitar», `conTexto` es el nuevo) y el ancla quedó intacta. Lo cubre ya el meta-guard del catálogo, que exige que cada ancla exista

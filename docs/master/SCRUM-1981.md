# SCRUM-1981 · Fotos en presupuesto y factura, mientras el documento está en borrador

**Medido contra:** `origin/main` = `8a51d6ef8832396ed0df72c4db55ec901bb2159c` · 2026-12-09T11:17:07Z (cabecera `Date` de GitHub)

Versión: 1.10 (SCRUM-1973)

**Skill UI:** cargada (yaqu-premium-ui). Sin componentes nuevos: la sección es la de la casa
(`.detail-section` + `.detail-section-title`) y dentro van la galería, el visor y «Quitar» de las fotos del
parte (SCRUM-1938/1945; clases `.parte-foto*`, `.parte-fotos-hacer`, `.trabajo-fotos-vacio`). Sin CSS nuevo
ni `style=` en línea.

Plan medido y dictamen del orquestador: SCRUM-1981 c.23305 · SCRUM-1656 c.23304. Tres partes: **(a)
presupuesto**, este tramo; **(b) factura en borrador**, el siguiente, con estas condiciones: fichero de rutas
nuevo, cero ediciones a ficheros del camino de emisión y 409 si está emitida; si hiciera falta tocar el
camino, STOP. **(c) fotos como anexo del PDF**: fuera del alcance, queda como resto para el fundador.

## Tramo 1 · (a) presupuesto (S2, 9-dic-2026)

**Medido antes de tocar:** sin ALTER. `attachments` es polimórfico (`entityType` + `entityId`) y ya lo usan
solicitud, albarán, cliente, parte y job; el presupuesto entra como `'quote'`. Las rutas del presupuesto
(`quotesAdmin.routes.ts`) importan la emisión de facturas (facturar desde presupuesto), así que las de fotos
van en un fichero propio.

- `src/modules/quotes/domain/fotosDelPresupuesto.ts`: tope 10 (el del parte), la frase del tope (c.23308) y
  `presupuestoAdmiteFotos(status)`: congelado SOLO el aceptado. Así lo dice el ticket («las fotos de un
  presupuesto aceptado se quedan congeladas con él»). **MI LECTURA:** rechazado o caducado siguen
  admitiendo fotos.
- `src/modules/quotes/app/routes/fotosDelPresupuesto.routes.ts` (NUEVO): GET/POST/DELETE
  `/admin/quotes/:id/fotos`, calco de las del trabajo (SCRUM-1974): misma puerta que la ficha
  (`puedeVerElPresupuesto`, SCRUM-1403: el técnico, solo los suyos; el ajeno, 404), `fotoDelCuerpo`,
  `fotoYaSubida` y servido por `/admin/attachments/:id`. Atadas a merchant + `'quote'` + ese presupuesto.
  Aceptado: 409 `presupuesto_congelado` sin frase, antes de escribir o borrar.
- `src/app.ts`: el import y `mountAdmin(app, '/admin/quotes', fotosDelPresupuestoRouter)` (red fail-closed de
  SCRUM-55). `src/core/http/adminRouteDeclarations.ts`: las tres, declaradas para el técnico, como sus notas.
- `public/dashboard/js/parteFotos.js`: `documentoPintarFotos(contenedor, { url, rutaQuitar, confirmarQuitar })`,
  la sección «Fotos» de un documento. Mismo visor y misma subida (`fotoParaGuardar`). Si la carga falla no
  pinta nada: el vacío y el fallo no se confunden. `public/dashboard/js/quotesDetailView.js`: el hueco va antes
  de «Notas internas».
- Censos declarados en el mismo PR, como piden: el contrato del banco (`scripts/_datos-del-censo.mjs`), el
  falso positivo del MIME (SCRUM-1194d, como el del trabajo) y el borrado manual (SCRUM-337: no lo dispara ni
  la prueba vencida ni la inactividad).
- Textos: dos nuevos, firmados (SCRUM-1656 c.23308). Ficha en
  `docs/microcopy/2026-12-09-SCRUM-1981-fotos-del-presupuesto.md`. El resto se reutiliza.
- **Lo que NO hace:** las fotos no van al PDF del presupuesto ni a lo que ve el cliente (resto c).
- Test: `tests/scrum1981-fotos-del-presupuesto.test.mjs` (9: dominio desde `dist`, rutas leyendo el fuente,
  pantalla con el banco de vistas). Local: 9/9. Vecinos (113 ficheros que tocan fotos, la ficha del
  presupuesto, las declaraciones de rutas, el censo del banco o el montaje): 968 tests, 959 pasan, 0
  fallan, 9 saltados. `guards:entrada` por código de salida.
- Mutaciones: catálogo → tests/scrum1981-fotos-del-presupuesto.test.mjs
  (3 declaradas; corridas a mano con la BASE sin mutar en verde: las 3 MUEREN. La de dominio, recompilando
  `dist`, porque el test la importa de allí.)
- Lo que NO se ha medido: las rutas contra un Postgres (son gemelas de las del trabajo, que sí lo tienen en
  SCRUM-1974) y un navegador de verdad.

A9: aviso → cicatriz S2 «Muté a mano con `[IO.File]` y ruta RELATIVA: .NET la resuelve contra el directorio del PROCESO, no contra el `Set-Location`, y la restauración dejó un fichero vacío en el checkout compartido» — no se pudo comprobar: es una trampa del shell y no del repo, y ningún guard ve los comandos que ejecuto

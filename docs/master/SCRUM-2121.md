# SCRUM-2121 · Retirar `POST /admin/products/import`, el importador CSV viejo del tarifario (S1, 21-dic-2026)

**Medido contra:** `origin/main` = `dee79d8cf2504b34a5223415d15f765dc7745f45` · 2026-12-21T19:37:24Z

Sale de SCRUM-2050 c.23843, punto 1 (S3): al cerrar la pieza A del importador quedaron tres cosas sin
ticket. Ésta es la de S1; las otras dos son SCRUM-2122 (ver en producción el AuditLog
`importacion_ejecutada`, S0) y SCRUM-2123 (la decisión del PDF, fundador).

No toca dinero, fiscal, WhatsApp, esquema ni datos de clientes.

## Por qué

Desde SCRUM-2050d la pantalla de productos importa por `POST /admin/products/import/analizar` y
`/import/ejecutar` (`public/dashboard/js/importadorCatalogo.js`). La ruta vieja (`csv` como texto) se
quedó sin nadie que la llamara (S2, SCRUM-2050 c.23748), y estaba declarada «PENDIENTE DE RETIRAR» en
`scripts/_sin-consumir-declarados.json`. Una escritura en bloque del tarifario sin pantalla es una
puerta más que nadie mira.

## Qué cambia

| fichero | cambio |
|---|---|
| `src/modules/products/app/routes/products.routes.ts` | fuera `router.post('/import', …)` y el `import` de `importProductsCsv`; el comentario de las rutas nuevas ya no dice que la vieja «sigue» |
| `tests/scrum2121-import-csv-viejo-retirado.test.mjs` | NUEVO. Por la app real (`_banco-camino-real.mjs`), con la sesión del propietario: `POST /admin/products/import` da el 404 de «no montada» (referencia sembrada `/admin/products/no-existe-2121` y control `sin_fichero` de `/import/analizar`). Mismo patrón que SCRUM-1955 (`scrum1905-import-viejo-con-numero`) |
| `scripts/_sin-consumir-declarados.json` | la ruta pasa de `declaradas` a `retiradas` («BORRADA»), y `importProductsCsv` entra en `declaradas`: se queda sin llamador |
| `tests/_huerfanos-declarados.mjs` | `importProductsCsv`, `SUPLANTADO_POR_UNA_COPIA`, como los tres exports de `importarClientes.service.ts` en SCRUM-1955 |
| `tests/scrum365-permisos-tarifario.test.mjs` | **girado, no relajado** (ver abajo) |
| `tests/scrum2057-demo-erp-proximamente.test.mjs` | el ancla de la capacidad `catalogo` pasa de `router.post('/import'` a `router.post('/import/ejecutar'`: la capacidad sigue siendo real, por la ruta nueva |

`importProductsCsv` **se queda** en `products.service.ts`: `scrum339` la sigue probando (recuento
honesto, filas inválidas, ida y vuelta con `exportProductsCsv`). Retirarla es otra tarea, cuando el
motor nuevo cubra esos casos.

## El guard de SCRUM-365, girado y no relajado (regla 41)

`scrum365` exigía que `POST /import` y `POST /load-catalog` existieran y declararan admin. Al quitar la
ruta cae «no existe POST /import en el router». No se ha quitado nada de lo que exige. Se ha cambiado a
qué rutas se lo exige: a las que escriben el tarifario en bloque HOY.

- antes: 2 rutas (`/import`, `/load-catalog`);
- ahora: 3 (`/import/analizar`, `/import/ejecutar`, `/load-catalog`), con los mismos negativos (técnico,
  operario, vacío, `null`, `ADMIN`, `superadmin`) y el mismo positivo (admin pasa);
- el caso «rol desconocido o ausente» miraba solo `/import`; ahora mira CADA ruta en bloque;
- y un assert nuevo: `/import` no puede volver al router.

Los nombres de los casos siguen diciendo «las dos»: son su identidad desde SCRUM-365, y lo dice un
comentario encima. Avisado al orquestador antes de empujar, y su respuesta (21-dic, mensaje a S1): «el
giro del 365 NO es relajación, porque pasa de exigir admin en 2 rutas a exigirlo en 3 y añade un assert
de que /import no vuelve. El ancla del 2057 sigue mirando lo mismo».

## Medido

- **Rojo antes del cambio:** `scrum2121` cae con «POST /admin/products/import contesta 200: la ruta vieja
  sigue montada». La referencia y el control pasan, así que el banco sí distingue «no montada».
- **Verde después:** `scrum2121`, `scrum365`, `scrum2057`, `scrum2050d`, `scrum339`, `scrum1185`, `scrum411`,
  `scrum1480e` y `scrum2050-importar-tarifa`: 92 de 92.
- Lo que cayó al quitar la ruta y cómo se resolvió: `scrum1185` ① y ② (censo de piezas sin consumir) →
  declaraciones de arriba; `scrum411` (huérfanos, 256 contra 257) → declaración de arriba; `scrum365` →
  girado; `scrum2057` → ancla.
- `npm run pre-push` 209/209 · `npm run guards:entrada` 17/17.

Mutaciones: catálogo → `tests/scrum2121-import-csv-viejo-retirado.test.mjs` (1 de 1 cae)

## Errores de la sesión (A9)

- Di por hecho que el ancla de `scrum2057` (`router.post('/import'`) seguiría casando como prefijo de
  `router.post('/import/analizar'`. No casa: la comilla de cierre va justo detrás de `import`. Lo cazó
  la tanda.
- No avisé del contexto a los 115k. Lo medí al acabar la tercera tarea del encargo y ya iba por 326k.
  Es la misma trampa que ya tenía anotada en mi traspaso («medirlo después de cada bloque grande»): no
  es nueva, es que no la apliqué.

A9: sin fallo que generalice — el supuesto equivocado lo desmintió el test en la primera pasada, y lo del contexto ya está escrito como trampa del puesto.

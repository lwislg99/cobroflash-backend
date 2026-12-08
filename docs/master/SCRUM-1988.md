# SCRUM-1988 · La vista previa de consolidar ofrecía el albarán facturado a medias — CONFIRMADO en banco y arreglado
**Medido contra:** `origin/main` = `6504111a2d1460de52d1c6d49e3abf0c1bfd01b5` · 2026-12-08T22:46:59Z (cabecera `Date` del servidor; banco desechable propio, Postgres 16.4, loopback, `yaqu_libro_test`)

Versión: 1.10 (SCRUM-1973)

A9: sin fallo que generalice — el censo de SCRUM-419 pidió declarar el gateado nuevo, que es justo lo que tiene que hacer

Rama `scrum-1988-consolidables-parcial` (S1). El hallazgo venía de SCRUM-1986 (b), declarado SIN medir: «`GET /consolidables` no rellena `facturadoParcial` y `consolidar` sí».

## La medida (las rutas reales, app compilada, banco desechable)

`tests/scrum1988-consolidables-no-ofrece-el-parcial.test.mjs`. El albarán nace por `POST /admin/jobs/:id/albaranes`, en un Trabajo de operaciones sueltas. El fixture solo lo firma, lo valora y enlaza su línea, que en la pantalla hacen el profesional y el cliente.

| fila | camino | resultado medido ANTES del arreglo |
|---|---|---|
| ① | `facturar-parcial` (1 de 2 unidades) → `GET /consolidables` | **200, lo ofrece** en el grupo de diciembre por **91,96 €, el albarán ENTERO**, con `descartados: []` |
| ① | el mismo albarán → `POST /consolidar` | 409 `facturado_parcial` (la protección de la emisión funciona) |
| control | albarán LIMPIO → `GET /consolidables` → `POST /consolidar` | se ofrece y se consolida (verde) |

Se confirma el hallazgo: la pantalla enseñaba una selección que al emitir daba 409. Además, el total de la vista previa contaba otra vez lo ya facturado. No se llegaba a emitir dos veces: `consolidar` ya lo paraba.

## La causa

`GET /admin/albaranes/consolidables` (`src/modules/jobs/app/routes/albaranes.routes.ts`) construía el candidato sin `facturadoParcial`. `POST /consolidar` sí lo rellena desde el libro `albaranLineaFacturada` (SCRUM-171a). La regla, `seleccionarConsolidablesDeCliente`, es la misma para las dos rutas: lo que faltaba era el dato.

## El arreglo

- En `GET /consolidables`, la MISMA consulta que `consolidar` (`albaranLineaFacturada`, por merchant y `distinct` por albarán). El candidato lleva `facturadoParcial`.
- **Cero texto nuevo.** El albarán cae en el motivo `facturado_parcial`, con el mensaje que ya existía en `consolidacionCliente.service.ts` («El parte … ya tiene líneas facturadas: factura lo que queda desde el propio parte.»). El test comprueba que es el mismo mensaje que devuelve `consolidar`.
- **No toca la emisión.** `POST /consolidar` no cambia: la vista previa es de solo lectura y no emite (regla 38).

**Medido en banco después del arreglo:** ① en verde (no se ofrece; se descarta con `facturado_parcial` y el mismo mensaje que `consolidar`). El control sigue verde. Junto a él, en verde: `scrum1986-…` (5 verdes y los 2 saltos de J1 con su motivo), `scrum17-recapitulativa`, `scrum1346-…` y `scrum749-…`. Total: 31 tests, 29 pasan, 2 saltan y 0 fallan.

`tests/scrum419-ci-declara-lo-que-no-corre.test.mjs` declara el fichero nuevo, que son 2 tests gateados por `LIBRO_PG_URL`.

## Límites

- Igual que en `consolidar`, «a medias» es «con alguna línea en el libro». Si un albarán ya tiene todas sus líneas facturadas por la parcial, sigue sin `invoiceId` y cae en `facturado_parcial`, no en `ya_facturado`. Esto no es nuevo y es el mismo criterio en las dos rutas.

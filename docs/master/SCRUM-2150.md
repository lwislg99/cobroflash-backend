# SCRUM-2150 · El Inicio suma lo aceptado y sin facturar: la cifra (S1, 23-dic-2026)

**Medido contra:** `origin/main` = `1679e1d7add815ad196e114f395f147b54bb6505` · 2026-12-23T13:49:41Z
A9: comprobación → `tests/scrum2150-aceptado-sin-facturar.test.mjs`
Mutaciones: catálogo → `tests/scrum2150-aceptado-sin-facturar.test.mjs`

## El defecto

Un presupuesto aceptado y sin factura no estaba en «Tienes en juego»: salía de «esperando el sí» y no entraba en «en facturas por cobrar». Trabajos sí lo cuenta. Decisión del fundador: que el Inicio lo sume (panel, 23-dic, tarjeta `inicio-aceptado-23dic`).

## Qué hay ahora

`GET /admin/metrics/home` manda un campo nuevo, `acceptedUninvoicedAmount`: lo aceptado sin facturar de los trabajos sin cerrar. **La pantalla todavía no lo usa** (es de S2): ninguna cifra que se vea cambia con esto.

- Es la cifra del pie de Trabajos («{x} aceptado sin facturar», SCRUM-2032). Lo aceptado, lo facturado y el importe de referencia salen de las mismas funciones que la fila de la lista. `totalFacturadoDe` se muda de `jobs.routes.ts` a `facturasPorSuDocumento.ts`, sin cambios, para que haya una sola; las dos mutaciones que la rompían (SCRUM-2016b y 2016c) se reanclan al fichero nuevo y siguen cayendo.
- No se calcula llamando al router de Trabajos: SCRUM-982 prohíbe que exporte nada. Lo que se repite es juntar los presupuestos de cada trabajo y la resta. Que no diverjan lo fija la prueba, que pide las dos rutas reales sobre las mismas filas y pasa las de Trabajos por su función de pantalla.
- `null` si hay dos monedas, como en Trabajos: no es un cero.
- No corta en 200 trabajos. Con 200 o más, Trabajos no pinta su cifra y el Inicio sí tendrá la suya.
- El Técnico no lo recibe: usa otra ruta (`/admin/metrics/inicio`), que no se toca.
- Solo lectura: ni emisión, ni cobro, ni esquema, ni texto.

## Dos límites, que son los de Trabajos

- Un aceptado sin trabajo no cuenta: tampoco sale en Trabajos.
- Un cobro que no va contra una factura baja lo que falta del trabajo, pero no la factura pendiente. En ese caso el Inicio puede sumar más que Trabajos. Ya pasaba con el pie de Trabajos.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| aceptado sin factura entra; facturado del todo no se duplica; en parte, el resto; archivado, como Trabajos | `tests/scrum2150-aceptado-sin-facturar.test.mjs` |
| caso de otro negocio | la misma prueba, «el dinero de otro negocio no entra» |
| en +qa cuadra al céntimo con el pie de Trabajos | NO HECHO → tras el despliegue |
| capturas a 390 y 1280 | NO HECHO → S2, con la pantalla |

El archivado **sí cuenta**: archivar quita el presupuesto de su lista, pero el trabajo sigue y el dinero se debe.

## 2150c · La fila de muestra lleva `archivedAt` (S2, 23-dic-2026)

**Medido contra:** `origin/main` = `90400b0568cf3db390039fd3dfb9204860096a3c` · 2026-12-23T16:30:00Z
A9: sin fallo que generalice — dos PR verdes por separado, y lo caza la prueba al juntarse.

Con #3846 y SCRUM-2127 juntos en `main`, `tests/scrum2150-aceptado-sin-facturar.test.mjs` caía 8 de 9: la lista de Trabajos ya filtra por `archivedAt` y la fila de muestra no llevaba la columna, así que la lista salía vacía. En la base la columna está siempre. Se añade `archivedAt: null` a la muestra; ni el producto ni lo que la prueba exige cambian.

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

## 2150b · La pantalla: el Inicio lo suma y lo nombra (S2, 23-dic-2026)

**Medido contra:** `origin/main` = `90400b0568cf3db390039fd3dfb9204860096a3c` · 2026-12-23T16:20:00Z
**Skill UI:** cargada
A9: sin fallo que generalice — cambio de pantalla con su prueba en rojo primero.
Mutaciones: catálogo → `tests/scrum2150b-inicio-pinta-lo-aceptado.test.mjs`

`renderHero` (`public/dashboard/js/homeView.js`) suma `acceptedUninvoicedAmount` en «Tienes en juego» y dice de qué está hecha la cifra: «{x} en facturas por cobrar ({n}) · {y} aceptado sin facturar · {z} esperando el sí (…)». La parte que vale cero no se pinta.

- **`null` no es cero.** Con dos monedas el servidor no manda importe. Si hay otras partes, se pintan ellas y ésta no se nombra. Si no hay nada más, la tarjeta no se pinta: antes habría dicho «Todo cobrado», y eso no se sabe.
- **El botón no cambia:** con facturas pendientes, «Ver facturas»; si no, «Ver presupuestos». No hay texto nuevo para llevar a Trabajos.
- **El Técnico** no ve esta tarjeta ni recibe el dato.
- **Texto:** «aceptado sin facturar» es el literal firmado en SCRUM-2032 c.24058 para Trabajos, y para el Inicio en SCRUM-1656 c.24277 (puntos 1 y 2), por el orquestador con la delegación del fundador. En el mismo comentario se deja el botón como está.

Medido en navegador a 390 y 1280, antes y después, con cuatro casos (como +qa, tres importes de 9.999,99 €, solo aceptado, dos monedas): 0 px de desborde, botón de 44 px, sin errores de consola. Como +qa: de 18,15 € a 1.574,21 €, la cifra del pie de Trabajos.

| aceptación | dónde se ve |
|---|---|
| la cifra dice de qué está hecha | `tests/scrum2150b-inicio-pinta-lo-aceptado.test.mjs` |
| el Técnico no gana ningún importe | `tests/scrum2150-aceptado-sin-facturar.test.mjs`, último caso |
| capturas a 390 y 1280 | las tiene el orquestador, `panel-yaqu/negocio/inicio-aceptado-2150-23dic/` |
| en +qa cuadra al céntimo con el pie de Trabajos | NO HECHO → S3, tras el despliegue |

## 2150d · La prueba del trabajo ARCHIVADO (S1, 23-dic-2026; solo pruebas)

**Medido contra:** `origin/main` = `c0a421a36e374e60ae69dddbab4b995e2693f883` · 2026-12-23T19:21:00Z
A9: sin fallo que generalice — no había defecto: el producto ya lo hacía bien y faltaba la prueba.
Mutaciones: catálogo → `tests/scrum2150-aceptado-sin-facturar.test.mjs`

Había prueba del PRESUPUESTO archivado, no del TRABAJO archivado (SCRUM-2127), que sale de la lista viva y se pide con
`?archivados=1`. La prueba pide ahora las dos mitades, como la pantalla (SCRUM-2127b), y las compara con el Inicio: un
trabajo archivado, aceptado y sin facturar cuenta igual en los dos sitios; cerrado, en ninguno. Si el Inicio dejara
fuera lo archivado, cae (mutación nueva; las 5 del catálogo caen).

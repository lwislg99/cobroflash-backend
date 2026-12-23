# SCRUM-2139 · Un justificante pendiente no es una «factura por cobrar» (S1, 23-dic-2026)

**Medido contra:** `origin/main` = `22b9e8ef873464adca391e7b4e80572ab377f4f0` · 2026-12-23T10:16:01Z
A9: comprobación → `tests/scrum2139-inicio-sin-justificantes.test.mjs`
Mutaciones: catálogo → `tests/scrum2139-inicio-sin-justificantes.test.mjs`

## El defecto

El listado de Facturas quita los justificantes desde SCRUM-442. El Inicio (`getHomeMetrics`) sumaba todo lo pendiente, justificantes incluidos. Un justificante cobrado vuelve a pendiente con «deshacer el pago» (SCRUM-1803b).

El ticket decía que con un justificante pendiente el pie de Trabajos dejaría de cuadrar con el Inicio. Medido, es al revés: el pie de Trabajos («{x} en facturas», SCRUM-2032) **también** lo contaba. Con una factura de 50 € y un justificante de 20 €, las dos pantallas decían 70 €. Quitarlo solo del Inicio las habría descuadrado.

## Qué hay ahora

Un justificante sin cobrar no cuenta «en facturas» en ninguna de las dos (decisión del orquestador con la delegación de SCRUM-1656).

| cifra, con una factura de 50 € y un justificante pendiente de 20 € en un trabajo de 100 € | antes | ahora |
|---|---|---|
| Listado de Facturas, pendientes | 1 | 1 |
| Inicio, «en facturas por cobrar» y globo del administrador | 70 € (2) | 50 € (1) |
| Trabajos, pie de «Por cobrar» | 70 € en facturas · 30 € aceptado sin facturar | 50 € en facturas · 50 € aceptado sin facturar |
| Trabajos, total de «Por cobrar» | 100 € | 100 € |

- El justificante **cobrado** se queda en `totalFacturado`. También está en lo cobrado, y el pie resta uno del otro: sin él, se comería parte de una factura pendiente.
- El importe de referencia y el chip de cobro siguen con todos los documentos. No cambian.
- El criterio es `cuentaEnFacturas`, en `facturasPorSuDocumento.ts`. No está en `jobs.routes.ts` porque ese fichero emite facturas y no puede nombrar el justificante (SCRUM-1260c).
- `type` se añade a tres lecturas de Trabajos. No hay consulta, esquema ni texto nuevos, y no se toca emisión ni cobro.

## Quién lee `totalFacturado` (censo antes de cambiarlo)

| sitio | qué hace |
|---|---|
| `jobs.routes.ts`, fila del trabajo | lo escribe |
| `trabajoParaElRol.ts` | lo vacía para el operario |
| `jobsView.js`, `resumenDeLaLista` | único lector: reparte el pie de «Por cobrar». Solo pinta |
| `scripts/_trabajos-917.mjs` y `scripts/guard-lista-trabajos-917.mjs` | datos de prueba y guard de esa pantalla |

Nadie lo usa para decidir si se puede facturar, ofrecer «+ Nueva factura» o cobrar. `facturableDelTrabajo.ts` lee sus propias facturas.

## Rojo, pruebas y mutaciones

- La prueba compara lista, Inicio y pie pintado sobre las mismas filas, con el código real. Con el de antes caían dos de los tres casos (70 € donde va 50 €). El tercero vigila el justificante cobrado y ya pasaba.
- Las 3 mutaciones declaradas, una a una: cae el caso que nombra cada una. Una de SCRUM-2032 se reancla a la línea nueva y sus 6 siguen cayendo.

## Lo que no está hecho

- No se ha visto en yaqu.app: +qa no tiene ningún justificante pendiente. Lo que sí se puede comprobar allí es que sus cifras no cambian.

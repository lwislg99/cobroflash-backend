# SCRUM-2018 · La segunda barrera contra cobrar un gasto dos veces: el servidor (S1) · rama `scrum-2018-gasto-facturado-servidor`

**Medido contra:** `origin/main` = `5af5137f85cb220b65330c0b32fb915449526466` · 2026-12-15T15:17:48Z (hora de GitHub).

Versión 1.11 (encargo del orquestador, 15-dic, después de SCRUM-2013 y SCRUM-2014f). Toca el camino de emisión con el GO
del fundador limitado a esta barrera (regla 40). Sin esquema (A5).

A9: aviso → cicatriz S1 «Edité `src/` mientras el guion de mutaciones lo mutaba en segundo plano: al restaurar su copia se llevó mi edición.» — no se pudo comprobar: ningún guard ve qué lanzo en segundo plano; se cazó porque la herramienta avisó de que el fichero había cambiado en disco, se esperó a que acabara el guion y se comprobó el fichero contra git antes de volver a tocarlo.

Mutaciones: catálogo → `tests/scrum2018-gasto-facturado-servidor-determinista.test.mjs`

## El encargo, con su localizador

- **SCRUM-2018** (sale de SCRUM-2017): la pantalla ya no ofrece un gasto con `invoiceId`, pero el servidor aceptaba y emitía una línea con el `gastoId` de un gasto ya facturado si llegaba por otro camino (una pestaña vieja, un presupuesto guardado antes, una llamada directa).
- **GO del fundador** para el camino de emisión SOLO en esta barrera: «si-todo», 15-dic 13:22:51Z, tarjeta `go-1-11-cierre` (SCRUM-2018 c.23643).
- **Diseño aprobado** por el orquestador, con dos condiciones (un test de la R1 y otro de la C1): **SCRUM-2018 c.23670**.
- **Texto firmado** por el orquestador por delegación del fundador (registrado en SCRUM-1656; cita en SCRUM-2018 c.23670): «No se puede guardar: este gasto ya está facturado. Quítalo del presupuesto para no cobrarlo dos veces.»
- Sin esquema: 0 líneas en `prisma/schema.prisma`.

## Lo medido antes de diseñar

- **13 bocas de emisión** (`tests/_bocas-de-emision.mjs`, `bocasDeEmision()` sobre el árbol): C1, C2, C3, C4, C5 (R1), C6 y siete C7. Todas crean la factura por `crearFacturaEmitida`, el único `invoice.create` de `src/`.
- **Un solo sitio guarda líneas que manda el cliente**: `POST /quote/create`. Las revisiones copian las de su origen, la cuota de mantenimiento las construye el servidor, y no hay borradores de factura en el servidor.
- **La suelta (C7-suelta) no conserva el `gastoId`**: `facturaSuelta.ts` rehace cada línea con claves cerradas. El reparto en tramos (`stageLines`) sí lo conserva (`{ ...l, price }`).
- **Solo `facturaDelTrabajo.ts` escribe `Expense.invoiceId`**, y DESPUÉS de crear la factura: la barrera no puede tropezar con lo que marca la propia emisión.
- **La R1 copia las líneas de la original** (`invoicesAdmin.routes.ts`, `POST /:id/rectify`), `gastoId` incluido: sin excepción, la barrera rompería las rectificativas.

## Qué cambia

| fichero | cambio |
|---|---|
| `src/modules/expenses/domain/gastosYaFacturados.ts` | nuevo. `exigirGastosSinFacturar(db, merchantId, ...listas)`: lee los `gastoId` con `gastoIdDeLaLinea` (la regla de «valorado en») y, si alguno es de ESTE comercio y tiene `invoiceId`, lanza `GastoYaFacturadoError` con cuáles. Sin `gastoId` en las líneas no consulta nada. El texto firmado, con su marca. |
| `src/modules/invoicing/domain/crearFacturaEmitida.ts` | **camino de emisión.** Antes del INSERT y dentro de la tx: `if (datos.rectifiesId == null) await exigirGastosSinFacturar(tx, datos.merchantId, datos.lines)`. Si lanza, la tx se deshace entera y el número no se consume. |
| `src/modules/expenses/domain/accesoAlGasto.ts` | `gastoIdDeLaLinea` pasa a `export`, sin cambiar su cuerpo. Es el MISMO cambio que trae SCRUM-2014f, byte a byte, para que las dos ramas se fusionen sin conflicto. |
| `quotesAdmin.routes.ts` (C3, C4), `jobs.routes.ts` (C2), `albaranes.routes.ts` (dos C7), `invoicesAdmin.routes.ts` (suelta) | junto a cada `esErrorSinLineas`: `409 { error: 'gasto_ya_facturado', gastoIds }`, sin `message`. La R1 no lo traduce: no puede lanzarlo. |
| `src/modules/quotes/app/routes/quotes.routes.ts` | `POST /quote/create`: exige dentro de su tx y ANTES de pedir número (con `lines` y las de cada opción). Contesta `409 { error, message: <texto firmado>, gastoIds }`. La C1 pública (aceptar) no se traduce. |
| `tests/scrum2018-gasto-facturado-servidor.test.mjs` | banco, 4 casos (C4, C1, R1, guardar). Declarado en `scrum419` (4). |
| `tests/scrum2018-gasto-facturado-servidor-determinista.test.mjs` | sin base, 6 casos y catálogo de 10 mutaciones. |
| `src/modules/invoicing/domain/facturaDelTrabajo.ts` | **camino de emisión.** Su catch de la tx traduce la barrera a `trabajo_algo_ya_facturado` (abajo). |

**Textos nuevos: 1 (firmado). Estados nuevos: 0. Esquema: 0.**

## Rojo primero

`tests/scrum2018-gasto-facturado-servidor.test.mjs` contra el código de `main` (commit del rojo `0dc8e067f`): **3 de 4 caen** por la razón correcta. C4 emite el gasto facturado (201), C1 lo emite al aceptar, y `/quote/create` lo guarda (201). La R1 queda verde a propósito: es la red de lo que NO debe romperse, y su control exige que la R1 lleve de verdad la línea del gasto.

## La C1 pública, medida

Con una sonda de un solo uso (borrada tras medir): al aceptar, la C1 contesta **200 con `facturaPendiente: true`** y el aviso que ya existía («Hemos recibido tu aceptación. Tu factura está en proceso…»). El presupuesto queda `accepted` y no se emite nada. Es el camino que C1 ya tenía para cuando su emisión falla: 0 textos nuevos. El profesional la emite luego por C3 o C4, donde la barrera dice cuál es el gasto. El test ② lo fija.

## Hallazgos de paso (arreglados en el código, no en los guards)

- `scrum411` (exports huérfanos): `gastoIdsDeLasLineas`, `gastosYaFacturados` y `GastoYaFacturadoError` solo los usaba mi test. Se les quita el `export` y el test mide por la superficie pública (`exigirGastosSinFacturar`, `esErrorGastoYaFacturado`), como `scrum441`.
- Una mutación (la traducción de `quotesAdmin`) salió CIEGA porque su ancla aparecía dos veces: se movió a `jobs.routes.ts`, con ancla única, y muere.

## La factura del trabajo y la del parte

- `facturaDelTrabajo.ts` ya rechazaba en frío el gasto facturado (`trabajo_algo_ya_facturado`, por el gasto elegido o por el `gasto_facturado` del presupuesto de SCRUM-2014f). La barrera solo salta ahí si el gasto se factura ENTRE esa comprobación y la tx, es decir, la misma carrera. Su catch la traduce al código de carrera de siempre, que la pantalla ya dice (R21): 0 códigos nuevos y 0 textos. Sin esa línea habría salido un 500.
- `facturaDesdeParte.ts` NO se toca: `lineasDelParteParaFactura` rehace cada línea con claves cerradas (`concept`, `qty`, `price`, `tax`), así que la barrera no puede saltar allí. Traducirla sería código muerto. El caso ⑥ fija esas claves: si un día la línea del parte deja pasar más, el test cae y dice dónde hay que traducir.

## Lo medido al entregar

- Banco: 4/4, 0 saltados (Postgres desechable en loopback, base `_test`).
- Determinista: 6/6.
- Mutaciones: 10/10 mueren, ninguna muda. La de la traducción de admin salió CIEGA la primera vez, porque su ancla aparecía dos veces; se movió a un ancla única y muere.
- Vecinos: los 67 ficheros de `tests/` que nombran la emisión, el gasto en la línea o `/quote/create`, de uno en uno: **574 pasan, 0 fallan, 0 saltados**, tras traer `main` con SCRUM-2014f dentro.
- Guards de microcopy (scrum1157, 1215i, 1502h/y/z): 33/33 con la marca del texto.
- La tanda completa NO se ha corrido aquí: el turno de memoria era de otra sesión (orden del orquestador). Queda para el CI.
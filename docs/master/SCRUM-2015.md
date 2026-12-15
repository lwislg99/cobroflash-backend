# SCRUM-2015 · La factura del trabajo o del parte no salía en la ficha del trabajo (S1) · rama `scrum-2015-factura-en-la-ficha`

**Medido contra:** `origin/main` = `b47621efcb772615fd55ac5e27d91c1cc408e602` · 2026-12-10T20:46:48Z (hora del commit en GitHub).

BUG del PILOTO, prioridad alta. Hallazgo H1 de S4 en la auditoría de SCRUM-2014: con +qa/46, trabajo 77, la factura
F260006 (72,60 €) emitida desde «Factura del trabajo» (SCRUM-1980) no salía en la ficha (`invoices: []`, «Te falta por
cobrar 1,21 €»).

A9: sin fallo que generalice — el primer borrador metía estas facturas también en el eje del chip de cobro; lo cacé leyendo el cobrado (`recalcJobCobradoForJob`) antes de comitear, y la frontera queda escrita en el código y fijada por un test.

## La causa (medida en el banco, no solo leída)

`GET /admin/jobs/:id` y `GET /admin/jobs` juntaban las facturas **solo por los presupuestos** del trabajo
(`Invoice.quoteId`). Dos emisiones nacen sin presupuesto y escriben `quoteId: null`:

| origen | quién emite | qué la ata al trabajo |
|---|---|---|
| `C7-trabajo` (SCRUM-1980) | `facturaDelTrabajo.ts` | `ParteTrabajo.invoiceId` y/o `Expense.invoiceId` |
| `C7-parte` (SCRUM-1780c) | `facturaDesdeParte.ts` | `ParteTrabajo.invoiceId` |

`Invoice` no tiene relación con `Job`, `ParteTrabajo` ni `Expense`: esas marcas son lo único que las une, y nadie las leía.
Test en rojo antes del arreglo: la ficha del trabajo 77 del banco traía `[501]` (solo la del presupuesto).

## El arreglo — solo la ruta de LECTURA

- `src/modules/jobs/domain/facturasPorSuDocumento.ts` (nuevo): lee las marcas de partes y gastos del trabajo y trae esas
  facturas **y sus rectificativas** (`rectifiesId`), todo con el `merchantId` del trabajo, y vuelve a comprobar el merchant
  al repartir. Tres consultas como mucho, para uno o para 200 trabajos (sin N+1, SCRUM-58). El cliente de base entra
  por parámetro.
- `serializeJob` (lista y base de la ficha) junta las de presupuesto con éstas (`juntarFacturas`: una vez cada una, por
  fecha). La ficha (`serializeJobDetail`) **no decide** qué facturas son del trabajo: toma las de `base.invoices` y solo
  trae su fila entera (las de presupuesto, de `detalles`; las demás, por id y merchant). Un criterio, no dos (SCRUM-816).
- Los partes se leen **una vez por petición** (`partesDelTrabajo`, por el objeto `job`): los necesitan el serializador y
  la ficha, y SCRUM-1671 fija una consulta; SCRUM-363 impide que la ficha se los pase al serializador.
- Un trabajo sin presupuesto pero con factura ya no sale por la salida temprana con `invoices: []`.

**No cambia:** cómo se emite (ningún emisor tocado, regla 40), el esquema, ninguna factura (regla 29), ningún texto.

**Fuera de mis ficheros (declarado):**
- `tests/_censo-origen-factura.mjs` (SCRUM-289): clasificadas, leídas a mano, las dos lecturas nuevas —
  `expense.findMany#1` TRATADO (el `quoteId` solo AÑADE gastos históricos) e `invoice.findMany#1` OPACO (ata por
  id/`rectifiesId`, no por origen).
- `tests/scrum1390b-ics-sin-trabajo-ajeno.test.mjs`: su doble de `prisma` imita ahora, VACÍAS, las tres lecturas nuevas
  de `serializeJob` (partes, gastos, facturas). Sin ellas la consulta caía al cliente real y el `.ics` daba 500 por el
  doble; ninguna aserción se toca.
- Primera pasada de vecinos (92 ficheros): 1804, 1808b y 885 cayeron «CIEGO: el detalle no devuelve las facturas»
  porque la ficha tomaba el conjunto solo de `base.invoices` y sus dobles traen las facturas solo en la consulta de
  detalle del presupuesto. Se arregló en el CÓDIGO: la ficha junta las de sus presupuestos (su consulta, como antes)
  con las sueltas que decidió `serializeJob`.

## La frontera: el chip de cobro NO cuenta estas facturas (todavía)

Leído en el código, no intentado: el **cobrado** del trabajo (`recalcJobCobradoForJob`, `job.service.ts`) solo suma
facturas pagadas **con `quoteId`**. Una factura de parte o de trabajo cobrada no sube `totalCobrado`. Si entrase en el
eje del chip (`importeReferencia`/`estadoCobro`), un trabajo sin presupuesto diría «Pendiente» para siempre aunque se
cobrara (lo que SCRUM-363 quitó). Así que entra en `invoices` (fila, **Facturado** y huecos por documento de la ficha,
que miran el estado de cada factura) pero no en el eje.

## Lo que el fundador ve en el trabajo 77 después del arreglo

La F260006 sale en la ficha y en la pestaña «Facturas»; «Facturado» la suma. **«Te falta por cobrar» seguirá diciendo
1,21 €**: la pantalla lo calcula como *aceptado − cobrado* (`jobCobroHuecos.js`, SCRUM-917e), y el aceptado del trabajo
77 es el presupuesto de 1,21 €. Eso no es la agregación de lectura: es una regla de pantalla y del cobrado.

## Resto (A18) — para la tarjeta del fundador, vía orquestador

1. **Cobrado del trabajo ciego a las facturas sin presupuesto** (`recalcJobCobradoForJob` filtra por `quoteId`). Camino
   de cobro → STOP. Cuando se arregle, `totalFacturadoDe` recibe `facturasDelTrabajo` y el caso del trabajo sin
   presupuesto del test se re-especifica (48,40 € y «Pendiente»).
2. **«Te falta por cobrar» contra lo aceptado**: con una factura del trabajo mayor que el presupuesto (77: 72,60 € frente
   a 1,21 €), ¿se mide contra *máx(aceptado, facturado)*? Decisión de producto (pantalla de S2/S4).
3. **Facturas de albarán sin presupuesto** (`C7-parcial`, `C7-recapitulativa`): siguen fuera de la ficha. La
   recapitulativa junta albaranes de varios trabajos; ponerla entera en cada ficha contaría el importe varias veces.
   Decisión de producto. (La de albarán con presupuesto, `C7-albaran`, ya salía: lleva `quoteId`.)

## Evidencias

- `tests/scrum2015-factura-en-la-ficha.test.mjs` — rutas reales (`GET /` y `GET /:id`) con un doble que **evalúa** el
  `where` (merchant, ids, `OR`) y lanza ante lo que no sabe leer. Los tres orígenes, la rectificativa, sin duplicar, la
  regla 2 (factura ajena y parte ajeno), la frontera del eje y la consulta única de partes.

Mutaciones: catálogo → `tests/scrum2015-factura-en-la-ficha.test.mjs`

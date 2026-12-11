# SCRUM-2016 · punto 1 — el cobrado del trabajo no veía las facturas sin presupuesto (S1) · rama `scrum-2016-cobrado-del-trabajo`

**Medido contra:** `origin/main` = `b47621efcb772615fd55ac5e27d91c1cc408e602` · 2026-12-10T20:46:48Z (hora del commit en GitHub).

> Sobre `scrum-2015-factura-en-la-ficha` (e4b1ea49d), que sale de ese mismo main. S1, 10-dic-2026.
> Camino de COBRO: se construye y se prueba en local; el push lleva su propio GO del fundador.
> Los puntos 2 («Te falta por cobrar») y 3 (albarán sin presupuesto) son decisión de producto: no se tocan.

A9: sin fallo que generalice — el primer borrador recalculaba bien el núcleo pero sus dos entradas
(`…ForInvoice`, `…ForCharge`) seguían saliendo sin hacer nada ante una factura con `quoteId` NULL; lo cacé
al leer quién llama al núcleo antes de escribir el test, y el test tiene un caso por entrada.

## Medido (solo lectura)

+qa/46 en yaqu.app, `GET /admin/invoices`, ~22:30Z: 6 facturas, todas `pending`; la única sin presupuesto
es la F260006 (id 225, 72,60 €). **Caso no presente**: no hay factura sin presupuesto COBRADA que medir, y
no se provocó. La causa se lee en el código:

- `recalcJobCobradoForJob` sumaba `invoice.aggregate({ quoteId: { in: quotesDelJob }, status: 'paid' })`:
  la factura del trabajo (1980) y la del parte (1780c) nacen con `quoteId: null` → no entran.
- Las entradas: `recalcJobCobradoForInvoice` (cobro manual, `invoiceAdmin.ts:489`) solo actuaba
  `if (inv?.quoteId)`; `recalcJobCobradoForCharge` (webhooks `psp`/`mp`) buscaba un `quoteId` y, sin él,
  se iba. Cobrar una de ésas no recalculaba nada.
- Y un trabajo sin presupuesto salía antes del cálculo (`if (quoteIds.length === 0) return;`).

## Arreglo (`src/modules/jobs/domain/job.service.ts`)

- **Núcleo:** además del `aggregate` de siempre, suma las facturas `paid` que le llegan al trabajo por la
  marca de sus partes o gastos, con el MISMO criterio que la ficha (`facturasPorSuDocumento`, SCRUM-2015):
  con su rectificativa (la R1 la crea C5 `paid` y en negativo, igual que en el camino del presupuesto) y
  solo del merchant del trabajo. La que además es de un presupuesto del trabajo ya la cuenta el `aggregate`
  y se salta. Sin sueltas cobradas se escribe **exactamente** lo de antes. Un trabajo sin presupuesto ni
  facturas sigue sin tocarse; con facturas sueltas, se escribe.
- **Entradas:** sin `quoteId`, la factura recalcula el trabajo de la marca que la ata (parte → gasto → el
  presupuesto del gasto histórico, `job_id` NULL), todo filtrado por el merchant de la factura; una R1 por
  la marca de la que rectifica. Las dos entradas aceptan el cliente inyectado (parámetro opcional, por
  defecto `prisma`: los llamantes no cambian).
- `facturasPorSuDocumento.ts`: el `select` trae también `quoteId` (para no contar dos veces).

**No cambia:** cómo se emite, el esquema, ninguna factura, ningún texto, ni `jobs.routes.ts`.

**Fuera de mis ficheros (declarado):** los dobles de `scrum37b` y `scrum195` imitan, VACÍAS, las lecturas
nuevas del cobrado (`invoice.findMany`, `parteTrabajo.findMany`, `expense.findMany`); ninguna aserción cambia.

## Resto (A18)

1. **El eje del chip** (`totalFacturadoDe(facturasDePresupuesto)` en `jobs.routes.ts`, frontera fijada por
   SCRUM-2015) NO se abre aquí: `Job.totalCobrado` está materializado, y un trabajo con una factura suelta
   cobrada ANTES de este cambio no se recalcula hasta su próximo cobro. Abrir el eje sin recalcularlos
   antes pintaría «Pendiente» en un trabajo cobrado. Recalcularlos es una escritura en producción → GO.
2. Rectificar (C5) no llama al recálculo: la R1 entra en el cobrado en el siguiente cobro del trabajo. Igual
   que en el camino del presupuesto, antes de este cambio.
3. Una «Factura del trabajo» que no marcó ningún parte ni gasto no tiene marca que la ate al trabajo: ni la
   ficha ni el cobrado la ven.

## Evidencias

- `tests/scrum2016-cobrado-del-trabajo.test.mjs` (funciones reales de `dist/`, cliente inyectado que EVALÚA
  cada `where`). **Rojo en la base** (job.service y facturasPorSuDocumento de la rama 2015): 9 de 14 caen;
  primer fallo `'1.21' !== '31.46'` (la factura del parte no sube el cobrado). Pasan en la base los cinco que
  afirman lo que NO debe sumar (control, R1, pendiente, regla 2, trabajo vacío): en la base no sumaba nada
  suelto. Con el arreglo, 14/14.
- Mutaciones: 10 de 10 mueren, ninguna ciega.
- Vecinos (341 ficheros por nombre: job, trabajo, cobr, parte, invoice, factura, webhook, psp…): 2721 tests,
  0 fallos, 43 saltados (sin base desechable).
- `npm run pre-push`: el primer intento cayó en `scrum267` (este registro no llevaba el ancla
  `**Medido contra:**`); con el ancla, verde (39 ficheros, salida 0, sobre 6a3ea8793).

Mutaciones: catálogo → `tests/scrum2016-cobrado-del-trabajo.test.mjs`

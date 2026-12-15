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

## SCRUM-2016 punto 1 · el guion de UNA SOLA VEZ que recalcula el «Cobrado» en producción (S1) · rama `scrum-2016-recalcular-cobrado`

**Medido contra:** `origin/main` = `5af5137f85cb220b65330c0b32fb915449526466` · 2026-12-15T15:32:45Z (hora de GitHub)

> Lo de arriba arregló el cálculo para lo que se cobre DESDE 83a449201. Lo cobrado ANTES sigue con el número viejo
> hasta que algo vuelva a disparar el recálculo; este guion lo dispara una vez. ESCRITURA EN PRODUCCIÓN.

A9: sin fallo que generalice — el banco cayó una vez porque el texto del error se corta a 200 caracteres y la palabra «read-only» quedaba fuera; se vio leyendo el error, que traía el código de Postgres (25006), y la aserción acepta el código.

Mutaciones: catálogo → `tests/scrum2016-recalcular-cobrado.test.mjs`.

**Localizadores.** SÍ del fundador: «si-todo», 15-dic 13:22:51Z, tarjeta `go-1-11-cierre`, punto 2 (SCRUM-2016
c.23644). Las condiciones son tres: primero la lista en seco sin la 47, después la revisión del orquestador y por
último transacción + AuditLog + medir. El camino (A, dentro de Railway) y la acción de AuditLog, del orquestador por
delegación: **SCRUM-1656 c.23676**. Sus seis condiciones, más abajo, cada una con su medida.

**Por qué dentro de Railway.** No hay otro camino: ningún árbol tiene credencial de producción, y
`scripts/_clave-vs-destino.mjs` (SCRUM-1575b) se niega a conectar con ella («no baja a ninguna máquina», AA1.9). El
precedente es `scripts/aplicar-sql-despliegue.mjs` (SCRUM-2005), que ya decide «dentro de Railway» con las mismas dos
variables.

**Cómo, sin copiar el cálculo.** Se llama a la función REAL, `recalcJobCobradoForJob` de `dist/`. En seco se le da un
cliente que APUNTA su `job.update` en vez de ejecutarlo, dentro de una transacción `READ ONLY`. Al escribir, la misma
función con la `tx` de verdad, y relectura de cada trabajo antes de su fila de AuditLog.

| condición del orquestador | dónde se cumple | medida |
|---|---|---|
| 1 · se niega fuera de Railway, con su test en rojo | `dentroDeRailway` + el CLI, antes de conectar | ① (rojo primero: `9031c18b2`); mutación M1 |
| 2 · en seco por defecto; escribir = flag + número de confirmación | `leerArgumentos`; `escribir` vuelve a calcular DENTRO y exige `a tocar = N` | ② y banco ③; M2 y una mutación a mano del `confirmar` |
| 3 · transacción READ ONLY en seco | `SET TRANSACTION READ ONLY` en `enSeco` | banco ②: Postgres rechaza (25006); mutación a mano |
| 4 · la 47 fuera en el WHERE, y «merchant 47 excluido: N trabajos sin mirar» | `SQL_CANDIDATOS` / `SQL_EXCLUIDOS`, mismo predicado | ③; M3 |
| 5 · solo ids y cifras | `lineaDeFila` y `resumen` por lista blanca | ④; M4 |
| 6 · una sola línea de comando | `railway ssh -- node scripts/recalcular-cobrado-2016.mjs` | (abajo) |

**La acción de AuditLog** `trabajo_cobrado_recalculado` entra en la unión cerrada de `audit.service.ts` con su marca
(SCRUM-1656 c.23676). Hay una fila por trabajo tocado, dentro de la transacción (`recordAuditOrThrow` con la `tx`):
`entityType 'job'`, `meta { antes, despues, motivo: 'SCRUM-2016' }`.

**Efecto colateral, medido en el código y no en datos:** `job.update` mueve `updatedAt`, y la precarga lo usa
(`precarga.service.ts`: «ENSANCHA la población, nunca la estrecha»). Un trabajo tocado puede entrar en la precarga de
ese día. No es dinero y no se evita.

**Lo medido:**
- Sin base: 5/5. Rojo primero: 5/5 en rojo sin el guion.
- Banco: 1/1. Tres trabajos: uno a tocar y dos que no. Cubre seco, READ ONLY, confirmación mala, escritura con su AuditLog y la medida de después.
- Mutaciones: 5/5 del catálogo mueren, y las 2 a mano de la mitad de banco también.
- El CLI entero, en seco, contra el banco con Railway simulado: sale 0 y no escribe.
- Dos rojos de guard, arreglados en el código y no en el guard (regla 41):
  - `scrum237`: «no dice que conecta» no llevaba su control positivo. Ahora el mismo guion, dentro de Railway simulado y contra una base inalcanzable, SÍ lo dice.
  - `scrum1480f`: los dos ficheros nuevos de `scripts/` no tenían fila. Ahora la tienen, de S1, en `dos-equipos.md` §3.3, regenerada con `carriles.mjs`.
- Vecinos: 129 ficheros (auditoría, cobrado y los guards que recorren `scripts/`), de uno en uno: 992 pasan, 0 fallan, 0 saltados. guards:entrada y pre-push en verde.

**El modo de escribir NO se usa hasta que el orquestador revise la lista en seco** (su condición).

### El primer CI del punto 1 (PR #3714), en rojo y arreglado en el código

- **scrum746** (punto de conexión nuevo que puede alcanzar producción sin comprobar el destino): dentro de Railway, el destino correcto ES la base del servicio, así que no se compara con una lista de no-producción. Se carga `_db-guard.mjs`, se exige que `DATABASE_URL` se pueda LEER (si no, sale 2 sin conectar) y se imprime `destino : host/base` sin llave, para que quien revisa la salida vea contra qué se corrió. Caso nuevo en ① y una mutación más en el catálogo.
- **scrum775** (suelo que el censo no sabe leer, `args.ayuda`): `leerArgumentos` devolvía sus errores por un ayudante. Ahora cada `return` es un objeto literal con `ok` y `ayuda`.
- En local, con la norma A6 (SCRUM-2075): 2016 + 746 + 775 + 237, 36/36 · `guards:entrada` 17/17 · los 5 de árbol entero 38/38. La tanda ancha la corre el CI.
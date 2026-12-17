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

## SCRUM-2016b · punto 2 — «lo que falta por cobrar» se mide contra el MAYOR de lo aceptado y lo facturado (S4) · rama `scrum-2016-p2-falta-contra-facturado`

**Medido contra:** `origin/main` = `7cc9fbe026b48c37258ae5ff049938576f1246f6` · 2026-12-17T16:13:35Z (cabecera `Date:` de GitHub).

> S4, 16-dic-2026 (el rojo y el arreglo) y 17-dic-2026 (relevo: merge de main, mutaciones, guards, registro).
> La rama se actualizó con `git merge origin/main` (`499436e49e38b25af468f2948207a1d7fb0cfc29`), sin conflictos:
> main traía SCRUM-2077, que no toca ningún fichero de esta rama.

A9: sin fallo que generalice — el relevo encontró el trabajo sin empujar en un solo árbol (`134726f8202c982851e4d4d6b2be5294ac166c80`, rojo; `8bd117ebb8f29ba3cf6a10279e25eaff2bfff7d2`, WIP) y lo terminó en ese mismo árbol, sin reset ni clean.

**Skill UI:** cargada (`yaqu-premium-ui`, 17-dic-2026, antes de tocar nada más de la rama). Los cambios de `public/` son de CIFRA, no de forma: no hay clase, color, token ni texto nuevo.

**Decisión:** del fundador, opción A (SCRUM-2016 c.23713, sobre la propuesta de S4 en c.23712). Lo que falta por cobrar se mide
contra el MAYOR de lo aceptado y lo facturado. Tres decisiones de detalle, de S4, que el orquestador da por coherentes con A
(encargo del 17-dic):

1. **Cuentan todas las facturas del trabajo**, vengan de su presupuesto, de su parte o de su gasto (`facturasDelTrabajo`).
   SCRUM-2015 dejó fuera las de parte y trabajo porque el cobrado no las veía, y dejó escrito que entrarían cuando las viera.
   SCRUM-2016 p.1 (`recalcJobCobradoForJob`, #3627) ya las suma.
2. **Las anuladas no cuentan.** Una anulada sumada subiría «lo que falta» con un dinero que nadie debe. Es lo mismo que suma
   la pantalla (`facturasVigentes`, SCRUM-1272): la R1 netea su original sola y la anulada se salta.
3. **El aviso de cobro de más conserva su cifra contra lo aceptado y solo cambia cuándo salta.** El literal firmado dice
   «más de lo aceptado» (SCRUM-887 c.15697). Salta solo si lo cobrado tampoco cabe en lo facturado, y entonces su importe
   sigue siendo lo cobrado menos lo aceptado. No hay texto nuevo.

**El caso (medido en yaqu.app el 16-dic-2026, +qa/46, trabajo 77, solo GET):** aceptado 1,21 €, facturado y cobrado 72,60 €
(la F260006, «Factura del trabajo» sin presupuesto). La ficha decía «Cobrado del todo 1,21 €» y avisaba de un cobro de
71,39 € más de lo aceptado.

**Arreglo, en los tres sitios, con la misma regla:**
- `public/dashboard/js/jobCobroHuecos.js`: `importesDeCobro` devuelve `referencia = max(aceptado, facturado vigente)`,
  `faltaPorCobrar` se mide contra ella y `cobradoDeMas(aceptado, cobrado, referencia)` usa la referencia como tope.
- `public/dashboard/js/jobDetailView.js`: la franja del dinero lee `importesDeCobro` (pendiente, porcentaje, la cifra de
  «Cobrado del todo» y el `aria-label` de la barra). La decisión no vive en la vista (SCRUM-831).
- `src/modules/jobs/domain/job.service.ts`: `importeDeReferencia` devuelve el mayor, no el primero.
- `src/modules/jobs/app/routes/jobs.routes.ts`: el eje del chip y de `importeReferencia` usa `facturasDelTrabajo`, y
  `totalFacturadoDe` se salta las anuladas.
- Re-especificados: `tests/scrum2015-factura-en-la-ficha.test.mjs` ④ (48,40 € y «Pendiente», como ese test dejó escrito
  para cuando el cobrado viera las facturas sueltas) y `tests/scrum907-cobrado-de-mas.test.mjs` (factura = lo aceptado).

No toca `recalcJobCobradoForJob`, el camino de cobro, la emisión, el esquema ni ningún texto.

**Lo medido:**
- `tests/scrum2016b-falta-contra-lo-facturado.test.mjs`: **rojo en la base** (`134726f82…` sobre a37d1acc2): 8 de 10 caen,
  y la ficha montada del 77 dice «Cobrado del todo 1,21 €». Con el arreglo, 10/10.
- Mutaciones: 6 de 6 mueren, ninguna ciega (base 10/10 antes; final 10/10 restaurado y recompilado). Incluye la del filtro
  de anuladas del servidor y la del tope del aviso.
- Vecinos (137 ficheros que nombran `jobCobroHuecos`, `importeDeReferencia`, `estadoCobro`, `jobDetailView`, `facturasDelTrabajo`,
  SCRUM-1272 y el recálculo, sobre el árbol fusionado): 1151 tests, 1144 pasan, 0 fallan, 7 saltados (todos piden
  `QA_DB_TEST` o `LIBRO_PG_URL`).
- La suite entera no se corre en local (SCRUM-2075): la corre el CI.
- `guards:entrada` 17/17 (187 tests). Los 5 de árbol entero + `scrum921c` + `scrum811c`: 81/81. `guards:visuales`: 43 de 43
  verdes, 0 ciegos. `npm run pre-push`: el primer intento salió CIEGO (2) porque `guards:entrada` pasó su plazo de 90 s con la
  máquina cargada (antes había tardado 49 s). El segundo, verde: 39 ficheros, 71,3 s, salida 0.
- Sonda de verificación en yaqu.app: `docs/master/evidencias/SCRUM-2016/verificar-ficha-77.mjs`. Hace solo GET (aborta
  cualquier otra petición) y comprueba el eje del servidor y la franja de la ficha. **Control positivo, 17-dic-2026, contra
  producción SIN el arreglo** (`/version` = 7cc9fbe02…): sale 1 con `importeReferencia 1.21`, «Cobrado del todo» «1,21 €»,
  la barra «Cobrado 72,60 € de 1,21 €» y el aviso «más de lo aceptado» presente. O sea, la sonda ve el defecto. Captura
  `D:/MILLONARIO/cobroFlash/qa-capturas/s4/scrum2016b-ficha-trabajo-77-390-ANTES.png` (fuera del repo).

Mutaciones: catálogo → `tests/scrum2016b-falta-contra-lo-facturado.test.mjs`

**Resto (A18):**
1. **Abrir el eje del chip depende del recálculo de p.1.** S1 dejó escrito arriba (Resto 1 del punto 1) que un trabajo con una
   factura suelta cobrada ANTES de 83a449201 tiene `Job.totalCobrado` viejo hasta su próximo cobro. Con este cambio, ese
   trabajo pasa de no tener chip a «Pendiente» o «Parcial». Lo cierra el guion `recalcular-cobrado-2016.mjs` (escritura en
   producción, con su GO). Si ya se ha corrido, no queda nada. Si no, se corre antes de que este PR llegue a producción.
2. El punto 3 (facturas de albarán sin presupuesto) sigue fuera.

**En el mismo commit, de SCRUM-2040:**
- La sonda con la que se verificó la tira en yaqu.app: `docs/master/evidencias/SCRUM-2040/verificar-tira-solo-gasto.mjs`.
- La entrada en `docs/BUGS.md` del hallazgo de la barra fija a 390 px, que el orquestador pidió dentro de este PR.

## SCRUM-2016c · punto 3, la parte de COBRO — las facturas de albarán sin presupuesto suben el cobrado, y una recapitulativa reparte solo su parte (S1) · rama `scrum-2016-p3-cobrado-de-albaran`

**Medido contra:** `origin/main` = `642198d55a8acd7795c90a2d966cff8755f6b622` · 2026-12-17T18:43:52Z (cabecera `Date:` de GitHub).

A9: sin fallo que generalice — la primera cifra que escribí a mano para el banco (374,05 €) era la suma de los redondeos y la emisión da 374,06 €; lo cazó el propio banco, y es justo el céntimo que el reparto tiene que colocar.

**Decisión:** del fundador, opción A (SCRUM-2016 c.23713): las facturas de albarán sin presupuesto cuentan como las demás, y «una
recapitulativa cuenta en cada trabajo solo su parte». 🔴 Es camino de COBRO: se enseña al fundador antes de empujar, y se empuja
solo con su sí en la ventana. Sale en un único PR con la mitad de S4 (la lista y el eje de la ficha): con una sola mitad, «falta
por cobrar» sale mal.

**Qué cambia:**
- `src/modules/jobs/domain/facturasDeAlbaran.ts` (nuevo, solo lectura): dado un trabajo, sus facturas de albarán sin presupuesto,
  con `total` (la factura entera) y `parteDelTrabajo` (lo que cuenta en él). Sigue las dos marcas que ya escriben los emisores:
  `Albaran.invoiceId` (recapitulativa) y el libro `AlbaranLineaFacturada` (parcial).
- `recalcJobCobradoForJob` suma también esas, por su parte. Las dos entradas del cobro (a mano y por webhook) llegan a TODOS los
  trabajos de la factura, no a uno.
- No cambia nada de cómo se emite, ni el esquema, ni textos.

**Cómo se reparte:** en proporción a las líneas de los albaranes de cada trabajo, con su IVA, y al céntimo: la suma de las partes es
siempre el total de la factura. El céntimo que sobra va a quien más fracción perdió. La rectificativa se reparte con los mismos pesos,
en negativo. Una factura anulada no cuenta: al anular, la ruta suelta las marcas. La de convertir-en-factura lleva presupuesto y ya
entraba por él: aquí se deja fuera para no contarla dos veces.

**Las cifras** (`docs/master/evidencias/SCRUM-2016/medir-recapitulativa-tres-trabajos.mjs`, banco desechable; emite y cobra por las
rutas y lee `GET /admin/jobs/:id`). Una recapitulativa de 374,06 € de tres trabajos; el B tiene además un presupuesto aceptado de 200 €:

| Cobrada la factura | Cobrado, antes | Cobrado, después | Falta por cobrar, antes | Falta por cobrar, después |
|---|---|---|---|---|
| Trabajo A | 0,00 | 120,99 | no salía | 0,00 |
| Trabajo B | 0,00 | 148,50 | 200,00 | 51,50 |
| Trabajo C | 0,00 | 104,57 | no salía | 0,00 |
| Suma | 0,00 | 374,06 | | |

«Antes» = `642198d55`. «Después» = esta rama (`5456ef658`) con la de S4 (`5db45eaf2`) fusionada. Redondeando cada trabajo por su lado la
suma daría 374,05: un céntimo menos que la factura.

**Lo medido:**
- `tests/scrum2016c-cobrado-de-albaran.test.mjs`: **rojo en la base**, 10 de 15 caen. Con el arreglo, 15/15. Incluye 2.000 repartos al
  azar, positivos y negativos: todos suman el total.
- `tests/scrum2016c-cobrado-de-albaran-banco.test.mjs` (`LIBRO_PG_URL`): emite, cobra y rectifica por las rutas. Pasa, y con él los
  bancos vecinos 2016 p.1, 171a, 170 y 13 (10/10).
- Mutaciones: 9 de 9 mueren en el catálogo nuevo y 10 de 10 en el del punto 1, ninguna ciega.
- Vecinos (`tests:que-cubren`, 483 ficheros): 4386 tests. Salieron 8 en rojo, los 8 de esta rama y arreglados: dos dobles sin las tablas
  nuevas (SCRUM-195), el censo de origen (SCRUM-289), el inventario de gateados (SCRUM-419, dos), la mudez (SCRUM-1395b, re-medida con
  `npm run censo:mudez -- --escribir`), un ancla de mutación (SCRUM-836) y este registro (SCRUM-854).
- Con la mitad de S4 fusionada: 132 tests de 2015, 2016, 411, 363, 1272 y 289, 0 fallos, 2 saltados (piden banco).

Mutaciones: catálogo → `tests/scrum2016c-cobrado-de-albaran.test.mjs`

**Resto (A18):**
1. **Lo ya cobrado no se recalcula solo.** Una factura de albarán cobrada ANTES de este cambio deja el «Cobrado» viejo hasta el
   siguiente cobro de ese trabajo, y con el eje de S4 saldría como «falta por cobrar». El guion `recalcular-cobrado-2016.mjs` busca
   trabajos por partes y gastos, no por albaranes: habría que ampliar su consulta. Solo se propone; escribir en producción lleva su GO.
2. Rectificar sigue sin llamar al recálculo (Resto 2 del punto 1): la R1 entra en el cobrado en el siguiente cobro del trabajo.
3. El «Cobrado» también lo suman los informes por operario, el equipo y la exportación: suben con él.
4. `yaFacturadoDelTrabajo` suma la recapitulativa entera en cada trabajo: es SCRUM-2086, aparte.

## SCRUM-2016c · punto 3, la parte de LISTAR y las dos mitades JUNTAS (S4) · rama `scrum-2016-p3-facturas-de-albaran`

**Medido contra:** `origin/main` = `198af42dc36be951019b7b546541d5dc3ebb681a` · 2026-12-17T19:09:16Z (cabecera `Date:` de GitHub).

A9: sin fallo que generalice — al juntar las dos mitades, el test nuevo con banco no estaba en el inventario de gateados, y lo cazó
el guard que ya existe para eso (SCRUM-419, dos rojos). Declarado: 8/8.

**Decisión:** la misma que la parte de cobro, opción A del fundador (SCRUM-2016 c.23713). 🔴 Es camino de COBRO: se empuja solo con su
sí en la ventana.

**Qué cambia:**
- `src/modules/jobs/app/routes/jobs.routes.ts`: la lista y la ficha del trabajo traen también sus facturas de albarán sin presupuesto,
  cada una con `parteDelTrabajo`. El reparto es el de `facturasDeAlbaran.ts`, no otro. En la lista van en lote, no una consulta por
  trabajo. La que además llega por su presupuesto sale una vez y cuenta entera.
- `public/dashboard/js/jobCobroHuecos.js`: lo facturado y «sin cobrar» suman la parte del trabajo. No se reparte nada en la pantalla.
- `public/dashboard/js/jobDetailView.js`: la fila de una factura que junta varios trabajos lo dice. El importe de la fila sigue siendo el
  del documento, porque «Marcar pagada» cobra la factura entera.
- `scripts/_recalcular-cobrado.mjs`: el guion mira también los trabajos con un albarán facturado, en recapitulativa o en parcial. Cierra
  el Resto 1 de la parte de cobro. La 47 sigue fuera en el WHERE.
- No cambia cómo se emite, ni el esquema, ni las dependencias.

**Microcopy:** una, «Junta varios trabajos: {parteDelTrabajo} son de este.», aprobada por el orquestador por delegación del fundador
(SCRUM-1656 c.23750). **Skill UI:** cargada (`yaqu-premium-ui`, 17-dic). Ningún token nuevo.

**Las cifras, con las dos mitades y `main` juntos** (el mismo banco de la parte de cobro): 120,99 (A) + 148,50 (B) + 104,57 (C) =
374,06 €, el total de la factura. Al B le faltan 51,50. Son las mismas que midió S1.

**Lo medido:**
- Vecinos (469 ficheros, con banco): 4189 tests, 3 rojos, 2 saltados. Dos eran los de SCRUM-419, arreglados. El tercero,
  `scrum2050d`, es de `main` y va en SCRUM-2087: aquí no se toca.
- Guion ampliado: rojo primero (2 de 9 caen sin el cambio) y 10/10 con él, banco incluido.
- Mutaciones, sobre `9012113d5`: 41 de 41 tumban, ninguna ciega (7 de la ficha, 9 del cobro, 9 del guion, 10 del punto 1, 6 del punto 2).
- La nota a 390 px, con clic real en «Facturas»: visible, 310×19 px, sin cortar y sin desplazamiento lateral. Captura:
  `docs/master/evidencias/SCRUM-2016/fila-recapitulativa-390.png`. También mirada a 1280 px.
- `npm run guards:visuales`, con las dos mitades y `main` juntos: 43 de 43 en verde, 0 ciegos, 0 rojos.

**Recuento en PRODUCCIÓN** (`docs/master/evidencias/SCRUM-2016/contar-cobradas-de-albaran.mjs`, solo lectura; lo lanzó el orquestador
el 17-dic dentro de Railway, con `198af42dc` desplegado):

| | Sin la 47 | La 47 |
|---|---|---|
| Trabajos (control) | 73 | — |
| Albaranes (control) | 14 | — |
| Trabajos con factura de albarán sin presupuesto | 0 | — |
| Facturas de ésas / cobradas | 0 / 0 | — |
| Trabajos con una de ésas ya cobrada | 0 | 0 |

⇒ **Al desplegar NO hay que recalcular nada.** El guion ampliado queda por si hiciera falta más adelante; escribir con él sigue pidiendo
el GO del fundador.

Mutaciones: catálogo → `tests/scrum2016c-facturas-de-albaran-en-la-ficha.test.mjs`

**Resto (A18):** siguen vivos el 2, el 3 y el 4 de la parte de cobro. El 1, cerrado aquí.

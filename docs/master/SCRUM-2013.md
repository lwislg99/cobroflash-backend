# SCRUM-2013 · La carrera borrar-contra-crear: el cerrojo del trabajo en sus creadores (S1) · rama `scrum-2013-borrar-contra-crear`

**Medido contra:** `origin/main` = `ae214b02697cd1f6bd7391e2db38491f6489cdc1` · 2026-12-15T13:22:55Z (hora de GitHub).

Versión 1.11 (encargo del orquestador, 15-dic). Es la opción (b) que SCRUM-2007 dejó escrita: su `DELETE /admin/jobs/:id`
toma `FOR UPDATE` sobre la fila del trabajo y cuenta los hijos, pero los hijos no tienen FK hacia `jobs` y sus creadores
no tocaban esa fila. Sin esquema (A5): ni FK ni columna nueva.

A9: sin fallo que generalice — el primer censo de emisión, por expresión regular sobre el texto del manejador, marcó como emisor el número de albarán por un COMENTARIO que nombra `allocateInvoiceNumber`; se vio al leer la coincidencia y la clasificación final es por la función que llama, como `tests/_bocas-de-emision.mjs` («contar texto no es contar cosas», A3).

Mutaciones: catálogo → `tests/scrum2013-borrar-contra-crear-determinista.test.mjs`

## Qué creadores hay y cuál está en el camino de emisión (medido)

Censo por AST sobre `src/` (417 ficheros): **14** sitios crean una fila de `parte_trabajo`, `albaranes`, `expenses`,
`attachments` o `quotes`. «Camino de emisión» = el criterio de la casa (`tests/_bocas-de-emision.mjs`): la función que
pide número de factura (`allocateInvoiceNumber`) o llama a `emitInvoice`. Solo uno lo es.

| sitio (manejador) | hijo | clase | qué se hace |
|---|---|---|---|
| `partes.routes.ts` `POST /` | parte | cerrojo | `FOR KEY SHARE` en su transacción, antes de empezar el trabajo y del INSERT |
| `jobs.routes.ts` `POST /:id/albaranes` | albarán | cerrojo | tras el cerrojo de serie, antes de la clave de idempotencia y del número |
| `jobs.routes.ts` `POST /:id/fotos` | foto | cerrojo | alta y `url` pasan a UNA transacción, con el cerrojo delante |
| `quotes.routes.ts` `POST /create` (con `job_id`) | presupuesto adicional | cerrojo | antes de pedir número de presupuesto |
| `expenses.service.ts` `createExpense` (con `jobId`) | gasto | cerrojo | el alta pasa a transacción solo para eso |
| `albaranes.routes.ts` `POST /:id/convertir-en-factura` (`:1781` en `ae214b026`) | presupuesto adicional | **emisión — NO se toca (regla 40)** | ver abajo |
| `albaranes.routes.ts` `POST /:id/duplicar` | albarán | hereda | su origen ya es hijo del mismo trabajo |
| `quoteAdmin.ts` `crearRevisionDeQuote` | presupuesto | hereda | ídem (la revisión hereda `jobId` de su base) |
| 6 más (fotos de albarán, parte y presupuesto, foto de solicitud, documento de cliente, propuesta de mantenimiento) | — | no-trabajo | no cuelgan de un trabajo |

**El de emisión, con su línea:** `src/modules/jobs/app/routes/albaranes.routes.ts:1781` (`tx.quote.create` dentro de
`POST /:id/convertir-en-factura`, que llama a `emitInvoice` y `sellarTrasEmision`). No se ha modificado. Y, medido en el
mismo manejador (`:1584-1585`, `:1788`): el adicional cuelga de `albaran.jobId`, o sea de un trabajo que YA tiene ese
albarán; el borrado lo cuenta y contesta 409. Esta excepción no deja abierta la carrera.

**De paso** (mismo defecto, otra puerta, mismo fichero): ENLAZAR un gasto existente a un trabajo (`PUT /admin/expenses/:id`
con `jobId`, `updateExpense`) es para el borrado lo mismo que crearlo ahí. Lleva el mismo cerrojo y su caso.

Linkers medidos y descartados: `job.service.ts:146` y `:235` ponen `quote.jobId` al presupuesto ORIGINAL de un trabajo
que ya tiene `Job.quoteId` (el borrado lo cuenta); `facturaDelTrabajo.ts:285` es emisión y no enlaza al trabajo.

## El cerrojo

`src/modules/jobs/domain/cerrojoDelTrabajo.ts` · `bloquearTrabajoParaHijo(tx, jobId, merchantId)`:
`SELECT "id" FROM "jobs" WHERE "id" = … AND "merchant_id" = … FOR KEY SHARE`, y si no hay fila lanza
`TrabajoDesaparecidoError`. `FOR KEY SHARE` choca con el `FOR UPDATE` del borrado y con nada más que toque la clave:
dos creadores no se esperan, y un PATCH del trabajo tampoco los frena.

- Creador primero → el borrado espera, cuenta después y ve el hijo → **409**.
- Borrado primero → el creador espera, la fila ya no está → **su 404 de siempre** (`job_not_found` en parte y adicional,
  `not_found` en albarán y foto; en el gasto, su 400 `job_not_found` de `ExpenseRefError`). **Ningún texto nuevo.**

## Comprobación

- `tests/scrum2013-borrar-contra-crear.test.mjs` (`LIBRO_PG_URL`, 7 casos; declarado en `scrum419`). La ventana se abre
  en el borrado REAL (`eliminarTrabajoVacio` de `dist/`), doblando solo su `attachment.deleteMany` —su primer paso tras
  los recuentos— para lanzar el creador por HTTP dentro y esperar a que conteste o a 1,5 s. Exige: el borrado acaba,
  cero hijos huérfanos, el creador **esperó** (no contestó en la ventana) y luego dice «no existe». Más el caso al revés
  (cerrojo del creador primero → `DELETE` 409 con el gasto).
- `tests/scrum2013-borrar-contra-crear-determinista.test.mjs` (corre siempre, 5 casos): censo CERRADO de los 14 sitios
  (uno nuevo sin clasificar es rojo), cerrojo dentro de la `$transaction` y antes del create en los 5 (+ el PUT), la
  sentencia exacta con una `tx` doblada, y el 404 de cada ruta.

## Hallazgo (regla 37/41): guard textual atado a `prisma.`

`tests/scrum1974-fotos-del-trabajo.test.mjs` («el POST y el DELETE del trabajo pasan por `findTrabajo`…») localizaba la
escritura del `POST /admin/jobs/:id/fotos` por el TEXTO `prisma.attachment.create(`. Con el alta dentro de
`prisma.$transaction(async (tx) => …)` cayó con «el POST escribe antes del candado» aunque `findTrabajo` seguía delante:
el guard no encontraba la escritura y medía `-1`.

**Decisión del orquestador** (mensaje a S1 del 15-dic-2026, «ORQUESTADOR → S1 · SCRUM-2013, foto: va CON cerrojo. Te
apruebo cambiar el localizador del guard scrum1974 con estas condiciones…»): la foto va con cerrojo y se cambia SOLO el
localizador, con cuatro condiciones, cumplidas así:

1. Las tres exigencias, IGUAL: `findTrabajo` antes de escribir, y `merchantId: req.merchantId`, `entityType: 'job'` y
   `entityId: job.id` en el create.
2. `dondeSeCreaLaFotoDelTrabajo`: acepta `prisma.attachment.create(` como antes o, si no está, `<tx>.attachment.create(`
   SOLO cuando `<tx>` es el parámetro de un `prisma.$transaction(async (<tx>) => …)` del mismo manejador y el create está
   DENTRO de ese callback, por AST. Si no lo encuentra, cae con su propio mensaje.
3. Rojo probado dos veces, y las dos van al catálogo del propio guard (repetibles por el meta-guard):
   (a) un `prisma.attachment.create(` delante de `findTrabajo` → cae · (b) el mismo `tx.attachment.create(` en una
   función que NO es `prisma.$transaction` → cae. Base 21/21; las dos mueren (y la mutación antigua del DELETE también).
4. **Por qué no es relajarlo:** amplía DÓNDE mira (un sitio más, y solo uno con forma de transacción comprobada), no lo
   que EXIGE; y añade una comprobación que antes no había (que ese `tx` sea de verdad la transacción del manejador).

## Lo que tocó a los vecinos (mío, arreglado en el momento)

- `scrum1898` (5 casos) y `scrum2046` (1): sus dobles de la base fallan a propósito ante un `$queryRaw` que no conocen
  (`_envio-doblado.mjs`, «el doble no sabe imitar»). Aprenden el cerrojo: devuelven la fila del trabajo si es de ESE
  comercio, y cualquier otra consulta cruda sigue cayendo.
- `scrum275` (trinquete de respuestas públicas sin `message`, tope 18): mi 404 del catch de `/quote/create` era la MISMA
  respuesta `job_not_found` que ya contesta la comprobación previa (su texto sigue pendiente del fundador, como dice ese
  guard). Las dos salidas usan ahora un solo sitio, `trabajoDelAdicionalNoExiste`: vuelve a 18 sin tocar el guard ni
  inventar texto.

### Medido (15-dic-2026, banco desechable local: Postgres propio, `initdb` y puerto propios, base `*_test`)

- **Rojo primero** (`cd6e46e68`, solo el test): 7/7 en rojo. Parte, albarán, gasto, gasto enlazado y adicional:
  **201/200 y el hijo queda apuntando al trabajo borrado**. Foto: contesta **201** dentro de la ventana por una foto que el
  borrado se lleva. Al revés: no existe el cerrojo.
- **Verde** (`117442f5b`): los 7 + los 13 de SCRUM-2007 (banco y determinista) → **20/20, 0 saltados**.
- **Mutaciones** (las 10 del catálogo; base 12/12 y 0 saltados; cada una aplicada con 1 ocurrencia, compilada, corridas
  las dos mitades y restaurada con SHA-256 idéntico; build final exit 0): **10/10 mueren**. Las 6 de «quitar el cerrojo
  de un creador» tumban su caso del censo Y su carrera con banco; «no mirar la fila» tumba el cerrojo y las 6 carreras;
  «sin `FOR KEY SHARE`» tumba además el caso al revés; «sin comercio» solo la mitad determinista (en el banco el trabajo
  ajeno no existe con ese id); «sin traducir el error» tumba su 404 y la carrera del parte.

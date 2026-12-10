# SCRUM-2007 · Eliminar un trabajo VACÍO — 1.ª mitad, sin esquema (S1) · rama `scrum-2007-borrar-vacios`

**Medido contra:** `origin/main` = `f4c3a8c07ea57385fc6abfe77007644e6d6cfe16` · 2026-12-10T19:48:18Z (hora de GitHub).

Versión: 1.11 (pedidos del PILOTO-1). Decisión: **D3-A** del fundador (SCRUM-2006 c.23354): se borra de verdad solo un
trabajo vacío; uno con documentos se archiva (2.ª mitad, con el ALTER `jobs.archived_at`, A5). Textos firmados tal cual
(D6): aquí solo se usa **T5**. Diseño de S4: SCRUM-2007 c.23350.

A9: aviso → cicatriz S1 «Calcar el cerrojo `FOR UPDATE` de un borrado cuyo hijo tiene FK a uno cuyos hijos no la tienen no da la misma garantía: solo frena a quien escribe la FILA del padre.» — no se pudo comprobar: ningún guard sabe qué hijos tiene una tabla sin FK ni si sus creadores la bloquean.

## Qué es «vacío» — lista CERRADA, medida en `prisma/schema.prisma`

Relaciones de `Job` encontradas (todas, por `jobId`/`quoteId`/`entityType`): `Job.quoteId`, `Quote.jobId`,
`ParteTrabajo.jobId`, `Albaran.jobId`, `Expense.jobId`, `JobAssignee.jobId` (única con FK, `onDelete: Cascade`),
`Attachment {entityType:'job'}` y `AuditLog {entityType:'job'}`. `Invoice` y `Charge` **no tienen columna** hacia el trabajo.

Un trabajo **NO está vacío** si tiene cualquiera de estas:

| # | Documento | Cómo se mide | Por qué cuenta |
|---|---|---|---|
| ① | presupuesto | `Job.quoteId != null` o `Quote.jobId = id` (adicionales, SCRUM-195) | lleva la firma del cliente; sin FK, borrar dejaría el presupuesto apuntando al vacío |
| ② | parte | `ParteTrabajo.jobId = id` | documento firmable; los fichajes (`ParteTramo`) cuelgan de él |
| ③ | albarán | `Albaran.jobId = id` | documento entregado/firmado (regla 24: no fiscal, pero no se pierde) |
| ④ | gasto ligado | `Expense.jobId = id` | apunte del profesional que puede estar valorado en una factura (`valoradoEn`). **No se desvincula** (el diseño de S4 proponía desvincularlo; el encargo lo pone en la lista y es lo prudente: tocar un gasto para poder borrar es editar contabilidad por la puerta de atrás) |
| ⑤ | cobro | `Job.totalCobrado > 0` | todo cobro llega por un presupuesto (①): es el cinturón, en la fila que está bajo cerrojo |
| ⑥ | factura | — | `Invoice` llega SOLO por ① (`Invoice.quoteId`), ② (`ParteTrabajo.invoiceId`), ③ (`Albaran.invoiceId`) o ④ (el gasto facturado). Las cuatro bloquean: **una factura no entra nunca por esta puerta** (regla 29) |

Se van con el trabajo: sus **fotos** (`Attachment` `entityType:'job'`, `merchantId` y `entityId`; T4 «con sus fotos») y sus
**asignados** (cascada de la FK). Se quedan: las filas de **auditoría** del trabajo, más la nueva `trabajo_eliminado`.

## El contrato (para la pantalla, S2/S4: botón T3, confirmación T4)

`DELETE /admin/jobs/:id` — `requireRole('admin')`. Router propio, `src/modules/jobs/app/routes/borrarTrabajo.routes.ts`
(`jobs.routes.ts` también emite facturas; esta ruta no va al lado del camino de emisión).

| Respuesta | Cuándo |
|---|---|
| `204` sin cuerpo | eliminado, con sus fotos. Sin deshacer |
| `409 {error:'trabajo_con_documentos', message:<T5>, documentos:[…]}` | tiene documentos; `documentos` ⊆ `presupuesto · parte · albaran · gasto · cobro`, en ese orden. La salida es archivar (2.ª mitad) |
| `404 {error:'not_found'}` | no existe o es de otro comercio (no se dice cuál) |
| `403 {error:'forbidden', required_role:'admin'}` | no es el jefe (el técnico, aunque el trabajo sea suyo) |
| `400 {error:'invalid_id'}` | id que no cabe en la columna |

T5 literal: «Este trabajo ya tiene documentos y no se puede eliminar. Puedes archivarlo.»

## El cerrojo, y lo que NO cubre (medido)

Una transacción: `SELECT … FROM "jobs" WHERE id AND merchant_id FOR UPDATE` → recuentos DESPUÉS del cerrojo → fotos →
trabajo → `recordAuditOrThrow('trabajo_eliminado')` con la misma `tx` (o constan los dos, o ninguno).

- **Gana el 409** lo que confirmó antes de que tomáramos el cerrojo, y lo que escribe la FILA del trabajo en la misma
  transacción que su documento: lo hace abrir el primer parte (`empezarTrabajoAlAbrirParte` pasa el trabajo a «en curso»
  junto al parte). Lo prueba la carrera del test con banco.
- **NO lo gana** un hijo cuyo creador no toca la fila del trabajo: medido, ningún creador de parte/albarán/gasto/presupuesto
  adicional/foto toma cerrojo sobre `jobs` (`grep FOR UPDATE|FOR SHARE` en `src/`: solo `borradoPresupuesto.ts`), y ninguno
  tiene FK. Si su INSERT confirma en los milisegundos entre nuestros recuentos y nuestro COMMIT, queda una fila apuntando a
  un trabajo borrado. A diferencia de SCRUM-1897 —donde `invoices.quoteId` SÍ tiene FK y el INSERT espera—, aquí el
  cerrojo solo no basta.
- **Decisión (orquestador, 10-dic): (a), se acepta** — una ventana de milisegundos, un jefe pulsando «Eliminar» sobre un
  trabajo vacío mientras otro le crea un documento. La (b) —que cada creador tome `FOR KEY SHARE` sobre el trabajo en su
  transacción; toca cinco rutas de otros documentos— va en **SCRUM-2013** (registrado en SCRUM-1656 c.23365).

## Guards que pide

- **SCRUM-337 capa ②** (`BORRADOS_DECLARADOS`): dos sitios nuevos, `borradoTrabajo.ts::attachment.deleteMany#1` y
  `::job.deleteMany#1`. Declarados con la respuesta a su pregunta: NO se disparan al vencer la prueba ni por inactividad;
  es la acción manual de un admin. La capa ① (forma de purga) salió verde sin tocar nada. No se ha aflojado nada.
- **SCRUM-419** (`GATEADOS_DECLARADOS`): el fichero con banco, 5 tests, con el motivo del salto en línea.
- `AuditAction` gana `trabajo_eliminado` (código, no esquema; el rastro del diseño de S4).

## Comprobación

- `tests/scrum2007-eliminar-trabajo-vacio-determinista.test.mjs` (corre siempre; doble de `tx` que revienta si se pide
  `tx.invoice`; la puerta del rol sobre el router compilado). Lleva el catálogo `MUTACIONES_QUE_ME_TUMBAN`.
- `tests/scrum2007-eliminar-trabajo-vacio.test.mjs` (`LIBRO_PG_URL`): vacío con fotos y asignado → 204, fotos vecinas y
  de parte intactas, rastro con `{fotos:2}`; facturado → 409 con T5 y la factura byte a byte igual; parte y gasto → 409;
  la carrera; otro comercio 404, técnico asignado 403, `1.5` 400.

Mutaciones: catálogo → `tests/scrum2007-eliminar-trabajo-vacio-determinista.test.mjs`

### Medido (10-dic; mutaciones y suite por un subagente sonnet, salidas fuera del árbol)

⚠️ Confesado: el código se escribió ANTES que los tests (el encargo pedía rojo primero). El rojo de «antes» se midió
después y por mutación: **M6** (la ruta sin montar, que es lo que hay en `main`) tumba los **5** casos con banco.

| Mutación (base: D 8/8 ✔, B 5/5 ✔) | D determinista | B con banco |
|---|---|---|
| M1 cerrojo sin `merchant_id` | cae «el cerrojo…» | sobrevive (la fila ajena no existe en otro comercio con ese id) |
| M2 `job.deleteMany` sin `merchantId` | cae «un trabajo vacío…» | sobrevive (mismo motivo) |
| M3 sin la comprobación de vacío | caen «cada documento…» y «regla 29…» | caen facturado, parte/gasto y la carrera |
| M4 sin `requireRole('admin')` | cae «un técnico recibe 403…» (re-medido tras pasar el arnés a `reqDeSesion`) | cae «otro comercio 404; técnico 403…» |
| M5 sin borrar las fotos | cae «un trabajo vacío…» | cae «un trabajo VACÍO se elimina…» |
| M6 la ruta sin montar (rojo de antes) | sobrevive (no usa `app.ts`) | caen los 5 |

Las seis restauradas (`git status -- src` vacío tras cada una). M1 y M2 solo las ve la mitad determinista: es la que
lleva el catálogo, y la que corre el meta-guard.

**Suite por tramos** (sin `LIBRO_PG_URL`; 1939 ficheros, 25 tramos): 15 616 tests · 15 361 ✔ · 4 ✖ · 251 saltados.
- `scrum1344` ⑦ — MÍO: el arnés del rol armaba el `req` a mano. Arreglado en el test (ahora `reqDeSesion`), no en el guard. ✔
- `scrum854` — MÍO: este registro aún no estaba en la rama. ✔ con él.
- `scrum351` «CONTROL NEGATIVO… sin coste» — cae igual en el árbol de 2003b, que no toca nada de esto: de la máquina.
- `scrum754b` (`fs.watch` mudo) — no repite al re-correrlo solo: el intermitente conocido.

### Tramo 2 — fusión con main antes de empujar (10-dic, ~20:40Z)

**Medido contra:** `origin/main` = `0451d96b56eaac23ef8468354091366b0daccf12` · 2026-12-10T20:21:29Z (hora de GitHub;
incluye #3620, #3621, #3622 y #3623). GO del fundador para empujar: panel `go-push-2007` «go», 2026-12-10T20:20:39.926Z.

A9: sin fallo que generalice — tramo de fusión: un conflicto aditivo en una lista declarada, resuelto conservando las dos entradas.

- Conflicto en `tests/scrum337-aviso-atado-al-bloqueo.test.mjs` (`BORRADOS_DECLARADOS`): 2007 y 2003b (#3623) añadían
  cada uno sus sitios en el mismo punto. Resuelto conservando LOS DOS, sin tocar el guard. `scrum419` fusionó solo.
- Re-medido tras la fusión (salidas fuera del árbol): determinista 8/8 · con banco (`LIBRO_PG_URL`, Postgres desechable
  local) 5/5 · `scrum337` 18/18 (capas ① y ②) · `scrum419` 8/8 · `scrum2003b` 3 ✔ + 1 saltado (su caso con banco, declarado).
- Mutaciones del catálogo (subagente sonnet, sobre la primera fusión): base 8/8; las 5 aplicadas con 1 ocurrencia, cada
  una tumba su `cae` (la de «sin comprobación de vacío» tumba además «regla 29…», como en el tramo 1); restauradas con
  SHA-256 idéntico, `git status -- src tests` vacío y `build` exit 0.

# SCRUM-1915 · Botón de emergencia de envíos por merchant + silenciar a UN cliente

## SCRUM-1915 · S1 · tramo servidor del carril S (① kill-switch + ② silencio)

**Medido contra:** `origin/main` = `1cf04b3b9d3b44800a2e50b3374a79f93c96e71f` · 2026-12-03T15:27:59Z (hora de GitHub)

**Versión:** Hotfix del piloto (SCRUM-1893). Puesto: S1. Rama `scrum-1915-boton-de-emergencia`.

A9: sin fallo que generalice — la primera tanda completa salió CIEGA (una orden con ~900 rutas que Windows no lanzó; es el caso que ya describe A3) y lo vi antes de leerla como resultado; la relancé con el glob. Y una ficha de `docs/microcopy/` que abrí para unos literales que aún no pinta nadie la tumbó `scrum514`, que es justo lo que vigila: la retiré (los literales quedan aquí).

**Las firmas** (delegación general del fundador, SCRUM-1656 c.21978; GO del fundador del 2-dic, literal
«2 vale venga o quizas silenciar a un cliente en concreto tambien», registrado en la descripción de 1915):
- ① fila P: **SCRUM-1656 c.23102, uso nº26**. Copiada letra a letra en la Parte P del máster.
- ② diseño (sin ALTER, opción 1 de S1) y los 3 literales de la ficha: **SCRUM-1656 c.23150, uso nº38**.
  Los literales, letra intacta (aún NO los pinta nadie; su ficha de `docs/microcopy/` la abre quien los
  aplique, como hizo S2 en 1907b): insignia «Silenciado: no se le envía nada» · botón «Silenciar envíos» ·
  botón «Quitar silencio».

### Lo construido

- **El flag** `OUTBOUND_TO_CUSTOMERS_ENABLED` en `src/core/flags.ts` (default ON) y su fila en la Parte P.
  `tests/flags.test.mjs` pasa de 13 a 14 flags: ése es el mecanismo de la lista cerrada funcionando.
- **La puerta única** `src/core/envios/puertaDeEnvio.ts`: `corteDeEnvioACliente({merchantId, customerId,
  merchant?})` → `null` o el motivo (`envios_apagados` · `cliente_silenciado` · `puerta_no_comprobable`).
  UNA lectura de `merchants.flags` da las dos puertas. **Falla cerrada:** base que no contesta, merchant
  que no aparece o lista de silenciados ilegible → `puerta_no_comprobable`, y no sale. Con el merchant ya
  leído no toca la base; su tipo exige `flags`, así que un llamador que lo leyó sin `flags` no compila.
  Precedencia merchant > env (con `isFlagEnabled`): el env en OFF apaga a todos y el override del
  merchant manda sobre el env. **Encender el apagón global es STOP del fundador:** aquí solo queda el
  mecanismo listo.
- **Los cortes, en las seis salidas del carril S** (el censo de S5, SCRUM-1907, tabla A/B):

  | salida | humano / auto | dónde corta | qué ve quien envía |
  |---|---|---|---|
  | presupuesto por WhatsApp (+ «Aprobar y enviar» de mantenimiento) | humano | `sendQuote.service.ts`, antes del token | `whatsapp_send_failed` (su texto de siempre) |
  | recordatorio de presupuestos | cron | `reminder.service.ts`, tras el candado | el aviso de «no entregado» de siempre; el candado SE QUEDA: lo cortado no se reenvía al volver a ON |
  | albarán para firmar | humano | `albaranWhatsApp.service.ts`, ANTES de marcar `enviadoParaFirmaAt` | `whatsapp_send_failed` |
  | albarán firmado | humano y auto-envío tras la firma remota | `albaranWhatsApp.service.ts`, antes del PDF | `whatsapp_send_failed` (la firma no falla, SCRUM-49) |
  | factura / justificante por correo | humano y webhooks | `email.service.ts` (`sendInvoiceEmail`) | la excepción de siempre (el llamador da su error) |
  | presupuesto por correo | humano | `email.service.ts` (`sendQuoteEmail`) | ídem |

  Cada corte deja **fila failed con el motivo**: en `whatsapp_messages` (`status=failed`, `error=<motivo>`,
  coste 0; el patrón de la baja de `whatsapp.ts`) o en `email_messages` (constancia de fallo con el
  motivo). **Sin texto nuevo de error:** los motivos están fuera de `SEND_FAILURE_MESSAGES`, como
  `baja_no_comprobable`.
- **② Silenciar**, `src/core/envios/silencio.ts`: `CLIENTES_SILENCIADOS: [{id, desde}]` dentro de
  `merchants.flags`, escrita SOLO esa clave con `jsonb_set` en UNA sentencia (nunca leer-modificar-escribir
  en Node: pisaría un flag cambiado entre medias). Idempotente (re-silenciar conserva el `desde`); `flags`
  NULL cuenta como `{}`. Tenencia: un cliente de otro merchant es `not_found` y no escribe nada.
- **La ruta**, `src/modules/messaging/app/routes/silencio.routes.ts`, montada en `/admin/customers`:
  `POST` y `DELETE /:id/silencio` **solo el jefe** (`requireRole('admin')`), y `GET /:id/silencio` →
  `{silenciado, desde}` para cualquiera del equipo. **El GET no estaba en lo firmado** («S1 entrega SOLO
  la ruta POST/DELETE»): lo añado porque sin él la ficha no puede saber qué insignia pintar, y es solo
  lectura. Si no se quiere, se quita sin tocar nada más. Lista ilegible → 503, nunca «no silenciado».

### Tests

- **Nuevo** `tests/scrum1915-boton-de-emergencia.test.mjs` (26 casos). Servicios REALES de `dist/` con la
  base doblada, Meta en dry-run (se cuenta lo que entraría en el buzón, DESPUÉS de todos los guards) y el
  SMTP doblado (se cuentan los `sendMail`). Por cada una de las seis salidas: **control positivo** (botón
  en ON → la sonda VE salir el envío), botón OFF → 0 envíos + fila con `envios_apagados`, cliente
  silenciado → 0 + fila con `cliente_silenciado`. Más: precisión (silenciar a OTRO no corta a éste),
  fail-closed (base que no contesta; lista ilegible), precedencia merchant > env, rollback del cron, y la
  ruta (técnico 403 sin escribir, jefe sí, cliente ajeno 404, lista ilegible 503).
  **Rojo primero**, sobre `main` (`1cf04b3b9`) con el test ya escrito: **8 verdes / 15 rojos de 23**. Los 8
  verdes eran los 6 controles positivos (la sonda caza un envío real en cada vía) y 2 casos que en `main`
  pasan por vacuidad (precisión y rollback: sin puerta no hay nada que cortar). Tras la obra: 26/26.
- **Nuevo, gateado** `tests/scrum1915b-silencio-en-postgres.test.mjs` (`LIBRO_PG_URL` o `QA_DB_TEST=1`):
  el SQL del silencio contra Postgres de verdad. Corrido en un cluster desechable propio (Postgres 16,
  loopback, puerto 55915, base `yaqu_1915_test`, esquema aplicado desde `prisma migrate diff
  --from-empty`, sin `db push`): **verde**. Mide SQL válido, que no pisa flags existentes, idempotencia,
  tenencia, dos silencios a la vez que no se pierden, que la puerta lee lo escrito, quitar solo a uno, y
  el botón mandando sobre el silencio. ⚠️ MI LECTURA: el caso concurrente lanza los dos a la vez pero no
  FUERZA el solape; su verde no es una prueba de atomicidad bajo carga (la da `jsonb_set` en una sola
  sentencia con el bloqueo de fila de Postgres, no el test).
- **Re-especificado** `tests/flags.test.mjs`: la lista cerrada crece a 14 con la firma nº26 (no es un guard
  relajado: es el cambio de máster que ese test exige que sea explícito).
- **Bancos que ganan el merchant** (`'merchant.findUnique'`): `tests/scrum1235-el-correo-que-no-salio`,
  `scrum1252g-titular-del-correo-de-factura` y `scrum1299-respaldo-smtp-deja-fila`. Su doble no tenía
  merchant y la puerta, que falla cerrada, cortaba el correo (`puerta_no_comprobable`). La base real
  siempre lo tiene (FK); lo que miden esos tests no cambia.
- **Declarado, no relajado:** el gateado nuevo en el inventario de `tests/scrum419-ci-declara-lo-que-no-corre`
  (con su motivo), el `GET` del silencio en `TECNICO_ALLOWED` (`src/core/http/adminRouteDeclarations.ts`,
  SCRUM-55: toda ruta /admin declara rol) y las tres rutas sin consumidor (SCRUM-1185).
- **Suite completa** (`node --test "tests/*.test.mjs"`, 15.075 tests): tras los arreglos, los rojos que
  quedan son de ENTORNO y están igual en `main`: corridos los 13 ficheros sospechosos sobre un worktree de
  `1cf04b3b9` sin esta rama, dan los mismos 21 rojos (este árbol no tiene `node_modules` propio: sin
  `express`, sin `tsc` local, CLI y cliente de Prisma del compartido, que va por detrás con `Expense.jobId`).
  Dos más, sólo en este árbol: `scrum854` (pide el registro COMMITEADO; verde tras el commit) y
  `scrum1633` caso «muestra de todo el repo por la CLI», que sale con `stdout` indefinido (su CLI no
  arranca). MI LECTURA, no medida: la línea de órdenes de ~200 rutas absolutas con un nombre de worktree
  más largo que el de la base; en la base pasa.

### DECLARADO — lo que NO es de este carril (fila de dos-equipos, como dice la descripción de 1915)

La fila P dice «en los DOS sumideros». **El de correo queda cubierto** por el carril S (todo correo al
cliente final sale por `email.service.ts`, S1). **El de WhatsApp, NO:** `src/integrations/whatsapp.ts` es
de **J2** y no lo he tocado. Hasta que J lo cablee, el botón y el silencio cortan solo las salidas S. Lo
que falta, con su dueño (el censo de SCRUM-1907 da sitio y línea):

| vía que sigue SIN corte | fichero | dueño |
|---|---|---|
| el sumidero entero (cubriría todo lo de abajo de una vez) | `src/integrations/whatsapp.ts` | J2 |
| factura / petición de cobro por WhatsApp (incluye «Cobrar el resto», el incidente del 2-dic, y la petición de cobro al aceptar) | `billing/domain/invoiceWhatsApp.service.ts` | J1 |
| reenviar factura y recordatorio de factura desde el panel | `system/app/routes/invoicesAdmin.routes.ts` | J1 |
| recordatorio de cobro (cron) | `billing/domain/invoiceReminder.service.ts` | J2 |
| confirmación de pago + factura, petición de reseña | `integrations/whatsappNotifications.ts`, `billing/app/routes/psp.routes.ts`, `mpWebhook.routes.ts` | J2 |
| respuestas del bot a quien escribe | `src/modules/whatsappBot/**` | J2 (decidir si un cliente silenciado que escribe recibe respuesta: la baja las exime) |

Cómo: `corteDeEnvioACliente({ merchantId, customerId })` antes de enviar y, si corta,
`registrarCorteDeWhatsApp(...)`. En `whatsapp.ts` iría junto a `corteDeLaBaja`, en las ocho vías, con
una exención para los avisos AL MERCHANT (la fila P no los corta) — eso solo lo puede decidir J2.

- **La pantalla** (ficha del cliente: insignia y los dos botones) es carril **J2/S2**: los literales ya
  están firmados (c.23150, arriba); la ruta da lo que la ficha necesita (`GET` para la insignia,
  `POST`/`DELETE` para los botones). Las tres rutas quedan declaradas como «construidas y sin consumir»
  en `scripts/_sin-consumir-declarados.json` (carril J2, SCRUM-1915) hasta que la ficha las use.
- **Coste aceptado en la firma, para la fila de fusión de J2:** la fusión de clientes
  (`system/domain/fusionClientes.ts`) **no arrastra el silencio** del cliente absorbido al que queda. Si
  se fusiona un cliente silenciado con otro, el resultado NO está silenciado.
- **Ajustes del merchant** (el interruptor ① en pantalla): no hay pantalla ni ruta para que el merchant lo
  ponga en OFF. Hoy se pone a mano en `merchants.flags` (como el resto de flags por merchant,
  «escritura SOLO manual/fundador»). La descripción de 1915 lo deja en area-s2 con microcopy por firmar.

### Lo que no he podido hacer

- **Cotejo en yaqu.app (r42):** pendiente tras el merge. No se pulsa nada contra un cliente real: con la
  cuenta +qa, poner su propio `OUTBOUND_TO_CUSTOMERS_ENABLED` en OFF exige escribir `merchants.flags` a
  mano en producción, y eso no lo hago sin el GO de un jefe.
- **El cliente de Prisma compartido va por detrás del esquema** (`Expense.jobId`, de SCRUM-1898): `tsc` da
  4 errores en `expenses/` que no son de esta rama. `dist/` se emite igual. No lo he regenerado (cuelga
  del compartido); avisado al orquestador.

### Aceptación → dónde se ve

| aceptación (literal) | dónde se ve |
|---|---|
| ① «con el interruptor en OFF, NADA sale hacia clientes y cada camino cae en su error claro existente» (carril S) | `tests/scrum1915-boton-de-emergencia.test.mjs` (casos ① por vía, con control positivo) |
| ① ídem en las vías J y en el sumidero `whatsapp.ts` | NO HECHO → J2/J1, tabla de arriba (fila de dos-equipos) |
| ① «fail-closed» | ídem, casos «fail-closed» |
| ① «flag por-merchant vía merchants.flags (merchant > país > env)»; global = STOP, mecanismo listo | ídem, caso de precedencia; `docs/YAQU_MASTER.md` Parte P |
| ② «ningún envío automático ni manual del carril S sale hacia un cliente silenciado» | `tests/scrum1915-boton-de-emergencia.test.mjs` (casos ②) · `tests/scrum1915b-silencio-en-postgres.test.mjs` |
| ② «el jefe lo ve claramente en la ficha del cliente» | NO HECHO → pantalla J2/S2, con literales firmados y `GET /admin/customers/:id/silencio` listo |
| Rojo primero, sonda con control positivo | este registro, «Tests» |

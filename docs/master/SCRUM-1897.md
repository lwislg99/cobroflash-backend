# SCRUM-1897 · Poder eliminar un presupuesto

## SCRUM-1897b · S2 · la pantalla de eliminar presupuesto

**Medido contra:** `origin/main` = `c2097bc69a81e87b626e887aae0224e5ad8c90b1` · 2026-12-03T07:30:27Z

**Versión:** Hotfix del piloto (SCRUM-1893). Puesto: S2 (front), relevo del 3-dic (el antecesor dejó el
plan y murió por límite de uso sin código). La rama `scrum-1897b-pantalla-eliminar` sale de `4a1f5f89f`
y se puso al día con `origin/main` antes de empezar.

A9: comprobación → `tests/scrum1897b-pantalla-eliminar-presupuesto.test.mjs`

Mutaciones: catálogo → `tests/scrum1897b-pantalla-eliminar-presupuesto.test.mjs`

> ⚠️ **Este fichero lo crea también S1** (servidor, rama `scrum-1897-eliminar-presupuesto`, PR #3544, sin
> mergear al escribir esto). No copio su tramo. Quien entre SEGUNDO en `main` resuelve el add/add
> CONCATENANDO: el tramo de S1 delante y este apéndice detrás, sin tocar una línea del otro. Y este PR
> NO PUEDE entrar antes que #3544: lo impide el guard ⓪ de su test (ver abajo).

**Skill UI:** cargada la norma (yaqu-premium-ui: una pantalla, patrón existente, sin tokens nuevos).
**Microcopy:** FIRMADO por el orquestador con la delegación del fundador (SCRUM-1656 c.23106, uso nº28),
sin cambiar letra; registrado en `docs/microcopy/2026-12-03-SCRUM-1897-eliminar-presupuesto.md`.

### La pieza

- `quoteActionsRegistry.js`: fila `btnEliminar` — `overflow` en draft, pending_approval, sent, rejected
  y expired; `oculta` en accepted. Rótulo T1 con su firma en su línea.
- `quotesDetailView.js`: botón «Eliminar presupuesto» en la cabecera, junto a «Archivar» y antes de
  «← Volver». Se ofrece SOLO si: admin (la ruta es `requireRole('admin')`), la tabla lo deja en ese
  estado, `invoices` es una lista vacía, `charge === null` y la decisión no trae `acceptedAt`.
  FAIL-CLOSED: un servidor que no mande `invoices` o `charge` no ve el botón.
- Confirmación EN LA PÁGINA con el patrón de SCRUM-993 (`.alert.info` + `.alb-confirmar-fila`):
  T2, confirmar en `btn-danger` (T3), «Cancelar». Bandera de vuelo contra el doble toque (un `click()`
  atraviesa `disabled`, medido en SCRUM-1780).
- 204 → toast T4 y a la lista. 409 por código → T5/T6/T7; 404 → T9; los cuatro quitan el botón (ya no
  es borrable). Otro fallo → T8 y se puede reintentar. DELETE vencido (`incierto`) → la ficha se vuelve
  a leer. Tras un 409 NO se ofrece archivar (eso es SCRUM-1917, de S1; no se toca aquí).

### Las pruebas

`tests/scrum1897b-pantalla-eliminar-presupuesto.test.mjs`, 11 casos sobre el banco de vistas:

- ⓪ **Guard de dependencia** (forma firmada en c.23106): exige `router.delete('/:id', requireRole('admin')`
  en `quotesAdmin.routes.ts` y los tres códigos en `borradoPresupuesto.ts`. Hoy cae en `main`; pasa
  contra la rama de S1 (medido: la ruta de `origin/scrum-1897-eliminar-presupuesto` casa con la regex).
- ① la tabla; ② la matriz de cuándo se ofrece (5 estados borrables → 1 botón; aceptado, con factura,
  con cobro, técnico, aceptación en la decisión, servidor viejo sin `charge`/`invoices` → 0), con
  control de que la ficha montó entera; ③ el viaje (sin confirmar 0 DELETE, «Cancelar» 0 DELETE,
  confirmar con doble toque → EXACTAMENTE un DELETE, T4, a la lista); ④ las seis respuestas de fallo.
- **Rojo-primero**, en un árbol desechable fijado a `origin/main` con el test copiado: 11/11 caen por
  su motivo (sin ruta, sin fila, «0 botón(es), se esperaba 1», «no hay botón»). ⚠️ La primera medida
  salió TAMBIÉN 11/11 roja pero por otra causa: al árbol le faltaba `dist` y el banco no cargaba
  (`Cannot find module '../dist/...'`). Un rojo de 1 ms no es un rojo: se miró el motivo de cada caso
  antes de darlo por bueno, y se repitió con `dist`.
- **Regresión**: los 568 ficheros de `tests/` que leen el panel o montan el banco → 4.746 verdes, 5 rojos.
  ⓪ es el esperado (sin la ruta de S1). Dos de 1199 caen IGUAL en un árbol limpio de `origin/main`,
  y NO es un defecto: `Cannot find module '<árbol>\node_modules\express'` — el test resuelve express
  por ruta DENTRO del árbol, y estos worktrees no tienen `node_modules` propio. Rojo del banco, no del
  producto (corregido el mismo día: primero lo di por «preexistente» sin leer el motivo). Los otros dos eran míos y de instrumento:
  · `scrum984` contaba 13 filas fijas en la tabla → **re-especificado a 14**, con la cita de la firma
    (SCRUM-1656 c.23106) y de la decisión (SCRUM-1897 c.23101) en la línea: el mismo trinquete que ya
    pasó de 12 a 13 con 984. La cifra sube con una fila firmada, nunca sola.
  · `scrum514` no sabía si T2 (168 caracteres) era cita firmada o prosa → la ficha de microcopy lleva
    ahora la línea de firma canónica del README («… — SCRUM-1656 comentario 23106.»). Ningún literal cambió.
  Tras eso: 514, 921c, 1215g, 984, 421 y 1273 → 121/121.
- **Mutaciones** (con ⓪ fuera, base viva): sin mirar el cobro, sin mirar facturas, sin rol, sin bandera
  de vuelo, el 409 no quita el botón, borra sin confirmar, sin mirar la aceptación → las 7 mueren.
# SCRUM-1897 · Poder eliminar un presupuesto (ruta + dominio; la pantalla es de S2) (S1)

**Medido contra:** `origin/main` = `d5ae6d6b7b41e2c1afd8021b406adc72c32d9fee` · 2026-12-02T17:43:44Z

Versión: Hotfix del piloto (SCRUM-1893)

A9: comprobación → `tests/scrum1897-eliminar-presupuesto.test.mjs`

Mutaciones: catálogo → `tests/scrum1897-eliminar-presupuesto-determinista.test.mjs`

Puesto S1, encargo del orquestador. Rama `scrum-1897-eliminar-presupuesto`. (b) y (c) los decidió el fundador: literal «1 vale», registrado en SCRUM-1897 c.23101 (lo transmitió el orquestador). Es el comportamiento completo de la propuesta: 409 también para aceptado y con cobro, archivar como salida, y la firma del cliente se conserva.

## Qué había

No había forma de eliminar un presupuesto, solo de archivarlo (SCRUM-1273). `DELETE /admin/quotes/:id` contestaba con el 404 genérico de la app. Un presupuesto NO es documento fiscal: se puede borrar. Pero lo que cuelga de él decide cómo. Medido en el schema y en `src` antes de construir:

| Lo que cuelga | Cómo está atado | Qué se hace |
|---|---|---|
| Factura hija (`Invoice.quoteId`) | FK **ON DELETE SET NULL** | 409 `presupuesto_facturado`; la factura no se toca (regla 29) |
| Gastos imputados (`Expense.quoteId`) | FK ON DELETE SET NULL | se desvinculan (explícito), el gasto vive |
| Planes de mantenimiento (`MaintenancePlan.quoteId`) | **sin FK** | se desvinculan (si no, quedan apuntando al vacío) |
| Asignados (`QuoteAssignee`) | FK ON DELETE CASCADE | se van con él |
| Aceptado: estado `accepted`, `acceptedAt`, o un trabajo que nace de él (`Job.quoteId @unique`); ahí viven la firma del cliente y los albaranes | sin FK | **(b)** 409 `presupuesto_aceptado`; se archiva |
| Cobro (`Quote.chargeId`) | FK del presupuesto al cobro | **(c)** 409 `presupuesto_con_cobro`; se archiva |

## 🔴 El hallazgo: la FK de la factura es SET NULL

`invoices.quoteId` se creó con la acción por defecto de Prisma para una relación opcional: `ON DELETE SET NULL`. Mirar «¿tiene factura?» y luego borrar deja una ventana. Una factura emitida en medio NO frena el DELETE: la base le pone `quoteId = NULL` en silencio, y eso es editar una factura emitida (regla 29). La cura va dentro de `eliminarPresupuesto` (`src/modules/quotes/domain/borradoPresupuesto.ts`): `SELECT … FOR UPDATE` sobre la fila del presupuesto, con el dueño en el WHERE, antes de contar facturas. Si la factura entra después del cerrojo, su INSERT espera a la FK (`KEY SHARE`) y falla al encontrar el presupuesto borrado. Si entra antes, el cerrojo espera a que confirme, y la cuenta la ve.

## Lo que se hizo

- `src/modules/quotes/domain/borradoPresupuesto.ts`: `eliminarPresupuesto(merchantId, id)`. Hace, en una transacción: el cerrojo, la cuenta de facturas, (b) y (c) leídos DESPUÉS del cerrojo (así se ve una aceptación que confirmó mientras se esperaba), la desvinculación del plan y del gasto, y el `deleteMany({ id, merchantId })`.
- `DELETE /admin/quotes/:id` en `quotesAdmin.routes.ts`, con `requireRole('admin')` como archivar. Contesta 204 sin cuerpo; 404 `quote_not_found` si es de otro comercio o no existe; 409 `presupuesto_facturado`, `presupuesto_aceptado` o `presupuesto_con_cobro`; 400 `invalid_id`. Solo códigos, sin frase (regla 39). **Sin auditoría, DECLARADO**, por el mismo motivo que archivar: `AuditAction` es una unión cerrada.
- `scrum337`: el borrado nuevo se declara en `BORRADOS_DECLARADOS`, con la pregunta contestada: es una acción manual de un admin, no salta al vencer la prueba ni por inactividad.
- `scrum419`: los 6 casos gateados entran en el inventario.

## Medido (banco desechable, Postgres 16 en 127.0.0.1, esquema de `main`)

- **Rojo:** 0/3. Sin ruta, el 404 genérico de la app.
- **Verde:** 4/4.
  - Borrador con asignado, gasto y plan: 204, luego 404 en el detalle y 404 al repetir; asignados fuera; gasto y plan vivos con `quoteId` NULL.
  - Con factura hija: 409, y presupuesto y factura intactos.
  - Carrera, con la factura en una transacción abierta mientras sale el DELETE: 409, y la factura conserva su `quoteId`.
  - De otro comercio: 404. El técnico: 403. `1.5`: 400.
- **(b) y (c), tras la decisión:** rojo 4/6, con 204 en los dos casos nuevos → verde 6/6.
  - Aceptado, por su estado y también siendo `sent` con un trabajo que nace de él: 409, la fila sigue y la firma del cliente queda intacta.
  - Con cobro pendiente: 409, y el enlace al cobro sigue.
- **Mutaciones:** catálogo de 5; las 5 mueren y el fichero se restaura byte a byte.
  - Sin `FOR UPDATE`: el DELETE gana a la factura (204).
  - Sin la comprobación de factura: se borra uno facturado.
  - Sin desvincular el plan: el plan apunta al vacío.
  - Sin mirar el trabajo: se borra el presupuesto de un trabajo.
  - Sin mirar el cobro: se borra uno con cobro.
- **Regresión dirigida:** 97 ficheros que nombran `quotesAdmin`, `/admin/quotes` o archivar. 848/852 en verde, 1 saltado y 3 rojos, todos de esta rama y curados: `scrum337` (borrado sin declarar) y `scrum419` (2, el inventario). Re-corridos: 22/22.

**Error mío, confesado:** en la propuesta al orquestador dije que el gasto imputado haría reventar el DELETE con un 500. Es falso: su FK es SET NULL. Lo vi al leer el DDL que genera el schema, que es justo lo que destapó el SET NULL de la factura. La propuesta salió de leer el schema sin leer la acción de las FKs.

**No medido:** yaqu.app (hasta el merge). La pantalla de confirmación (S2). La regresión dirigida de 97 ficheros se corrió ANTES de (b) y (c); después solo este fichero y los guards. El otro sitio que borra presupuestos, `maintenance.service.ts:553` y `:566`, borra un borrador que acaba de crear en la misma función: no lo he medido contra el SET NULL.

## Reparación del 3-dic (relevo S1)

- SCRUM-289: los dos sitios de `borradoPresupuesto.ts` (`invoice.count#1`, `expense.updateMany#1`) censados como POBLACION en `tests/_censo-origen-factura.mjs`.
- Meta-guard CIEGO (catálogo sobre casos con banco): `eliminarPresupuesto` acepta el cliente (por defecto `prisma`) y el catálogo se mudó a la mitad determinista `tests/scrum1897-eliminar-presupuesto-determinista.test.mjs` (6 casos con una `tx` de mentira).
- Main fusionado en la rama (merge, no rebase).

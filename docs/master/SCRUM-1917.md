# SCRUM-1917 · Ensanchar el archivado de presupuestos (dominio + ruta; la tabla de acciones es de S2) (S1)

**Medido contra:** `origin/main` = `16ea085e07932fec20a3876c56a8f740bb8fa660` · 2026-12-03T08:31:01Z

Versión: Hotfix del piloto (SCRUM-1893)

A9: comprobación → `tests/scrum1273-archivar-presupuestos.test.mjs`

Puesto S1 (relevo del 3-dic), encargo del orquestador. Rama `scrum-1917-archivar-aceptados`.

**Decisión:** archivar es la salida firmada por el fundador para los presupuestos que no se borran (SCRUM-1897).
Plan medido aprobado y literal firmado en SCRUM-1656 c.23122 (uso nº31 de la delegación):
«Este presupuesto no se puede archivar.» — sustituye al T10 de SCRUM-1273 c.19605, que dejaba de ser verdad.

## Qué cambia

| Pieza | Antes | Ahora |
|---|---|---|
| `ESTADOS_ARCHIVABLES` (`src/modules/quotes/domain/archivado.ts`) | draft, rejected, expired | draft, sent, pending_approval, accepted, rejected, expired (la FSM de la Parte L) |
| Freno por cobro (draft con cobro pagado/pendiente → 409) | existía | se quita: con factura o con cobro, se archiva |
| `puedeArchivarse` | `(status, estadoDelCobro)` | `(status)`; la ruta ya no lee el cobro |
| `COPY_NO_ARCHIVABLE` | «Solo se puede archivar un borrador, uno rechazado o uno caducado.» | «Este presupuesto no se puede archivar.» |

Sigue fuera (409): un valor que la FSM no conoce (`paid`, `invoiced` de filas viejas).

## Lo medido (en `src/`, todos los lectores de `archivedAt`, 3-dic-2026)

- Sólo la lista de Presupuestos lo filtra (`quoteAdmin.ts:58`). `/pay/quote/:token`, el portal, métricas y exports no lo miran:
  **el enlace público de un archivado sigue funcionando** (archivar no es anular).
- Si el cliente acepta o rechaza un `sent` archivado, `quotes.routes.ts` (:498, :756) lo desarchiva: decisión ya firmada en SCRUM-1273 c.19605.
- Archivar escribe `archivedAt` y nada más: factura y cobro intactos (regla 29). Lo fija el test.
- La carrera de SCRUM-1273 (el cliente decide entre la lectura y la escritura) no cambia: la decisión del cliente gana, 409, cero escrituras.

## Rojo primero

Con los tests nuevos y el código de `main`, `scrum1273-archivar-presupuestos` cae 4: los tres casos SCRUM-1917
(enviado/pendiente/aceptado con cobro → 409 en vez de 200; borrador con cobro → 409; literal viejo) y la carrera
(por el literal). Tras el cambio: 12/12, y 218/0 en los tests de archivado, microcopia y literales.

## Lo que NO se ha hecho

- La tabla de acciones (`quoteActionsRegistry`, «Archivar» por estado) y `tests/scrum1273-archivar-presupuesto.test.mjs` son de S2: sin tocar.
  Hasta que S2 ensanche la tabla, la ficha sigue sin ofrecer «Archivar» en enviado/aceptado; la ruta ya lo admite.
- Microcopia: el T10 viejo queda en `docs/microcopy/2026-10-14-SCRUM-1273-archivar-presupuestos.md` como histórico SIN cita (si no, SCRUM-514 lo exige aplicado); el literal nuevo, con su cita, en `docs/microcopy/2026-12-03-SCRUM-1917-archivar-ensanchado.md`.
- yaqu.app: sin verificar (lo verá quien mergee con el tramo de S2).

## SCRUM-1917b · S2 · la ficha ofrece «Archivar» en los seis estados

**Medido contra:** `origin/main` = `38e46a9818c0d18d39c079521051e2abea8ad4b7` · 2026-12-03T10:37:15Z

Versión: Hotfix del piloto (SCRUM-1893)

**Skill UI:** cargada (yaqu-premium-ui; sin pantalla nueva: el mismo botón de la ficha, en más estados; sin tokens nuevos).

A9: comprobación → `tests/scrum1273-archivar-presupuesto.test.mjs`

Encargo del orquestador (3-dic), fleco FRONT de SCRUM-1917: la ruta ya archiva toda la FSM (#3550, en `main`).
Rama `scrum-1917b-ofrecer-archivar`. El tramo de S1, arriba, sin tocar.

### Qué cambia

| Pieza | Antes | Ahora |
|---|---|---|
| `btnArchivar` en `quoteActionsRegistry.js` | `overflow` en draft, rejected, expired | `overflow` en los seis estados |
| La confirmación de «Archivar» (`quotesDetailView.js`) | T2 en todos | T2 en todos menos `accepted`; en `accepted`, la T2 sin su última frase |
| El ④ de `scrum1897b` (fallo del borrado) | «Archivar» no aparece tras el fallo (en `sent` no se ofrecía) | el fallo no cambia la oferta de «Archivar»: la misma que antes de pulsar |

El rótulo es el de siempre («Archivar», SCRUM-1273 c.19605). La T2 dice «y si tu cliente llega a aceptarlo volverá
a salir», y en un aceptado eso no es verdad (el cliente solo decide desde draft/sent: `decisionDelCliente.ts:21`).
Propuse la T2 sin esa frase y el orquestador la firmó: **SCRUM-1656 c.23130, uso nº32**. Va en
`docs/microcopy/2026-12-03-SCRUM-1917-confirmar-archivar-aceptado.md` y con su marca en la línea. El 409 (c.23122,
uso nº31) no se ha tocado.

### Rojo primero

Con los tests nuevos y el `public/` de `main`, `scrum1273-archivar-presupuesto` cae 4 casos: la tabla en los seis estados,
y archivar en `sent`, `pending_approval` y `accepted` (cada uno con su confirmación). Con el cambio,
`scrum1273` + `scrum1897b` + `scrum421` pasan 40/40.

### Lo que NO se ha medido

- yaqu.app: sin verificar (r42 tras el merge: ficha de un enviado y de un aceptado de +qa → «Archivar» → la pregunta → sale de la lista).
- La lista no pinta «⋮» por la tabla (solo la ficha consulta `btnArchivar`): sin cambio allí.

## SCRUM-1917c · S2 · «Archivar» va en el «⋯» de la casa (TABLA = PANTALLA también en el destino)

**Medido contra:** `origin/main` = `09107f55bc22a56655c59fe30849b444c023f292` · 2026-12-03T13:22:45Z (Date de GitHub)

Versión: Hotfix del piloto (SCRUM-1893)

**Skill UI:** no se ha creado ningún componente ni ningún token. Se reúsa `overflowMenu` (api.js, SCRUM-31, AB3 aprobado), sin tocarlo.

A9: comprobación → `tests/scrum984-del-presupuesto-al-albaran.test.mjs`

Mutaciones: catálogo → `tests/scrum1273-archivar-presupuesto.test.mjs`

Lo que quedaba pendiente era el ② de `scrum984` («TABLA = PANTALLA en `accepted`»). La rama pintaba «Archivar» como botón VISIBLE (`btn-secondary`) mientras la tabla lo declara `overflow`. La predecesora propuso enseñarle al guard una excepción por id. El clasificador del harness lo denegó, y tenía razón en el fondo: la excepción habría bendecido esa divergencia. El fundador autorizó la opción 1 (SCRUM-1917 c.23135). Medida la rama, el orquestador corrigió el plan (SCRUM-1917 c.23136): **ninguna excepción en el guard; se arregla la pantalla**. Esta sesión no reintentó la edición denegada.

### Qué cambia

| Pieza | Antes | Ahora |
|---|---|---|
| `quotesDetailView.js` · `pintarArchivo` | botón visible en la cabecera, sea cual sea el destino | destino `overflow` → ítem del «⋯» de la casa en la cabecera, antes de «← Volver». Otro destino visible → botón como hasta ahora. Sin el componente, no se ofrece (falla CERRADO) |
| `scrum1273` (helper `ofrecidos`) | cuenta `data-accion` en la ficha | «ofrece» = visible en la ficha, o un «⋯» que AL ABRIRLO (`click()`) enseña el ítem |
| `scrum1273` ③ | ofrece ⇔ la tabla no dice `oculta` | y además, con `overflow`: nada a la vista con el menú cerrado, hay «⋯», y el ítem abierto lleva el rótulo de la tabla |
| `scrum984` ② | solo ve botones visibles | abre cada «⋯». Cada ítem tiene que ser `overflow` en la tabla, con su rótulo. SUELO: «Archivar» tiene que estar |
| `scrum1897b` ② | «Eliminar» en la misma fila que el botón «Archivar» | en la misma fila que el «⋯» que lleva «Archivar» |

Las re-especificaciones de tests llevan su cita en el código: SCRUM-1917 c.23135 + c.23136, y los usos nº31 (SCRUM-1656 c.23122) y nº32 (c.23130). Ningún guard aprendió una excepción por id.

### Medido

- **Rojo primero:** con solo el cambio de la pantalla y los tests de antes, caen 15 (14 de `scrum1273`, que no encuentran «Archivar» fuera del menú, y 1 de `scrum1897b`). El ② de `scrum984` pasa a verde.
- **Verde:** `scrum1273` + `scrum984` + `scrum1897b` dan 57/57. Contando todos los ficheros que nombran la ficha, la tabla o `btnArchivar`: 61 ficheros · 484 tests · 482 pass · 2 fail. Los 2 son `tests/banco-scrum911/paso1-alta.mjs` y `paso5-pantalla.mjs`, guiones que no son `*.test.mjs` (no entran en `npm test`) y piden un `paso4.json` de entrada (ENOENT). No tienen que ver con este cambio.
- **Mutaciones** (medidas el 3-dic con un guion propio; el check obligatorio lo rechazó por SCRUM-1387, que exige que la lista sea la del catálogo. Se retiró y M1 y M2 pasaron a `MUTACIONES_QUE_ME_TUMBAN` de `scrum1273`): BASE 57/57 · **M1**, botón visible aunque la tabla diga `overflow` (lo que había en 52045aeba), → 8 caídos, entre ellos los seis ③ de `scrum1273` y el ② de `scrum984` · **M2**, el «⋯» vacío, → 16 caídos.

### Hallazgo, fuera de este alcance (se REPORTA)

- `btnEliminar` (SCRUM-1897b) tiene `overflow` en la tabla y la ficha lo pinta como botón VISIBLE: la misma divergencia. El ② de `scrum984` no la ve porque en `accepted` «Eliminar» está `oculta`. Queda para que lo decida el orquestador.

### Lo que NO se ha medido

- yaqu.app: sin verificar (r42 tras el merge: ficha de un enviado → «⋯» → «Archivar» → la pregunta → sale de la lista; también a 390 px, donde el menú es una hoja inferior).
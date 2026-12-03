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
`docs/microcopy/2026-12-03-SCRUM-1917b-confirmar-archivar-aceptado.md` y con su marca en la línea. El 409 (c.23122,
uso nº31) no se ha tocado.

### Rojo primero

Con los tests nuevos y el `public/` de `main`, `scrum1273-archivar-presupuesto` cae 4 casos: la tabla en los seis estados,
y archivar en `sent`, `pending_approval` y `accepted` (cada uno con su confirmación). Con el cambio,
`scrum1273` + `scrum1897b` + `scrum421` pasan 40/40.

### Lo que NO se ha medido

- yaqu.app: sin verificar (r42 tras el merge: ficha de un enviado y de un aceptado de +qa → «Archivar» → la pregunta → sale de la lista).
- La lista no pinta «⋮» por la tabla (solo la ficha consulta `btnArchivar`): sin cambio allí.
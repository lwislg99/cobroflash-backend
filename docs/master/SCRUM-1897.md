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

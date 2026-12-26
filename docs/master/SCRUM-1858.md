# SCRUM-1858 · los cinco huecos del censo táctil que midió 1837b

**Medido contra:** `origin/main` = `d752694bd228e7e35a126a4b99bd0e72013cea13` · 2026-12-23T04:05:29Z

A9: sin fallo que generalice — los dos rojos que quedaban tras el arreglo eran de la propia prueba (leía `textContent`, que en el banco no junta el de los hijos) y los cazó ella misma antes del primer commit.
Mutaciones: catálogo → tests/scrum1858-censo-tactil-cinco-huecos.test.mjs

Puesto S3, rama `scrum-1858-censo-tactil-huecos`. Solo instrumentos: no toca `public/` ni `src/`.

## Los cinco, antes y después

Censo entero (`npm run censo:tactil-panel`) sobre el mismo árbol, sin y con el cambio. Sale 0 las dos veces.

| hueco | antes | después |
|---|---|---|
| ① `partes` en `/admin/jobs/:id` | la ficha mide 15, «Partes» sin filas | mide 18, con un parte firmado y uno en borrador |
| ② la pestaña que la vista abre sola | «Partes: pulsarla no cambia nada» | sin aviso; una pestaña muerta sí lo sigue dando |
| ③ lista de oficina | 12 nodos, NO medida | tres pendientes, medida (29 vistas de 29) |
| ④ el parte abierto desde su fila | no existía para el censo | 8 medidos, a 929 y a 390 |
| ⑤ candados `{ ok, motivo }` y bloque `materiales` | la ficha del parte se medía cerrada: 10 medidos | como borrador editable: 23 medidos |

El 10 → 13 que anunciaba el ticket para ① es hoy 15 → 18: la ficha ha crecido desde noviembre, y la diferencia
es la misma, 3. El total de elementos distintos por debajo de 44 px no se mueve (66 y 66), pero no son los mismos:
sale «Volver al trabajo» del parte (era un artefacto del ⑤) y entra «Guardar precios» de la oficina, caja 36 · toque
36,7 a 929 (a 390 llega). Es el botón de escritorio que `DESIGN.md` deja en 36 a propósito y que 1837b ya llevó
como decisión: aquí no se toca. Las casillas de precio que en noviembre medían 21 px llegan hoy a 44.
Los ocultos sin medir pasan de 105 a 108: con el parte editable aparecen tres controles más que están ocultos al montar.

## «Plantillas» e «Historial»: no son lo mismo

Sus dos avisos siguen saliendo y son ciertos. Son pestañas que NAVEGAN a otra vista (`quotesTabs.js:41-42`,
`renderAppView`), y el banco monta las vistas sueltas, así que pulsarlas no cambia nada ahí. Lo que hay detrás sí
se mide: `renderTemplatesView` y `renderQuotesListView` son dos superficies del censo.

## Dónde vive cada cosa

- `scripts/_estados-del-censo.mjs` (nuevo): `abrirPestanas`, que estaba dentro del censo y no se podía probar
  porque importarlo mide todo, y `abrirFila`. Su fila está en `docs/equipo/dos-equipos.md`.
- `scripts/_datos-del-censo.mjs`: los datos. `partes` va en el contrato y no en `TRABAJO_DE_MUESTRA`, que comparte
  `guard-objetivo-tactil`.
- `scripts/censo-objetivo-tactil-panel.mjs`: pulsa la fila, la mide y sale 2 si no abre ninguna.

Las claves se cotejan contra el código del servidor, y los candados contra el dominio compilado, para el estado de
cada parte: si el servidor cambia esas formas, cae la prueba.

## Lo que sigue sin medirse

Solo se abre la PRIMERA fila de la lista. Siguen fuera el parte ya facturado, la ficha de un Trabajo cerrado y las
pantallas de error. El contrato de `/admin/partes/:id` no lleva todavía `fotos`, `tiempo`, `firmas` ni
`gastosDelTrabajo`, que el servidor sí manda: no era de este ticket.

## Aceptación → dónde se ve

| aceptación | dónde se ve |
|---|---|
| ① a ⑤, cada uno con su caso en rojo | `tests/scrum1858-censo-tactil-cinco-huecos.test.mjs`: 9 de 9 en rojo sobre el censo de antes, 9 de 9 en verde después |
| «Plantillas» e «Historial» comprobados | el apartado de arriba |
| el banco no se rompe para quien lo comparte | los 30 tests que usan estos datos, más el nuevo: 174 pruebas, 0 fallos (verde dirigido) |

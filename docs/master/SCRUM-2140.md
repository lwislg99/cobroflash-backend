# SCRUM-2140 — El globo «Presupuestos» del Técnico cuenta lo que enseña su lista

**Puesto:** S1 · **Rama:** `scrum-2140-globo-presupuestos-por-rol` · 23-dic-2026
**Medido contra:** `origin/main` = `a8afe059341b3e67a709f8ce6850fb964b79b311` · 2026-12-23T10:44:48Z (cabecera `Date:` de `gh api -i zen`)
A9: comprobación → `tests/scrum2140-globo-de-presupuestos-por-rol.test.mjs`
Mutaciones: catálogo → `tests/scrum2140-globo-de-presupuestos-por-rol.test.mjs`

Decisión del orquestador en el ticket, con la delegación de SCRUM-1656 c.21978: la misma regla de SCRUM-2138. El globo
cuenta lo que enseña la lista que abre, para ese rol.

## Lo que cambia

`GET /admin/metrics/inicio` contaba los presupuestos enviados de todo el negocio. Ahora cuenta los enviados con el
recorte que ya usa la lista (`wherePresupuestosVisibles`: autor, asignado, su Trabajo y las revisiones) y sin los
archivados, que la lista tampoco enseña. La ruta ya calculaba ese recorte: ninguna consulta nueva.

El administrador usa `/admin/metrics/home`, que no se toca.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Test que cae con el código de hoy y pasa con el arreglo, con su mutación | `tests/scrum2140-…test.mjs`: antes, el globo decía 7 con la lista vacía |
| Control: con el administrador no cambia ninguna cifra | el cuarto caso, verde antes y después |
| Medido en yaqu.app (+qa) con el Técnico real y con el administrador | NO HECHO → el orquestador, cuando esté desplegado |

## Al medirlo en yaqu.app

El globo cuenta los **enviados**: se compara con la lista filtrada por ese estado, no con la lista entera. Y la lista
corta en 100 filas; el globo no.

El del administrador sí cuenta los enviados archivados, y su lista no los enseña. No se toca: la decisión pide que con el
administrador no cambie ninguna cifra.

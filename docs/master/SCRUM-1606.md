# SCRUM-1606 · «working» sin proceso no es una sesión que trabaja

**Medido contra:** `origin/main` = `223e2764d14279c432ff7422d76d96d2ad43e590` · 2026-12-24T01:55:44Z (cabecera `Date:` de GitHub)

Versión: mantenimiento (SCRUM-1859)

A9: comprobación → `tests/scrum1606-working-sin-proceso.test.mjs`

**Lo que ya estaba hecho.** Los tres que leen `claude agents --json` miran el `pid` y no el `state`: `scripts/equipo/sesion.mjs` (`clasificarAgente`, SCRUM-954), `scripts/clase-de-sesion.mjs` (SCRUM-1238b) y `scripts/equipo/parados.mjs` (SCRUM-1357b). Los tres separan «sin proceso» de «no pude mirar».

**Lo que faltaba.** El latido no lee esa lista: lee el `state.json`. Si el proceso muere a mitad de un turno, ese fichero se queda en «working», y `seccionSesiones` callaba el PR rojo de esa sesión porque «alguien vuelve». Ahora pregunta por el proceso:

| el registro dice «working» y… | qué hace |
|---|---|
| hay proceso | alguien vuelve: no avisa, como antes |
| no hay proceso | avisa: «working SIN PROCESO … nadie vuelve» |
| no se pudo leer la lista | no la da por muerta, y lo dice en la población |

Lo mismo para el relevo del puesto. La lista tarda unos 3 s: se lee una vez, y sólo si hay un PR que atribuir a una sesión en «working».

**Rojo primero:** con el código de antes caen 4 de los 5 casos; el que pasa es el control de la viva.

**Medido en esta máquina:** 106 trabajos con `state.json` legible; 5 en «working», los 5 con proceso, y 101 terminados, ninguno con proceso. Los dos cadáveres del ticket (`897204bb`, `df2fa38f`) ya no están en `~/.claude/jobs` y hoy no hay ninguno en «working»: la muerta se prueba con la forma medida en SCRUM-954, no con uno real.

Mutaciones: catálogo → `tests/scrum1606-working-sin-proceso.test.mjs`

| aceptación (literal) | dónde se ve |
|---|---|
| Que `agents --json` (o quien lo consuma) **no dé por viva una sesión sin proceso** | `tests/scrum954-vivo-no-es-listado.test.mjs` y `tests/scrum1238b-clase-de-sesion.test.mjs` (ya estaban); el latido, en `tests/scrum1606-working-sin-proceso.test.mjs` |
| **Control positivo con las dos mitades**: una sesión viva sale viva; una muerta sale muerta. Con un cadáver real | las dos mitades, en el mismo test. Con cadáver real: `tests/scrum954-vivo-no-es-listado.test.mjs`, que usa la captura literal de `df2fa38f` |
| que «no pude mirar» no salga igual que «no hay» | el tercer caso del mismo test |

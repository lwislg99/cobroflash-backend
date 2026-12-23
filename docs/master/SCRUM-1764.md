# SCRUM-1764 — El operario no ve en «Trabajos» lo que su rol no puede hacer

**Puesto:** S4 · **Rama:** `scrum-1764-operario-sin-lo-que-no-puede` · 23-dic-2026
**Skill UI:** cargada
**Medido contra:** `origin/main` = `b2faabfb500dbc2746e94b8d6c10d58477a32fc6` · 2026-12-23T04:44:45Z (cabecera `Date:` de `gh api -i zen`)
A9: sin fallo que generalice — la premisa falsa del ticket (tres acciones que el servidor sí permite) salió al leer el permiso antes de escribir código.

## Lo que cambia

- **«Cerrar trabajo» ya no se ofrece al operario**, ni en el «⋯» de la lista ni en el de la ficha. El servidor se la
  rechaza (`adminOnlyJobField`, `status:'cerrado'`). La condición vive en `puedeCerrarTrabajo` (`jobsCierreTrabajo.js`),
  que usan las dos pantallas. Si el «⋯» se queda sin opciones, no se pinta.
- **El filtro «Técnico» no se pinta para el operario.** Salía porque sus opciones se completan con los asignados de los
  trabajos (`tecnicosParaElFiltro`, `jobsView.js`), así que le ofrecía a los compañeros de sus propios trabajos.

El jefe conserva las dos cosas. No hay texto nuevo.

## Lo que NO cambia

- **«Nuevo albarán», «Emitir albarán» y «Agendar» se quedan.** El ticket las daba por acciones sin permiso y no lo son:
  `TECNICO_ALLOWED` (`src/core/http/adminRouteDeclarations.ts`) se las permite. Si el operario debe hacer albaranes es
  decisión de producto y la lleva el orquestador aparte.
- **«Técnicos» en el «⋯»** (SCRUM-1738) lo resolvió ya SCRUM-2008.
- «Por cobrar» no se toca (PR #3789).

## Medido

`tests/scrum1764-operario-sin-lo-que-no-puede.test.mjs`: 3 en verde. El rojo de ① se vio sobre el código de `main`. El de
② no valía la primera vez (el patrón de la prueba contaba también el buscador): su rojo es la mutación, que quita el
arreglo y tumba el test.
Mutaciones: catálogo → `tests/scrum1764-operario-sin-lo-que-no-puede.test.mjs`

El rechazo del servidor se comprueba con `adminOnlyJobField` del `dist/`, no con una petición a yaqu.app.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| la lista del operario no ofrece acciones que su rol no puede completar | test ① |
| el filtro que no le toca no se le pinta | test ② |
| el jefe lo ve todo igual | control positivo de ① y ② |
| lo que sí puede hacer sigue ahí | test ③ |

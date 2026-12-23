# SCRUM-2146 — «Técnicos» del parte se elige del equipo, y se puede escribir a otro

**Puesto:** S2 · **Rama:** `scrum-2146-tecnicos-del-equipo` · 23-dic-2026
**Skill UI:** cargada
**Medido contra:** `origin/main` = `26d4ac4da71e1cdbb84454caf886517ae02f75cb` · 2026-12-23T12:40:33Z (cabecera `Date:` de `gh api -i zen`)
A9: comprobación → `tests/scrum2146-tecnicos-del-equipo.test.mjs`
Mutaciones: catálogo → `tests/scrum2146-tecnicos-del-equipo.test.mjs`

Decisión del fundador del 23-dic-2026: «Elegir del equipo y poder escribir otro». Sin cambio de esquema: el parte sigue
guardando nombres, no quién es cada uno. `src/` no se toca.

## Lo que cambia

- Al abrir «Técnicos» en un parte en borrador sale el equipo con una casilla por persona, y debajo un hueco para quien
  no está. Se guarda la suma de las dos cosas.
- **De dónde sale el equipo.** El jefe, de `GET /admin/team`; el técnico, de `GET /admin/jobs/companeros` más su propio
  nombre. Las dos rutas ya existían y filtran por la cuenta de la sesión.
- **El propietario no sale en la lista:** ahí su nombre es el del negocio. Si fue a la obra, se escribe.
- **Dos personas con el mismo nombre no se ofrecen:** el parte guarda el nombre y no se sabría cuál es. Se escribe.
- **Un parte con nombres a mano se abre sin perder ninguno.** El que está en el equipo sale marcado aunque se escribiera
  sin acento o en minúsculas; el resto, en el hueco. Sin tocar nada no se guarda nada.
- **Si el equipo no se puede leer, la casilla de hoy sigue igual.**

El equipo se pide al abrir la línea y no al abrir la ficha: la ficha pide una sola cosa (contrato de SCRUM-1697). Lo
hacía mal la primera versión y lo cazaron `scrum1938` y `scrum1945`.

## Medido en navegador

`docs/master/evidencias/SCRUM-2146/medir.mjs`: vistas y hojas reales, red doblada, clic y teclado. Capturas y cifras en
`antes/` (código de `main`) y `despues/`.

| | 390 | 1280 |
|---|---|---|
| desborde horizontal | 0 px | 0 px |
| alto de la fila que se marca | 44 px | 65 px (hay un nombre de tres renglones) |
| hueco | 332 × 44 | 830 × 44 |
| marcar a uno y escribir «, Ayudante nuevo, luis» | guarda los cuatro; «luis» pasa a su casilla | igual |

## Pruebas

`tests/scrum2146-tecnicos-del-equipo.test.mjs`, seis casos. El ① da a la vista lo que contestan las dos rutas reales sobre
una base doblada con dos negocios. Las cuatro mutaciones declaradas mueren.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| el selector ofrece los miembros del equipo de ESE negocio y ninguno de otro negocio | caso ① |
| el parte guardado conserva los nombres elegidos y los escritos a mano | casos ② y ③ |
| el PDF del parte firmado los pinta como hoy | `partePdf.service.ts` no se toca y recibe la misma lista de textos |
| medido en yaqu.app (+qa) a 390 y a 1280 | NO HECHO → QA tras el despliegue, la hace el orquestador |

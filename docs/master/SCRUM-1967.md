# SCRUM-1967 · La excepción de carril para que J4 escriba la fila de `RETIRADAS_A_PROPOSITO` en §3.4

**Medido contra:** `origin/main` = `ea872fcf29577aa62269bca014d3f0599e1d3777` · 2026-12-11T16:36:01Z
A9: sin fallo que generalice — una fila de tabla y el mapa regenerado, comprobados con la sonda de SCRUM-1955

**Fecha:** 11-dic-2026 · **Carril:** S0 (la tabla de `docs/equipo/dos-equipos.md`) · **Rama:**
`scrum-1955-excepcion-carril`, con el apéndice S0 de `docs/master/SCRUM-1955.md` (las dos piezas tocan las mismas
líneas de §3.4) · **Gate:** commit LOCAL; empuja el orquestador de Luis.

## La orden

El ticket (orquestador J, 4-dic) proponía una excepción en §3.4 con `quien: *` para
`scripts/_suelo-contra-main.mjs`, y la decidía la S0. Javier decidió el 11-dic-2026 a las 16:18:54Z (c.23439,
transcrito por su orquestador): «pide a S0 la excepción de carril y lo hace J4»; la fila de §3.4 la escribe J4
cuando la S0 declare la excepción. El orquestador de Luis lo aceptó por la delegación del fundador
(SCRUM-1656 c.21978) y se lo encargó a la S0 ese día.

## Lo que cambia

Una fila en §3.4 de `docs/equipo/dos-equipos.md`: `docs/equipo/dos-equipos.md` | J4 | sólo AÑADIR en esa tabla la
fila que pide este ticket (ruta `scripts/_suelo-contra-main.mjs`, quién `todos`, el motivo del ticket) y
regenerar. Se agota con ese PR. `.claude/carriles.json` se regenera con `node scripts/carriles.mjs generar`.

La S0 NO escribe la fila de `todos`: la decisión de Javier se la da a J4. `.claude/carriles.json` no tiene
cerradura (fila `.claude/**`, «un jefe»), así que J4 puede regenerarlo sin otra excepción.

## Medido

En `docs/master/SCRUM-1955.md`, apéndice S0 del 11-dic-2026 (misma sonda, mismo commit): J4 sobre
`dos-equipos.md` pasaba de salida 2 a 0; J4 sobre `_suelo-contra-main.mjs` sigue en 2, y J3 sobre
`dos-equipos.md` también. La cerradura es por fichero: lo de «sólo esa fila» lo sostiene la revisión del PR.

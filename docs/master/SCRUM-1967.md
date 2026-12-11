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

# SCRUM-1967b · La fila «todos» para `scripts/_suelo-contra-main.mjs` en §3.4 (J4) · 11-dic

**Medido contra:** `origin/main` = `329d0940bc78e0f2eed8c1981a9729272e2054a1` · 2026-12-11T17:37:14Z
A9: aviso → A10 «Cero no es «está limpio»: es «no he mirado».» — no se pudo comprobar: mi primer control positivo de `git ls-remote` fue `scrum-1955*`, una rama que hoy no existe, y salió vacío igual que el sujeto; lo cacé con un segundo control (`scrum-19*`, tres ramas), pero el control lo elige quien mide y ningún guard ve cuál eligió

**Fecha:** 11-dic-2026 · **Puesto:** J4 (sesión jv-j4cp) · **Carril:** S0 por la excepción de §3.4 que la S0
dejó para este ticket (PR #3654, `ed9392ae4`) · **Rama:** `scrum-1967b-fila-suelo-para-todos`, salida de
`bc3aa187e63552ba924e1fa1c0cf6113d659e7a2` y con `origin/main` (`329d0940b`, #3656, sin ficheros en común) mergeado
dentro. La letra **b** porque la «sin letra» la gastó el commit de la S0.

## Lo que cambia

Una fila AÑADIDA al final de la tabla de §3.4 de `docs/equipo/dos-equipos.md` (línea 309), tal cual:

```
| `scripts/_suelo-contra-main.mjs` | todos | cada puesto declara SUS retiradas en `RETIRADAS_A_PROPOSITO`, una línea con ticket, fecha y recuento; el resto del fichero sigue siendo de S3. Decisión de Javier en SCRUM-1967 c.23439; S0 autorizó esta fila en §3.4 (PR #3654, 11-dic-2026) | SCRUM-1967 |
```

Y `.claude/carriles.json` regenerado (`node scripts/carriles.mjs generar`: 24 → 25 excepciones, 240 reglas y
103 filas sin cambio; `.claude/rules/*` sin cambios, «escritos: 1»). Una segunda pasada de `generar` sobre el
árbol ya fusionado escribe 0. En `dos-equipos.md` no cambia ninguna otra línea (`git diff --stat`: 1 inserción).
`scripts/_suelo-contra-main.mjs` no se toca: la fila lo ABRE para todos.

## Medido — el efecto, no la escritura

`node scripts/carriles.mjs de scripts/_suelo-contra-main.mjs`, ANTES (sobre `bc3aa187e`, salida 0):

```
scripts/_suelo-contra-main.mjs → S3 (puesto) · docs/equipo/dos-equipos.md:226 · «**S3**» · patrón scripts/_suelo-*
  excepción para J2: sólo AÑADIR una fila en `RETIRADAS_A_PROPOSITO`, la de `csvImport.js` que pide SCRUM-1955 c.23422: guard `ficheros-js-de-public`, de 112 a 111, con fecha 2026-12-11. Va en el PR de J2 de SCRUM-1955 parte 2, el que borra el fichero, junto con la fila de abajo: así el borrado y la fila de la tabla van en un mismo PR y `carriles.mjs` no se queda ciego (medido por el equipo J en c.23423: con el fichero borrado y la fila J2 de §3.2 intacta, `carriles.mjs de` contesta NO-PUDE-MIRAR para CUALQUIER ruta). Pedida por el equipo de Javier por Entre CEOs (11-dic-2026 16:31:50Z; c.23434) y aceptada por el orquestador de Luis por delegación del fundador (SCRUM-1656 c.21978). Se agota con ese PR; el resto del fichero sigue siendo de S3 (docs/equipo/dos-equipos.md:306)
```

DESPUÉS (árbol fusionado con `329d0940b`, salida 0): aparece la línea «excepción para todos».

```
scripts/_suelo-contra-main.mjs → S3 (puesto) · docs/equipo/dos-equipos.md:226 · «**S3**» · patrón scripts/_suelo-*
  excepción para J2: sólo AÑADIR una fila en `RETIRADAS_A_PROPOSITO`, la de `csvImport.js` que pide SCRUM-1955 c.23422: guard `ficheros-js-de-public`, de 112 a 111, con fecha 2026-12-11. Va en el PR de J2 de SCRUM-1955 parte 2, el que borra el fichero, junto con la fila de abajo: así el borrado y la fila de la tabla van en un mismo PR y `carriles.mjs` no se queda ciego (medido por el equipo J en c.23423: con el fichero borrado y la fila J2 de §3.2 intacta, `carriles.mjs de` contesta NO-PUDE-MIRAR para CUALQUIER ruta). Pedida por el equipo de Javier por Entre CEOs (11-dic-2026 16:31:50Z; c.23434) y aceptada por el orquestador de Luis por delegación del fundador (SCRUM-1656 c.21978). Se agota con ese PR; el resto del fichero sigue siendo de S3 (docs/equipo/dos-equipos.md:306)
  excepción para todos: cada puesto declara SUS retiradas en `RETIRADAS_A_PROPOSITO`, una línea con ticket, fecha y recuento; el resto del fichero sigue siendo de S3. Decisión de Javier en SCRUM-1967 c.23439; S0 autorizó esta fila en §3.4 (PR #3654, 11-dic-2026) (docs/equipo/dos-equipos.md:309)
```

Control positivo de que el generador entiende `todos` sin comillas: la fila de `docs/equipo/00-normas-siempre.md`
(§3.4, línea 285) ya imprimía «excepción para todos» antes del cambio, con la misma forma de columna.

La cerradura, por su lado, con la sonda de la S0 (`docs/master/evidencias/SCRUM-1955/sonda-excepcion-carril.mjs`,
que no es mía y no he editado): **9 casos, 7 casan, 2 no casan**, y los dos que no casan son justo este efecto:
«J1 sobre `_suelo-contra-main.mjs`» y «J4 sobre `_suelo-contra-main.mjs`» pasan de salida 2 a 0. Los negativos que
deben seguir parando, paran: J2 sobre OTRO fichero de S3 (`_suelo-de-la-tanda.mjs`) y J3 sobre `dos-equipos.md`
salen 2. La sonda tenía esos dos casos como negativos porque se escribió ANTES de esta fila: queda desfasada, y
ningún test la ejecuta (`git grep` del nombre: sólo ella y `SCRUM-1955.md`). Actualizarla es de la S0.

**Límite (ya medido por la S0, no nuevo):** la cerradura es por FICHERO. Desde esta fila, cualquier puesto puede
editar CUALQUIER línea de `_suelo-contra-main.mjs` sin que el hook lo pare; «sólo SUS retiradas» lo sostiene la
revisión del PR, no un mecanismo.

## Guards

Corridos en este árbol, con el TAP a ficheros fuera de él y leyendo la población, no sólo el «0 fallos»:

- `npm run build` (`tsc`, con tipos): salida 0; `dist/` con 7 entradas.
- La dirigida del encargo: **155 ficheros** (todos los que nombran `carril`, más `scrum1294-a9…`, `scrum267*`,
  `scrum237*`, `scrum976*`, `scrum700*` sin filtro, `scrum419*`, `scrum719*`, `scrum723*`, `scrum812-…`,
  `scrum921-…`, `scrum836-…`, `scrum1839*` y `scrum810b*`), en dos mitades: 651 + 750 = **1.401 casos ·
  1.336 pass · 3 fail · 62 skipped** (suman 1.401). Los 3 rojos, los tres de `scrum1839` y los tres nombrando
  `1967b`: el asunto de mi commit todavía sin este tramo. Los 62 saltos, todos por base (`QA_DB_TEST` /
  `LIBRO_PG_URL`).
- Con el tramo escrito: `scrum1839*`, `scrum1294-a9…`, `scrum267*`, `scrum1295*`, `scrum921-…`, `scrum836-…` y
  `scrum812-…`: **72 de 72**, 0 fail. `scrum1294` declara su población (1509 registros · 3112 anclas · A9: 1019
  comprobación, 448 aviso, 377 sin fallo · 82 frases en A10), y mi línea `A9:` casa con su patrón de aviso y su
  frase está LITERAL en `docs/equipo/00-normas-siempre.md` (lo pregunté aparte, con su misma expresión).
- `npm run guards:entrada`: 17 guards · **pass 187 · fail 0** · salida 0.
- Los 5 de árbol entero que sólo corren en CI (SCRUM-1560: `scrum195`, `scrum414`, `scrum694`, `scrum710b`,
  `scrum737`): **38 de 38**.
- `npm run pre-push`: 39 ficheros · salida 0 (verde).
- **La suite ENTERA en local: NO la corrí.** A las 17:49Z (hora de GitHub) otra sesión tenía una tanda completa
  en marcha en esta máquina (`node --test --test-concurrency=4 --import=./scripts/tuberia-bloqueante.mjs`), y las
  completas van de una en una; además mi contexto iba en 155k con un tope de 215k. La mide el obligatorio de CI,
  sobre el merge.

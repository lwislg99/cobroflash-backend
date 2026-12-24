# SCRUM-2181 · carriles.json deja de hacer chocar los PR (S0, 23-dic-2026)

**Medido contra:** `origin/main` = `a47acd2554fdcd12721622b4906273450411fb05` · 2026-12-23T21:56:00Z (cabecera `Date:` de GitHub).

A9: comprobación → `tests/scrum2181-carriles-sin-choques.test.mjs`
Versión: mantenimiento
Mutaciones: catálogo → `tests/scrum2181-carriles-sin-choques.test.mjs`

**El fallo.** `.claude/carriles.json` guardaba el número de línea de cada fila de `dos-equipos.md` §3 y la huella de la tabla (dos
veces), y `.claude/rules/carril-*.md` también el número de línea. Una fila nueva cambiaba unas 180 líneas sin cambiar el reparto, y dos
PR con una fila cada uno chocaban siempre.

## Quién leía qué

| dato guardado | lector | qué pasa ahora |
|---|---|---|
| `sha` | ninguno (la mesa y `generadoDe` calculan el suyo al leer la tabla) | se quita, también de «GENERADO por…» |
| `linea` de una regla | solo `.claude/hooks/carril.mjs:99`, para el aviso «Lo dice dos-equipos.md:N» | guarda la sección: «Lo dice dos-equipos.md:§3.3» |
| `linea` de una excepción | ninguno | se quita |
| «dos-equipos.md:N» en las reglas | quien las lee | «dos-equipos.md §3.1» |

- `.claude/hooks/identidad.mjs` solo lee `areas`. Ningún hook se ha tocado.
- `carriles.mjs de <ruta>` y `huecos` siguen dando el número de línea: lo calculan de la tabla en cada pasada.
- Un fichero viejo cae porque `comprobar` y `scrum1295` comparan el contenido entero con el regenerado; nunca usaron la huella.
- Ninguna prueba existente exigía `linea` ni `sha` en lo generado; no se ha cambiado ninguna.

## Rojo primero

Con la prueba nueva y sin el arreglo: 3 de 4 caen. La ① con `CONFLICT (content): Merge conflict in .claude/carriles.json`. La ③
(fichero viejo en rojo) ya pasaba, y tenía que seguir pasando.

## El reparto es el mismo

`node docs/master/evidencias/SCRUM-2181/reparto-igual.mjs a47acd2554fdcd12721622b4906273450411fb05`: 10.935 ficheros × 14 puestos =
153.090 veredictos, 0 cambian de regla, dueño, tipo o permiso. 251 reglas y 25 excepciones antes y después. Control positivo: con un
dueño cambiado, lo ve.

## Qué choca todavía

`docs/master/evidencias/SCRUM-2181/choques-que-quedan.mjs` quita dos filas de verdad y las vuelve a poner cada una en su rama.

| pares | se mezclan solos e iguales al regenerado | choca la tabla | choca solo lo generado | se mezclan mal |
|---|---|---|---|---|
| 80 al azar de las 110 filas con ruta | 76 | 1 | 3 | 0 |
| los 36 de nueve filas que añadieron commits del 15 al 23-dic | 34 | 2 | 0 | 0 |

- **Dos filas pegadas en la tabla** chocan en `dos-equipos.md` (3 de 3). No lo arregla lo generado.
- **Dos filas separadas en la tabla que caen en el mismo hueco de lo generado**: el mapa se ordena por especificidad (rutas exactas, de
  más larga a más corta), y ese orden decide quién gana, así que no se toca. También la línea única de «Contenedores de…».
- La primera vez que un PR abierto traiga este cambio, chocará una vez más si había regenerado con el formato viejo: se trae `main` y
  se corre `node scripts/carriles.mjs generar`.

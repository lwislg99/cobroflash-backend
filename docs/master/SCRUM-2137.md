# SCRUM-2137 · los guards que miran todo el árbol, en el pre-push (S5, 23-dic-2026)

**Medido contra:** `origin/main` = `76dfabbb6be312cff24add00de22ffe71ea2496e` · 2026-12-23T09:57:11Z (cabecera `Date:` de GitHub).

A9: comprobación → `tests/scrum2137-lo-que-mira-todo-el-arbol.test.mjs`
Versión: mantenimiento
Mutaciones: catálogo → `tests/scrum2137-lo-que-mira-todo-el-arbol.test.mjs`

**El fallo.** El 23-dic tres PR (#3810, #3822, #3820) cayeron en «build + tests» por guards que miran todo el árbol. La
tanda vecina de la rama no los corre y el pre-push tampoco los llevaba.

## Los tres contra el criterio de SCRUM-1933

`cayo` sale de los logs de los runs de CI creados el 23-dic desde las 00:00Z: 90 runs, 62 jobs «build + tests» acabados, 7 en rojo
(`evidencias/SCRUM-2137/rojos-del-dia.mjs`). Se leen los jobs y no el estado del run: los tres runs salían `cancelled`.

| guard | cayó (runs) | sin `dist` ni base | de la casa | suelto | ¿entra? |
|---|---|---|---|---|---|
| `scrum262` | 1 (51282749542) | 7 tests, 0 fallos, 0 saltos | sí, censo | 1,5 s | **sí** |
| `scrum719` (lleva el caso 1395b ①) | 1 (51286533291) | 37 tests, 0 fallos, 0 saltos | sí, trinquete | 1,1 s | **sí** |
| `scrum836` | 2 (51265840346, 51282749542) | **cae**: 17 tests, 1 fallo | sí, censo | 14,4 s | **no** |

`scrum719` entra entero: el fichero tarda 1,1 s y así no hace falta un filtro por nombre, que puede quedarse sin nada que correr.

## Rojo primero

`evidencias/SCRUM-2137/plantar.mjs` pone los ficheros tal como estaban en el SHA que cayó, corre el pre-push entero y los devuelve.

| caso real | pre-push antes | pre-push después |
|---|---|---|
| 262 · `600000000` en el test de scrum1695 (`4f5760166`) | salida 0, 36,3 s (los dos plantados a la vez) | salida 1, cae `scrum262` · 35,4 s |
| 719 · scrum428 cambiado sin renovar el veredicto (`949e0862e`) | la misma pasada | salida 1, cae `scrum719` · 37,3 s |
| 836 · ancla ④ de scrum1780 caducada (`4f5760166`) | no lo ve | **sigue sin verlo** |

En las dos pasadas de «después» cayó además `scrum812`, por el título que tenía entonces el test nuevo; se cambió el título y ya no cae.

## El tiempo

Base, 42 ficheros: 39,0 s. Con los dos dentro, 44 ficheros: 36,0 y 36,4 s (dos pasadas, salida 0). El tope de 60 s no se ha tocado.

## Por qué `scrum836` no entra, y qué se propone

124 de las 2.581 anclas del censo apuntan a `dist/`. Sin compilar, esas salen «el fichero NO EXISTE»; con un `dist` viejo se
juzgaría código que ya no es. SCRUM-1933 ya lo dejó fuera por lo mismo. Compilado, pasa (17 tests, 13,5 s). El criterio no se relaja. Dos propuestas, sin construir:

1. **Las anclas a fuente (2.457 de 2.581), en el pre-push.** Un test propio que llame a `anclasCaducadas` sin las de `dist/` y
   diga cuántas deja sin mirar. El caso de anclas caducadas tarda 3,2 s él solo, así que cabe. Habría cazado el rojo de #3820; el de #3810 no.
2. **Las de `dist/`, a mano y compilando.** Quien toque `src/`: `npm run build` y después
   `node --test --test-name-pattern="tiene el ancla caducada" tests/scrum836-ancla-de-mutacion-viva.test.mjs` (3,2 s). Es lo único que ve el rojo de #3810.

El caso de #3810, reproducido en local: con `tests/scrum1905-importador-motor.test.mjs` de `86c4cc9c1` y compilando, esa orden sale 1 y
nombra scrum1905 → `dist/…/motor.js`; con el fichero de `main` devuelto, 0.

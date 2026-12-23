# SCRUM-2038 · los guards del ticket que faltaban en el pre-push (S5, 23-dic-2026)

**Medido contra:** `origin/main` = `1679e1d7add815ad196e114f395f147b54bb6505` · 2026-12-23T14:17:43Z (cabecera `Date:` de GitHub).

A9: comprobación → `tests/scrum2038-el-pre-push-mira-las-url.test.mjs`
Versión: mantenimiento
Mutaciones: catálogo → `tests/scrum2038-el-pre-push-mira-las-url.test.mjs`

**El fallo.** El ticket (11-dic) nombra cuatro guards que tumbaban PR con el pre-push en verde. Dos ya estaban dentro y nadie lo
había apuntado aquí: `scrum1480f` desde SCRUM-1933 y `scrum262` desde SCRUM-2137. Faltaban `scrum195` y `scrum414`.

## La medida del punto 1

`evidencias/SCRUM-2038/rojos-y-pre-push.mjs 2026-12-09 2026-12-23`: 353 runs de PR, 91 jobs de tanda en rojo en 75 runs, 0 sin leer.
El CI no sabe si la rama corrió el pre-push, así que se cuenta qué tumbó cada run y si el pre-push de hoy lo lleva.

| guard | runs | ramas | ¿en el pre-push? |
|---|---|---|---|
| `scrum719` | 9 | 9 | ya (SCRUM-2137) |
| `scrum836` | 8 | 8 | ya en parte: las anclas a fuente (SCRUM-2142); las de `dist/` no caben |
| `scrum976` | 8 | 6 | no: vuelve a correr `guards:entrada` entero, que ya es el paso 1 |
| `scrum262` | 5 | 5 | ya (SCRUM-2137) |
| `scrum419` | 5 | 3 | no: 16,9 s |
| `scrum775` | 4 | 4 | no: 39,5 s |
| `scrum388` | 4 | 4 | no: 14,9 s; el rojo leído (50129058829) fue un `git log` que falló en la máquina, no la rama |
| `scrum195` (url) | 2 | 1 | **entra** |
| `scrum414` | 2 | 1 | **entra** |
| `scrum274` | 2 | 2 | **entra**: 1,5 s |
| `scrum854` | 2 | 2 | **entra**: 1,9 s |

Con 2 runs hay otros doce, más caros o de una sola rama; con 1, treinta y tantos. No entran: la lista es para lo que se repite y cabe.
Los segundos son de esa pasada, con el procesador al 100 % por otras sesiones: sirven para comparar, no como coste en frío.

Los cuatro que entran cumplen el criterio de SCRUM-1933: pasan sin `dist` y sin base, con tests > 0 y 0 saltos (9, 5, 10 y 6 tests).
De `scrum195` entra solo `scrum195-url-bd-sin-fuga`; los otros tres ficheros con ese número importan `dist/` y no son de esto.
`scrum1344`, que también cayó hoy, no puede entrar: sin `dist` falla.

## En rojo, con el caso del ticket

`evidencias/SCRUM-2038/plantar-url.mjs` añade a un script un `new URL('..', import.meta.url)` sin `try` (el de #3634), corre el
pre-push entero y lo devuelve.

| | paso 2 |
|---|---|
| antes, 27 ficheros | verde: no lo ve |
| después, 31 ficheros | rojo: caen `scrum195` y `scrum414`, y dice dónde |

## El tiempo

El paso 2 solo, cuatro pasadas seguidas en orden 27 · 31 · 31 · 27 ficheros: 58,9 · 40,9 · 37,0 · 37,4 s. Los cuatro nuevos no añaden
tiempo que se distinga del ruido de la máquina, que hoy iba al 100 %. El pre-push entero dio entre 72 y 103 s en esas condiciones; en
frío, SCRUM-2137 midió 36 s con 44 ficheros. No se ha tocado ningún plazo.

| aceptación | dónde se ve |
|---|---|
| los 4 guards corren en el pre-push | `tests/scrum2038-el-pre-push-mira-las-url.test.mjs` |
| la medida del punto 1, registrada | la tabla de arriba |

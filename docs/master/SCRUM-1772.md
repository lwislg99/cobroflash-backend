# SCRUM-1772 · dos tests que caían según la forma del TMP (S5, 23-dic-2026)

**Medido contra:** `origin/main` = `b2faabfb500dbc2746e94b8d6c10d58477a32fc6` · 2026-12-23T04:40:33Z
A9: comprobación → `tests/scrum1298b-latido-arbol-de-arranque.test.mjs`, `tests/scrum1289b-reporters-como-argumentos.test.mjs`

*Error propio:* ninguno que cambie el resultado.

**El fallo.** `scrum1298b` caía con el TMP en forma corta 8.3 y `scrum1289b` con el TMP con espacio. En la máquina de Javier
el TMP es una cosa o la otra, así que ninguna tanda local pasaba los dos.

**Causa.**

- `scrum1298b`: git devuelve la ruta larga y el banco construía la corta. Es la misma carpeta con dos nombres.
- `scrum1289b`: la ruta del TAP iba sin comillas en `NODE_OPTIONS`, y node la cortaba en el espacio.

**Arreglo, sólo en los tests.** En `scrum1298b` se comparan los dos lados con `fs.realpathSync.native`, que lanza si la ruta
no existe. En `scrum1289b` la ruta va entre comillas y con `/`, igual que ya hacía `scrum1328`.

**Medido** (Windows; la misma carpeta temporal por su nombre largo con espacio y por su nombre 8.3):

| TMP | `scrum1298b` antes | después | `scrum1289b` antes | después |
|---|---|---|---|---|
| normal | 8 de 8 | 8 de 8 | 9 de 9 | 9 de 9 |
| con espacio | 8 de 8 | 8 de 8 | 7 de 9 | 9 de 9 |
| 8.3 | 6 de 8 | 8 de 8 | 9 de 9 | 9 de 9 |

**Controles, con el arreglo puesto.**

- TMP inexistente: caen los dos (3 de 8 y 7 de 9).
- El latido mide otro árbol: `scrum1298b` cae en las tres formas.
- Los reporters se quedan en `NODE_OPTIONS`, o sea TAP roto: `scrum1289b` cae en las tres formas.

Mutaciones: catálogo → tests/scrum1298b-latido-arbol-de-arranque.test.mjs
Mutaciones: catálogo → tests/scrum1289b-reporters-como-argumentos.test.mjs

**Límite.** No se ha corrido en la máquina de Javier: se han reproducido sus dos formas de TMP en la de Luis.

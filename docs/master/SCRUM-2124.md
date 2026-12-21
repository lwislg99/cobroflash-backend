# SCRUM-2124 · el test de la vista previa del importador espera a la condición, no 30 ms fijos (S3, 21-dic-2026)

**Medido contra:** `origin/main` = `00f54f227e9f2c15e0d37d4e2a9f6a5c091e9460` · 2026-12-21T21:08:08Z (cabecera `Date:` de GitHub)
A9: comprobación → `tests/scrum1294-a9-leccion-en-a10.test.mjs`

*Error propio:* el registro se escribió sin su línea «A9:»; lo paró `npm run pre-push` antes de subir.

**El fallo.** `tests/scrum2099-importador-avisos-vista-previa.test.mjs` cayó en el CI del PR #3765 (job 157043828654,
caso «③ pantalla: productos y proveedores también dicen la hoja leída») y el re-run salió en verde. El PR solo tocaba `ci.yml`.

**Causa, comprobada.** `pantalla()` disparaba `change` y esperaba `setTimeout(30)`. Si leer el xlsx tarda más, el test
mira una pantalla sin pintar. Es del test: con la espera correcta, el producto pinta lo mismo aunque el servidor tarde.

**Arreglo, solo en el test.** Espera a `#imp-recuento` con `esperarCondicion` (`tests/_espera-quieta.mjs`, SCRUM-681):
mira cada 5 ms, con un techo de 10 s, y si vence lanza «NO MEDIDO». Ninguna aserción cambia. Se espera al recuento y no
a `#imp-hoja` a propósito: van en el mismo pintado, así que una hoja que falte sigue cayendo en su aserción.

**Medido** (Windows, 8 núcleos; 9 casos en el fichero):

| qué | resultado |
|---|---|
| antes, espera bajada a 1 ms en una copia | 3 de 3 pasadas en rojo (3 casos caídos en cada una) |
| antes, 30 ms, con 32 procesos quemando CPU | 1 de 6 pasadas en rojo, y cae el MISMO caso que en el CI |
| antes, 30 ms, con el servidor de prueba a 300 ms | 4 casos en rojo |
| después, con el servidor de prueba a 300 ms | 9 de 9 |
| después, si la vista previa no llega nunca | 4 casos en rojo, con «NO MEDIDO» |
| después, 20 pasadas seguidas sin carga | 20 en verde |
| después, 20 pasadas seguidas con la carga | 20 en verde (la carga duró 150 s de los 167 s: las últimas fueron sin ella) |

Mutaciones: una vez → `docs/master/evidencias/SCRUM-2124/espera-fija-contra-condicion.mjs`

Ese guion repite las filas del servidor lento y la de «no llega nunca».

**NO cambiado.** Otros tests del importador llevan la misma espera fija de 30 ms: scrum1136, scrum1905b, scrum1927,
scrum1955, scrum1956c, scrum1956k, scrum1975 y scrum2050d. No se ha medido si caen con carga.
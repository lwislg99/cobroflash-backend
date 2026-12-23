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

## SCRUM-2124b · los otros ocho tests del importador con la misma espera fija (S3, 22-dic-2026)

**Medido contra:** `origin/main` = `3228b45bf29ee9df4af67c738578b5ec2bfbf95b` · 2026-12-21T23:32:26Z (cabecera `Date:` de GitHub)
A9: comprobación → `tests/scrum1294-a9-leccion-en-a10.test.mjs`

*Error propio:* la línea «A9:» se escribió en un formato que no existe; lo pararon los guards de entrada antes de subir.

**Arreglo, solo en los tests.** `tests/_red-en-calma.mjs` cuenta las peticiones en vuelo del doble de red, y `espera()`
espera a que no quede ninguna en vez de 30 ms. Con el techo vencido (10 s) lanza «NO MEDIDO». Ninguna aserción cambia.
Los retrasos hechos a propósito (la respuesta lenta, «mientras recalcula») siguen siendo de reloj y se llaman `pausa`.

**Medido** (Windows, 8 núcleos). Carga: 16 procesos quemando CPU y los ocho ficheros a la vez. «Lento»: el servidor de
prueba tarda 300 ms en cada respuesta.

| fichero | casos | antes, con carga: pasadas que caen | antes, lento: casos en rojo | después, lento | después, con carga |
|---|---|---|---|---|---|
| scrum1136 | 5 | 0 de 5 | 1 | 0 | 22 de 22 en verde |
| scrum1905b | 16 | 0 de 16 | 5 | 0 | 20 de 20 en verde |
| scrum1927 | 12 | 0 de 17 | 0 | 0 | 20 de 20 en verde |
| scrum1955 | 1 | 0 de 20 | 1 | 0 | 20 de 20 en verde |
| scrum1956c | 2 | 0 de 20 | 0 | 0 | 20 de 20 en verde |
| scrum1956k | 5 | 0 de 20 | 1 | 0 | 20 de 20 en verde |
| scrum1975 | 5 | 0 de 20 | 0 | 0 | 20 de 20 en verde |
| scrum2050d | 15 | 0 de 15 | 12 | 0 | 20 de 20 en verde |

- **Con carga, antes, no cayó ninguno**: esa medida no demuestra el defecto en estos ocho. El «antes» se cortó a los 8
  minutos, y por eso cuatro ficheros no llegan a 20 pasadas. Quien lo demuestra es el servidor lento, que no depende de la CPU.
- **Prevención:** scrum1927, scrum1956c y scrum1975 no caen de ninguna de las dos maneras. Solo pulsan botones, y
  `onclick()` devuelve la promesa, así que el test ya esperaba.
- scrum1136, después: 14 pasadas en la tanda común y 8 más aparte, él solo, en dos procesos con 8 quemadores cada uno.
- La espera nueva no pasa en falso: si el recálculo tarda más que el techo, los cuatro ficheros que recalculan caen con
  «NO MEDIDO» (scrum1136, 2 casos; scrum1905b, 11; scrum1956k, 3; scrum2050d, 5).

Mutaciones: una vez → `docs/master/evidencias/SCRUM-2124/red-en-calma-contra-espera-fija.mjs`

Con carga: `docs/master/evidencias/SCRUM-2124/medir-con-carga.mjs <pasadas> <quemadores> <tope en minutos> [ficheros]`.

### 23-dic · el censo de SCRUM-622 cazó una red en `medir-con-carga.mjs` (orquestador)
La línea de cada pasada decía `verde` cuando faltaba el recuento de fallos (`fail` = NaN) y el proceso salía 0:
«no lo sé» pintado como «todo bien». Ahora dice `verde` sólo si sale 0 **y** el recuento es 0; cualquier otra
cosa es `CAE`. Medido: `scrum622-desconocido-no-es-verde` 11/12 sin el cambio, 12/12 con él.

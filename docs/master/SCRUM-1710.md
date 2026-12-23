# SCRUM-1710 · un tramo que pasa del tope: sale 2, y dice el tope que se aplicó

**Medido contra:** `origin/main` = `64d9bb071a56f382475d76fdae2ca6c0b6744670` · 2026-12-23T04:24:15Z

A9: sin fallo que generalice — el arreglo es de una línea y su rojo salió a la primera.
Mutaciones: catálogo → tests/scrum1244c-tanda-entera-por-tramos.test.mjs

El ticket pedía dos cosas y **la principal ya estaba en main**: SCRUM-1244e (PR #3673, 13-dic) lee el TAP ANTES de
parar el árbol, así que lo que el runner apunta al morir ya no cuenta como caído. Aquí se vuelve a medir con la misma
población que lo cazó el 12-nov, y se arregla lo que quedaba: el texto.

| 32 tramos de un test de 20 s, 16 a la vez, tope de 3 s (Windows) | salida 2 | salida 1 | lo que dice |
|---|---|---|---|
| 12-nov, antes de 1244e (c.21800) | 26 | 6 | «no cupo en 540 s» |
| hoy, main sin este cambio | 32 | 0 | «no cupo en 540 s» |
| hoy, con este cambio | 32 | 0 | «no cupo en 3 s» |

**El texto.** `registroDelTramo` imprimía la constante `TOPE_MS` y no el tope aplicado
(`TANDA_TRAMOS_TOPE_MS`). Ahora `correrTramo` lee el tope una vez, para con él y se lo pasa al registro.

**No medido:** el arnés de carga en Linux. Allí lo que hay es el caso del CI, el mismo test.

| aceptación | dónde se ve |
|---|---|
| 1 · reproducirlo en Windows y decir la causa medida | c.21800 de SCRUM-1710 (12-nov) y `docs/master/SCRUM-1244.md`, tramo 1244e |
| 2 · sale 2 en Windows y en Linux, y el texto es el del tope aplicado | `tests/scrum1244c-tanda-entera-por-tramos.test.mjs`, caso «un tramo que pasa del tope»: verde aquí; en Linux, el check del CI |
| 3 · sin aflojar el caso | el caso exige más que antes: el número del tope, no sólo «no cupo» |

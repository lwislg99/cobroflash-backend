# SCRUM-1759 · Una entrada de registro que sólo se cita a sí misma no prueba nada

**Medido contra:** `origin/main` = `d464de9b625375aba074036a49e3d20ccd88e5d9` · 2026-12-24T01:05:26Z (cabecera `Date:` de GitHub); la rama sale de `b92d000f1`

A9: sin fallo que generalice — el defecto ya estaba descrito en SCRUM-804j; este es su otro camino, y lo caza la prueba nueva

**Qué:** en `scripts/censo-regla-42.mjs`, la entrada `docs/master/SCRUM-N.md` ya no cuenta entre los artefactos que cita la propia entrada de N. Es el otro camino del defecto B de SCRUM-804j. La entrada de OTRO ticket sí sigue contando.

**Medido:** 1.665 entradas en main; 162 se citan a sí mismas; en 3 (452, 466 y 862) esa cita era su ÚNICA prueba.

**Lo que NO pasa, contra lo que esperaba el ticket:** hoy ninguno de los tres cambia de cubo. Los tres siguen DENTRO, pero ahora por una prueba de verdad: cada uno tiene en main un test con su número (`tests/scrum452-pdf-lo-que-se-sello.test.mjs`, `tests/scrum466-el-firmante-ve-el-albaran.test.mjs`, `tests/scrum862-el-fallo-entra-en-el-denominador.test.mjs`). Cambia el motivo, no el veredicto. Sin ese test saldrían NO DECIDIBLE, y eso es lo que fija la prueba.

**Rojo primero:** con el código de antes, `SCRUM-452 sale DENTRO (entrada en main + 1/1 artefactos suyos presentes) y su única prueba es su propia entrada`.

Mutaciones: catálogo → `tests/scrum804b-el-barrido-de-la-42.test.mjs`

| aceptación (literal) | dónde se ve |
|---|---|
| ese camino tampoco cuenta la propia entrada → los 3 pasan a NO DECIDIBLE | `tests/scrum804b-el-barrido-de-la-42.test.mjs` (caso SCRUM-1759, con los tres). En main siguen DENTRO por su propio test, como se explica arriba |
| Con rojo-primero (los 3 casos) | el mismo caso |
| mutación en el catálogo de 804b | `MUTACIONES_QUE_ME_TUMBAN` del mismo fichero |
| el registro declarando los 3 que cambian | este fichero |

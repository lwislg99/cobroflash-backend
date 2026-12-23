# SCRUM-1748 — «Emitir albarán» pregunta antes de emitir

**Puesto:** S4 · **Rama:** `scrum-1748-confirmar-emitir-albaran` · 23-dic-2026
**Skill UI:** cargada
**Medido contra:** `origin/main` = `8d144732eb462ceca2de6dfb582d52f26e20385e` · 2026-12-23T15:29:12Z (cabecera `Date:` de `gh api -i zen`)
A9: comprobación → `tests/scrum1748-confirmar-antes-de-emitir.test.mjs`
Mutaciones: catálogo → `tests/scrum1748-confirmar-antes-de-emitir.test.mjs`

Decisión c.22021: confirmación en línea, con el patrón de SCRUM-993 y sin modal. Aquí va solo «Emitir albarán»;
«Marcar terminado», la otra mitad del título del ticket, no se toca. `src/` no se toca.

## Lo que cambia

- En la ficha del albarán («Emitir») y en la del trabajo («Emitir albarán») el primer toque ya no emite: abre la
  pregunta en la página. «Emitir albarán» emite; «Cancelar» lo deja como estaba.
- Lo que emite es la misma llamada de antes, `POST /admin/albaranes/:id/emitir`, sin cuerpo.
- La caja es la de `confirmarEnvio.js` (SCRUM-1907b). Su pintado pasa a `preguntarJuntoA`, que usan las dos preguntas:
  la de enviar, con sus textos y sus marcas de siempre, y la nueva `confirmarEmision`.
- Si la pieza no está cargada, no se emite.

Los otros dos caminos que emiten ya tenían un paso previo y siguen igual: «Entregar y enviar a firmar» (SCRUM-993) y
«Firmar aquí mismo» (SCRUM-1991).

## Medido en navegador

`scripts/capturas-emitir-albaran.mjs`: servidor local y datos inventados. Ocho capturas en
`docs/master/evidencias/SCRUM-1748/`, tomadas después de un toque en «Emitir».

| | antes (390 y 1280) | después, 390 | después, 1280 |
|---|---|---|---|
| llamadas a `/emitir` con un toque | 1 | 0 | 0 |
| caja, ficha del albarán | no hay | 366 × 115 | 984 × 86 |
| caja, ficha del trabajo | no hay | 366 × 115 | 480 × 86 |
| alto de los dos botones | — | 44 px | 36 px, el de toda `.btn-primary` en escritorio |
| desborde horizontal | no | no | no |

## Aceptación

| aceptación | dónde se ve |
|---|---|
| en la ficha del albarán, un toque no emite; «Cancelar» = 0 llamadas; «Emitir albarán» = 1 | caso 1 de `tests/scrum1748-confirmar-antes-de-emitir.test.mjs` |
| en la ficha del trabajo, lo mismo | caso 2 del mismo test |
| visto en yaqu.app | NO HECHO → QA de S3 tras el despliegue, sin emitir ningún albarán en +qa |

# SCRUM-2164 — El recuadro del concepto se cierra al salir y no se vuelve a abrir

**Puesto:** S4 · **Rama:** `scrum-2164-recuadro-del-concepto` · 23-dic-2026
**Skill UI:** cargada
**Medido contra:** `origin/main` = `90400b0568cf3db390039fd3dfb9204860096a3c` · 2026-12-23T16:23:15Z
A9: comprobación → `tests/scrum2164-el-recuadro-del-concepto-se-cierra.test.mjs`
Mutaciones: catálogo → `tests/scrum2164-el-recuadro-del-concepto-se-cierra.test.mjs`

## Causa, medida

Salir de Concepto cerraba el recuadro a los 120 ms, pero la búsqueda pendiente (150 ms de espera más lo que tarde la red)
seguía viva y, al contestar, lo volvía a abrir encima de Cantidad y Precio. Si contesta antes de salir, se cierra bien: por
eso no pasaba siempre. Segundo defecto de la misma causa: una búsqueda vieja que contesta tarde pintaba encima de la nueva.

## Lo que cambia

En `public/dashboard/js/quotesView.js` (`attachProductAutocomplete`, la única pieza, para el presupuesto y para «Nueva
factura») solo pinta la búsqueda vigente. Salir del campo o cambiar el texto la caducan. Ningún texto nuevo.

## Medido en navegador

`scripts/capturas-recuadro-del-concepto.mjs`, con datos inventados y servidor local. Recuadros a la vista 1,2 s después de
salir con el tabulador, igual en presupuesto y en factura, a 390 y a 1280:

| la búsqueda contesta | antes | después |
|---|---|---|
| antes de salir | 0 | 0 |
| después de salir (400 ms) | 1, «Sin resultados» | 0 |

Elegir un producto del recuadro: 8 de 8 escenas (dedo y teclado a 390, ratón y teclado a 1280), con su concepto y su
precio puestos. Capturas en `docs/master/evidencias/SCRUM-2164/`.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Prueba en rojo primero, con la búsqueda contestando antes y después de salir del campo | `tests/scrum2164-el-recuadro-del-concepto-se-cierra.test.mjs`: sin el arreglo caen 4 de 5; el caso «antes de salir» ya pasaba |
| Al salir se cierra y no se vuelve a abrir, a 390 y a 1280, en presupuesto y en factura | los dos primeros casos del test y las capturas «despues» |
| Elegir con el ratón, el dedo y el teclado sigue funcionando | las 8 escenas de elegir del guion |
| Sin textos nuevos | el diff |
| Visto en yaqu.app | NO HECHO → QA de S3 tras el despliegue |

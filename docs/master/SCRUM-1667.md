# SCRUM-1667 · «Firma aquí» se lee y «Borrar» se toca, en el parte y en el presupuesto (S1, 23-dic-2026)

**Medido contra:** `origin/main` = `d752694bd228e7e35a126a4b99bd0e72013cea13` · 2026-12-23T03:52:48Z
A9: sin fallo que generalice — el desborde a 1280 que metían las cabeceras nuevas lo cazó el banco antes de comitear.
Mutaciones: catálogo → `tests/scrum1667-pagina-de-firma-legible.test.mjs`

**El fallo.** En la página pública de firma del parte, la pista del lienzo daba 1,44:1 contra su fondo y «Borrar» medía 29 px.

**Arreglo.** La pista pasa a `#3f4a45`, un color que la hoja ya usaba: 8,66:1. «Borrar» lleva `min-height:44px`. Ningún texto cambia.
De paso: la página de firma del PRESUPUESTO (`quoteDecisionEstilo.ts`) tenía el mismo lienzo con los mismos dos valores; mismo arreglo.

**Medido** en navegador, con la ruta real de `dist` y la Inter de `public/`, a 320, 360, 390 y 1280, con y sin precios:
`docs/master/evidencias/SCRUM-1667/medir-pagina-de-firma.mjs` (`antes.txt`: 8 de 8 casos mal; `despues.txt`: 0 de 8).
La página del presupuesto NO se ha medido en navegador: solo sus declaraciones CSS, en el test. En yaqu.app, sin mirar todavía.

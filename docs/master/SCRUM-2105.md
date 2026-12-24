# SCRUM-2105 · «Hecho con YaQu» al pie de la página del presupuesto, y su origen se cuenta

**Medido contra:** `origin/main` = `1223511b4719bef0e345ec744604ab5d352cf972` · 2026-12-24T02:10:20Z

A9: sin fallo que generalice — la primera versión ponía el pie también en el aviso de versión antigua; lo cazó SCRUM-1302p.
Mutaciones: catálogo → `tests/scrum2105-hecho-con-yaqu-en-el-presupuesto.test.mjs`

**Skill UI:** cargada · yaqu-premium-ui, antes de escribir el pie; de `DESIGN.md`, los colores «Cuerpo» y «Apagado».

**Decisión del fundador:** SCRUM-1656 c.24552 (2026-12-24T01:05:10Z, «todo lo que recomiendes tu»).

**El pie.** El texto es el del portal del cliente (`customerPortal.routes.ts`) y el del perfil público: ninguno nuevo. Va
fuera de la tarjeta, porque al firmar la tarjeta se vacía. Enlaza a la portada con `?src=presupuesto`. No sale al
imprimir. Mismo tamaño que en el portal (12 px, centrado); el gris no es el mismo: `#6b756f` sobre este fondo se queda en
4,44 de contraste y AA pide 4,5, así que lleva el del texto de la página, `#3f4a45`.

**Dónde no va:** en el aviso «hay una versión más nueva». SCRUM-1302p exige que esa cara no lleve ningún enlace, y se respeta.

**Que se cuente.** El alta (`altaNavegador.ts`) solo guardaba `src` si valía `profile` o `qr`. Ahora también `presupuesto`.
Con eso basta: la portada ya pasa `src` a los enlaces del registro (`atribucion.js`), el servidor guarda el texto que
llega en `merchants.acquisition_source` y el embudo agrupa por él. Ni base de datos ni máster: la frase del máster que
nombra `{profile,qr}` describe la página pública `/p/:slug`, que no cambia. Lo que se cuenta son ALTAS, no pulsaciones: y
si quien llega se va y vuelve otro día escribiendo la dirección, no se le atribuye (SCRUM-336).

| aceptación | dónde se ve |
|---|---|
| el pie, una vez, detrás de los botones y fuera de la tarjeta | `tests/scrum2105-hecho-con-yaqu-en-el-presupuesto.test.mjs`, por la ruta real |
| no tapa aceptar ni rechazar | medido con navegador a 390 y 1280, para firmar y ya aceptado: 0 solapes, 0 desbordes |
| no se imprime | el mismo test, y el navegador en modo impresión |
| el alta manda `source: presupuesto` y sigue ignorando un valor cualquiera | el mismo test, ejecutando el guion servido |

**No hecho:** no se ha visto en yaqu.app ni se ha hecho un alta de punta a punta. Las capturas las mira el fundador antes de que suba.

**El sí de Luis para subirlo**, vistas las dos capturas (para firmar y ya aceptado, a 390): «sube el hecho con YaQu»,
2026-12-24T03:05:36Z, transcripción `ed676fd1-feb4-4658-bda2-01f4bf9fb3fc.jsonl`, uuid
`74e8284c-ecf8-4d2d-a20c-ff8a2031ea18`, origen humano.

**Al subirlo (S4):** sobre `origin/main` = `383028ec262e5a3cf84cdc84f67c284540b1fe92`. Desde la primera medida, `main` no ha tocado los tres ficheros de
`src/` de este cambio, así que se ve lo mismo que en las capturas.

# SCRUM-1757 · el filtro de técnico de Trabajos cabe en su barra a 320 (ya cabía: se le pone candado)

**Medido contra:** `origin/main` = `13b8c10dd841b4f96b542567003c475088c9d1c1` · 2026-12-23T07:41:03Z

A9: comprobación → `scripts/guard-lista-trabajos-917.mjs`
Mutaciones: catálogo → `scripts/guard-lista-trabajos-917.mjs`

**El defecto ya no ocurre.** El ticket decía que a 320 px «Todos los técnicos» llegaba a x=357. Hoy, en el banco y en
yaqu.app (`/version` = el SHA de arriba, cuenta +qa), el desplegable acaba en 295,0, donde acaba el interior de la barra.

**Qué lo arregló.** `296b023c2` (SCRUM-1725e, 18-nov-2026 16:45), el mismo día en que se midió el ticket: el buscador y
el desplegable se reparten el renglón (`flex: 1 1 0; min-width: 0`). Quitando esa regla vuelve a salirse, 111,8 px a 320
y 41,8 px a 390. No son los 37 px del ticket: la barra ha cambiado desde entonces.

**Qué se añade.** Nadie lo vigilaba: la página no desborda, así que «sin scroll horizontal» no lo veía. El guard de la
lista mide ahora (G.4) cada pieza de la barra contra su borde interior a 320, 390 y 1280, con un control sembrado de
2.000 px. No cambia ni una línea de `public/`.

| ancho | la barra acaba en | el desplegable acaba en (yaqu.app) |
|---|---|---|
| 320 | 295,0 | 295,0 |
| 390 | 365,0 | 365,0 |
| 1280 | 1241,0 | 844,8 |

| aceptación (del ticket) | dónde se ve |
|---|---|
| a 320 el desplegable no se sale de su caja | yaqu.app, Trabajos, a 320; `docs/master/evidencias/SCRUM-1757/medir-en-vivo.mjs` |
| regla acotada, rojo primero | la regla es de SCRUM-1725e; el rojo se ve quitándola: es la mutación que declara `scripts/guard-lista-trabajos-917.mjs` |
| a 390 y más nada cambia | esta rama no toca `public/` |

**Lo que queda dicho.** A 320 el desplegable cabe, pero su texto se corta: se lee «Todos…». Darle el renglón entero es
un cambio de diseño y no se ha hecho.

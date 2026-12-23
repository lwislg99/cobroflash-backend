# SCRUM-2149 · Las dos webs públicas con el aspecto elegido

**Medido contra:** `origin/main` = `4994560448ec537de7f030f1c8926982f4770553` · 2026-12-23T20:23:27Z

23-dic-2026 · S2 · superficie pública, con GO escrito del fundador.

## GO del fundador

«publica las webs», escrito por él en la ventana del orquestador: 2026-12-23T20:37:37.167Z, transcripción
`ed676fd1-feb4-4658-bda2-01f4bf9fb3fc.jsonl`, uuid `1881641f-58c8-4e1a-8a98-c4ed4fcf7413` (leído en su origen por la S2).
Contesta a la tarjeta `webs-publicar-2149` (contenido, según el orquestador): la portada y la consultoría tal como salen en las
capturas, la letra Archivo, el apunte en `DESIGN.md`, los tres rótulos que se van («El enfoque», «Al final del cable», «Desde el
primer día») y la carga de la portada de 1,1 a 1,8 s. Lo que vio es `6bde36af243152f4974c2b73926e5ba1e9bd1baf`; al traer `main`,
el cambio de `public/` es el mismo (mismo `git patch-id`, `fb066a8c79d7`).

## Qué se eligió

**Skill UI:** cargada

A9: sin fallo que generalice — los rojos del camino eran censos de textos de la portada, puestos al día con su firma.

El fundador eligió el cerebro, descartó la casa y pidió que vuelva la pantalla negra de entrada (eventos.log 777, lo pasó el
orquestador). Las 10 frases están firmadas por él («Sí, las 10», eventos.log 770 y 771): fue firma del contenido, y el
permiso para publicar es el GO de arriba.

## Qué cambia en `public/`

| fichero | qué |
|---|---|
| `consultoria/index.html` | frases 1 a 7, fuera los rótulos de sección, dos hojas nuevas |
| `consultoria/consultoria.js` | la entrada con brillo bajo y su tope, el sitio de cada holograma, las cifras salen puestas |
| `consultoria/particulas.js` | los puntos, en el verde de YaQu |
| `consultoria/consultoria.css` | el verde |
| `consultoria/aspecto.css` | NUEVO: el sitio de los hologramas y de los titulares |
| `webs-publicas.css` | NUEVO: titulares en Archivo, rótulos sin mayúsculas (las dos webs) |
| `index.html` | frases 8 a 10 y la hoja nueva |
| `landing.css`, `portada.js` | el verde |
| `fonts/archivo-latin.woff2`, `fonts/archivo-OFL.txt` | NUEVOS: la fuente (36 KB) y su licencia |

## La entrada

- Negro, el cerebro se completa en el centro con el brillo bajo del aspecto A, sin resplandor ni destello. Al abrirse la página
  se desliza a su sitio en 0,9 s.
- `prefers-reduced-motion`: no hay entrada.
- No tapa la página si algo falla: 11 casos a 390 y 1280, los 22 bien (`banco.mjs fallos`).

| caso | página a la vista, 390 / 1280 |
|---|---|
| normal | 6,6 s / 6,5 s |
| Saltar o Escape | en cuanto se pulsa |
| sin WebGL · el motor o el guion no llegan · movimiento reducido · con ancla | menos de 0,2 s, sin entrada |
| el pintado lanza un error | 0,6 s / 0,8 s |
| la animación no corre | 5,1 s / 5,2 s |
| la imagen del cerebro no llega nunca | 7,8 s / 7,9 s |

El tope absoluto de 9 s es la última red: en ninguno de estos casos hizo falta, porque antes saltó otra.

## Peso y carga

Móvil de 390, 4G lenta (1,6 Mb/s, 150 ms) y procesador cuatro veces más lento; mediana de 3; comprimido con gzip
(`banco.mjs carga`). Servidor local: sirve para comparar, no es la cifra de yaqu.app.

| web | | peso | primer pintado | pintado mayor | carga |
|---|---|---|---|---|---|
| consultoría | antes | 187 KB | 1.084 ms | 1.084 ms | 2.048 ms |
| | después | 223 KB | 1.016 ms | 1.016 ms | 2.165 ms |
| portada | antes | 110 KB | 1.220 ms | 1.220 ms | 1.130 ms |
| | después | 146 KB | 1.292 ms | 1.292 ms | 1.840 ms |

Los 36 KB de más son la fuente. No retrasa lo que se ve: el texto sale con Inter y cambia al llegar.

## El salto al llegar la letra (rojo del primer CI)

El CI de #3887 cayó en `guard:cls-barra-anuncio`: la portada saltaba 0,144 a 360 px y 0,158 a 390 (límite 0,1). No se había
corrido ese guard en local antes de empujar. Causa probada: si Archivo no llega, el salto a esos anchos es 0. Mientras llegaba,
el titular salía con una letra más ancha y ocupaba más alto. Se añade en `public/webs-publicas.css` una letra de reserva con las
medidas de Archivo, como la que ya tiene Inter (SCRUM-1570c). El titular final mide lo mismo y no cambia ningún texto.

Salto (CLS) con Archivo retrasada 1,5 s, en las dos páginas que la usan:

| página | ancho | antes | sin Archivo | después |
|---|---|---|---|---|
| portada | 360 | 0,1442 | 0,0000 | 0,0030 |
| portada | 390 | 0,1577 | 0,0000 | 0,0037 |
| portada | 1280 | 0,0371 | 0,0217 | 0,0253 |
| consultoría | 360 | 0,0000 | 0,0000 | 0,0000 |
| consultoría | 390 | 0,0045 | 0,0000 | 0,0000 |
| consultoría | 1280 | 0,0060 | 0,0035 | 0,0016 |

Medido en Windows, con Arial de reserva. La de DejaVu (Linux) sale de la proporción de SCRUM-1570c y no se ha medido aquí.

## Censos de la portada que se movieron con las frases firmadas

- `gremios/h2#1`: la aprobación vieja pasa a `SUPERADAS` y entra la nueva con su firma.
- `todo/h2#1`: el titular ya no dice «Seis». El censo de afirmaciones baja de 21 a 20 y lo explica; los seis apartados se siguen
  contando. Su prueba comprueba ahora que, si vuelve a llevar cifra, sale sin declarar.

## Para verlo y repetirlo

`docs/borradores/scrum-2149-webs/banco.mjs` (`fotos`, `fallos`, `carga`). La sección nueva de `DESIGN.md` es «Webs públicas». La prueba de los dos aspectos, casa incluida, está en `7eca07b87`.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Aspecto A con la entrada de antes, en verde de YaQu y con el brillo bajo | las capturas y `public/consultoria/consultoria.js` |
| Si la animación falla, la página se ve; respeta `prefers-reduced-motion` | `banco.mjs fallos`, 22 de 22 |
| Visto en yaqu.app | NO HECHO → sesion-3, cuando se sirva |

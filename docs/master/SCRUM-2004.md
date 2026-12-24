# SCRUM-2004 · Vigilantes de la página de consultoría (S3)

**Medido contra:** `origin/main` = `32b42b80d796957cbc8ac5ec67f6a6f848d14524` · 2026-12-24T02:39:59Z
**Estado: A MEDIAS, en local y sin empujar.** Rama `scrum-2004-guards-consultoria-hoy`. Sustituye a la del 10-dic
(`scrum-2004-guards-consultoria` @ 2b8b51420), que vigilaba la v1 y no se borra.
A9: comprobación → `scripts/guard-consultoria-sin-movimiento.mjs`
(Daba por vacíos dos lienzos decorativos: miraba `aria-hidden` en el propio lienzo y no en el bloque que lo contiene.)

## Qué cambia respecto a la rama vieja

- **La copia firmada** es la página entera (HTML, JS y CSS) de `870a435d0`, el commit del GO del fundador (SCRUM-2149).
  Parte del texto lo pintan `casos.js` y `consultoria.js`, así que comparar solo `index.html` no bastaba.
- **Los topes** son los firmados en c.23341: 400 KB en total y 250 KB de escena. La escena de hoy es `particulas.js` y la
  imagen del cerebro; si ningún fichero casa con ella, el guard dice «no supe medir» en vez de dar 0.
- **Ningún tercero declarado:** la página ya no pide nada fuera.
- **El contraste** usa el medidor de `guard-contraste.mjs`, leído de ese fichero y sin moverlo (`scrum2084` exige que siga allí).

## Medido hoy (en la máquina de Luis)

| guard | salida | segundos | qué dice |
|---|---|---|---|
| texto | 0 | 95 | 415 bloques y 20 atributos, todos firmados |
| pantalla | **1** | 93 | a 390 px, `a.erp-nombre` «YaQu ERP» recibe el toque en 43,6 px y el mínimo es 44. Lo demás, bien |
| sin-movimiento | ver abajo | 103 | 4 rojos que eran del guard (los lienzos decorativos) |
| peso | 0 | 55 | 223,5 KB a 390 y 328,1 KB a 1440; escena 70,6 y 175,3 KB |

**sin-movimiento, corregido y vuelto a correr:** salida 0 en 74 s.

## Visto en rojo sobre la página de hoy (24-dic-2026)

Las 18 mutaciones viven en `MUTACIONES_QUE_ME_TUMBAN` de cada guard (el catálogo del meta-guard); las corre sobre una copia
`docs/master/evidencias/SCRUM-2004/mutar.mjs`. Las cuatro bases, verdes (la de `pantalla`, con la cura de «YaQu ERP»).

| guard | caen | viven |
|---|---|---|
| texto | 7 de 8 | el botón de una demo que cambia al ACABAR la demo («Leer otra vez»): el guard lee antes de que salga |
| pantalla | 3 de 3 | — |
| sin-movimiento | 3 de 4 | un lienzo vacío y transparente: sale verde. Causa no medida; sospecha, que la foto coge el fondo de detrás |
| peso | 3 de 3 | — |

**Un hueco cerrado aquí:** el guard de texto rellenaba el contacto con «Prueba», la página lo rechazaba y nunca se leían los avisos
de «recibido» y «no entregado». Cambiados, salían en verde. Ahora se envía dos veces, y si ningún envío llega, dice «no supe medir».

## Falta para poder subirlo

1. **Las dos mutaciones que viven.** Se arregla el guard; no se quitan del catálogo.
2. **La página:** «YaQu ERP» a 44 px en móvil. Es de S2; el guard no se relaja (regla 41). Después se quita la cura de `mutar.mjs`.
3. **Dónde corren:** propuesta en SCRUM-2004 c.24631 (job aparte, y el coste del meta-guard). `ci.yml` es de la S5 y va antes que esta rama.
4. `npm run pre-push` entero: dio 3 rojos (scrum1480f, 195 y 414), arreglados y verdes sueltos; el comando completo NO se ha repetido.
   `guards:entrada` salió verde antes de ese arreglo.

**Otro límite del guard de texto:** no se mira `/consultoria/qa-autonomo/`.
# SCRUM-2004 · Vigilantes de la página de consultoría

## SCRUM-2004b · «YaQu ERP» recibe el toque en 44 px o más · rama `scrum-2004b-toque-yaqu-erp`

**Medido contra:** `origin/main` = `6eb2e05e91960d6db7714f80c53b55693961e0af` · 2026-12-24T04:16:00Z

Versión: 5.0

A9: sin fallo que generalice — el alto de un enlace en línea es su letra más su relleno, y la letra encoge con el ancho; lo vigila ahora una prueba que mide el toque en navegador

**Skill UI:** cargada (`yaqu-premium-ui`).

**Superficie pública:** commit LOCAL, sin empujar. Lo sube Luis.

### Qué cambia

`public/consultoria/consultoria.css`, `.erp-nombre`: `padding-block` de 4 a 5 px. Ni texto, ni color, ni letra. El anillo de foco del teclado, que rodea la caja, queda 1 px más alto por arriba y por abajo.

| ancho | toque antes | toque después | alto del titular |
|---|---|---|---|
| 360 | 43,7 | 45,7 | 97,9, igual |
| 390 | 43,8 | 45,8 | 97,9, igual |
| 1440 | 77,5 | 79,5 | 195,8, igual |

Las capturas de antes y después (900 px de alto, enlace centrado, sin movimiento) son el mismo fichero byte a byte a los tres anchos.

### Aceptación → dónde se ve

| aceptación | dónde se ve |
|---|---|
| 44 px o más a 360, 390 y 1440 | `tests/scrum2004b-toque-yaqu-erp.test.mjs`, caso b): rojo con el CSS de `main` (43,7 y 43,8), verde con el cambio |
| sin cambiar texto ni aspecto | mismo fichero, caso c), y las capturas |
| servido en yaqu.app | NO HECHO → lo sube Luis |

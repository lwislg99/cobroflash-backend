# SCRUM-2004 · Vigilantes de la página de consultoría (S3)

**Medido contra:** `origin/main` = `30528cce9724cdf48442ffbec9b6276f0ecb4f75` · 2026-12-24T04:50:46Z
**Permiso del fundador para subirlo:** «sí a las siete: la consultoría con sus vigilantes, las tres huellas de Hacienda en pruebas, el
libro y el parte, los dos textos, el recuento del importador, la hora del albarán y el total del correo, con sus pruebas» (24-dic-2026
12:34:17Z, uuid `5ed139b9-4bdb-43dc-bee2-339d51bf9b49`, registro en SCRUM-1656 c.24898).
Rama `scrum-2004-guards-consultoria-24dic` (S5, sobre `ab8ef20ce` de S3). Sustituye a la del 10-dic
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

## Medido (en la máquina de Luis, 24-dic-2026)

| guard | salida | mutaciones que lo tumban |
|---|---|---|
| texto: 665 bloques y 30 atributos, 106 botones pulsados | 0 | 8 de 8 |
| pantalla, con el arreglo de SCRUM-2004b | 0 | 3 de 3 |
| sin-movimiento | 0 | 4 de 4 |
| peso: 223,5 KB a 390 y 328,1 KB a 1440 | 0 | 3 de 3 |

Las de sin-movimiento y peso se corrieron antes de juntar SCRUM-2004b, que solo cambia una línea de CSS.

## Los dos huecos que vivían, y su causa

- **El botón que cambia al acabar una demo.** No era leer pronto: el guard contaba los botones una vez, y los de cada demo nacen
  al abrir su pestaña. Leía 415 bloques. Ahora los busca tras cada clic y deja el menú para el final. Si ve un botón y se queda
  sin pulsarlo, dice «no supe medir».
- **El lienzo vacío.** La foto cogía el fondo de detrás. Ahora se hace otra sin el lienzo: si no cambia nada, está vacío.
- Uno cerrado antes por S3: el formulario se rellenaba con un contacto que la página rechazaba. Ahora se envía dos veces.

## Dónde corren, y por qué no en el catálogo común

- `.github/workflows/consultoria.yml`: un trozo por guard, techo de 15 min, solo si cambia la web de consultoría o lo que la vigila.
  **No es obligatorio** hasta medir cuánto tarda en GitHub (c.24651). No va en `ci.yml`: `scrum1643` exige que allí los
  informativos sean dos, y uno que no lo fuera pondría en rojo el run entero.
- **Excepción a SCRUM-1387, decidida por el orquestador el 24-dic-2026.** Las 18 mutaciones viven en `scripts/_mutaciones-consultoria.mjs`
  y no en el catálogo del meta-guard, que las correría en TODOS los PR: 22 pasadas de navegador de más de un minuto. `meta-guard-mutaciones.mjs` no se toca.
- A cambio, la suite normal exige tres cosas: que el workflow llame a los cuatro guards y a todas las mutaciones, que no falte
  ninguna, y que la lista sea cerrada, con los cuatro y nadie más.

Mutaciones: catálogo → `tests/scrum2004-vigilantes-de-consultoria.test.mjs`

**Sin mirar:** `/consultoria/qa-autonomo/`, y cuánto tarda el workflow en GitHub.

## SCRUM-2004b · «YaQu ERP» recibe el toque en 44 px o más · rama `scrum-2004b-toque-yaqu-erp`

**Medido contra:** `origin/main` = `6eb2e05e91960d6db7714f80c53b55693961e0af` · 2026-12-24T04:16:00Z

Versión: 5.0

A9: sin fallo que generalice — el alto de un enlace en línea es su letra más su relleno, y la letra encoge con el ancho; lo vigila ahora una prueba que mide el toque en navegador

**Skill UI:** cargada (`yaqu-premium-ui`).

**Superficie pública:** con el permiso del fundador citado arriba («sí a las siete: la consultoría con sus vigilantes…», 24-dic-2026
12:34:17Z, uuid `5ed139b9-4bdb-43dc-bee2-339d51bf9b49`).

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
| servido en yaqu.app | NO HECHO → pendiente hasta que se compruebe |

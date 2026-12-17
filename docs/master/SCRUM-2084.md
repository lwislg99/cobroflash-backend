# SCRUM-2084 · `guard:contraste` mide con la página en reposo, no a los 600 ms (S5) · rama `scrum-2084-contraste-espera-por-estado`

**Medido contra:** `origin/main` = `a9e266a98d79fdb634f47859e7010f4761fc1f0f` · 2026-12-17T17:24:34Z (cabecera `Date:` de GitHub).

> S5 (relevo), 17-dic-2026. Encargo del orquestador de Luis del mismo día. El rojo lo dio el PR #3729.

A9: comprobación → `tests/scrum2084-contraste-mide-en-reposo.test.mjs`

Mi primera cura quitaba el rojo falso y, sin avisar, dejaba de medir 15 textos. Lo cazó comparar los conjuntos
de nodos (A3, «compara CONJUNTOS, no cuentas»); el caso «lo que sólo se ve al bajar» lo impide desde ahora.

## El defecto

`guard-contraste.mjs` esperaba 600 ms fijos y medía. Las cifras de `/consultoria` pasan de blanco a
`transparent` con una transición de 700 ms (`consultoria.css:323` y `:426`) y vuelven al blanco unos 4 s
después. Con la intro (hay WebGL) eso empieza hacia los 6 s y no coincide con la medida. Sin WebGL empieza al
cargar, y los 600 ms caen dentro del fundido o justo después, según lo cargada que vaya la máquina:

- dentro: rojo falso (`rgba(247, 248, 248, 0.004)`, ratio 1,01);
- justo después: la cifra ya es transparente, no se mide y el guard sale verde **sin haberla mirado**.

## El arreglo, sólo en el instrumento

`scripts/_medir-en-reposo.mjs` (nuevo). Dentro de la página: la recorre entera y vuelve arriba, espera 600 ms
**seguidos** sin ninguna animación finita en marcha y mide en esa misma tarea. Las animaciones infinitas y las
ligadas al scroll no se esperan: no terminan. Si en 20 s no hay reposo, lanza, y el guard lo cuenta como
**ciego** (salida 2), no como verde. Si la página redirige mientras tanto (las dos del panel sin sesión), se
empieza de nuevo en la de destino.

El recorrido hace falta: los bloques que se revelan al bajar están en opacidad 0 mientras nadie baja. A los
600 ms se medían por casualidad, a medio apagar; en reposo y sin recorrer se perdían 15 textos.

No cambian ni los umbrales, ni `CONOCIDOS`, ni las páginas, ni nada de `public/`.

## Lo medido

`/consultoria` sin WebGL, en la máquina de Luis. Con la CPU frenada ×6 para imitar un runner cargado:

| lectura | cargas en rojo falso | ciegas |
|---|---|---|
| 600 ms fijos (antes) | 14 de 20 | 0 |
| en reposo (ahora) | 0 de 20 | 0 |

Sin frenar, 600 ms fijos: 0 de 20 en rojo, y las cifras en su valor final **nunca** medidas (0 de 20).

Textos medidos en las páginas, antes → ahora: ninguno perdido. `/consultoria` sin WebGL, 227 → 230 (entran las
tres cifras, en blanco); con WebGL, 233 → 233. El guard entero, sin cambios en `public/`: sale 0 antes y ahora,
con la salida idéntica (803 nodos, 11 páginas de 11). Tarda 23 s en la máquina de Luis.

**Un fallo mío que cazó el CI** (PR #3733, run 50119649548): `/dashboard/products.html` salió ciega. Encadena dos
redirecciones hasta el login, cada una puede tumbar dos lecturas seguidas, y yo contaba cuatro intentos: en una
máquina lenta se agotaban. Ahora manda el mismo tope de tiempo, no un cupo. Las dos páginas del panel, con la CPU
normal, ×6 y ×12: 60 de 60 cargas medidas.
**Control positivo**, con el guard entero sobre una copia fuera del árbol: las cifras puestas en
`rgb(60, 60, 60)` → salida 1, «ratio 1.79 (umbral 3) rgb(60, 60, 60) sobre rgb(10,10,12)».

## Tests

`tests/scrum2084-contraste-mide-en-reposo.test.mjs`, 7 casos. Seis usan el medidor real del guard: el rojo falso a
mitad del fundido y su cura, el control positivo (texto flojo de verdad, también si entra con un fundido), lo
que se revela al bajar, la redirección, lo infinito y lo que no para, y el cableado. El séptimo usa páginas fabricadas y corre sin navegador: lo pidió
`scrum846c`, que cayó en el CI del PR #3733 (el `pre-push` no lo corre).

Mutaciones: catálogo → `tests/scrum2084-contraste-mide-en-reposo.test.mjs`

Las 4 corridas: las 4 caen en el caso que declaran.

## Lo que NO cubre

Un color que cambie un `requestAnimationFrame` a mano, sin transición, no figura en `getAnimations()` y no se
espera. Los otros guards de navegador que esperan por reloj no se han mirado: no iban en el encargo.

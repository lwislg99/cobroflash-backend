# SCRUM-2093 · YaQu IA 1.6: probar lo barato antes de entrenar, en el importador de clientes (S1) · rama `scrum-2093-ia-formato-y-ejemplos`

**Medido contra:** `origin/main` = `d02be33e594c12560b3a4e08369986e08dffdb58` · 2026-12-17T21:25:16Z (hora de GitHub)

Versión: Tu IA (SCRUM-1936). Hija de SCRUM-2052.

A9: sin fallo que generalice — un control mío imprimía «0» escrito a mano en vez de contar; lo cazó su propia celda sembrada, que dio 4 donde tenía que dar 1.

Solo medir. No cambia el motor ni el registro del cerebro, y D3 sigue en «ninguno». Modelos locales ya instalados, ejemplos inventados
y ningún dato de clientes ni del merchant 47. Las filas de H6 no se han abierto: solo salen sumas.

## En corto

1. **Ninguna variante llega al 98 %, así que no se construye nada.** La mejor en el examen ciego H6 da 281 de 328 (85,7 %).
2. **El modelo sí ayuda donde el examen le deja.** En H6, Qwen sube la nota de 168 a 281 de 328 (del 51,2 % al 85,7 %).
3. **Eso ya es el máximo con el motor de hoy.** Un modelo perfecto, que conociera la solución, sacaría lo mismo: 281.
4. **En H4a y H4b, lo que mira el umbral, nadie puede subir de 155 de 176.** Ni un modelo perfecto. Ese umbral no se puede
   alcanzar enseñando al modelo.
5. **El formato fijo ya estaba puesto** cuando se selló el 88,1 %. No añade puntos frente a no tenerlo.
6. **Los ejemplos empeoran a Qwen en H6** (de 281 a 274, y a 271 junto con el formato). A Llama la mejoran, sin alcanzar a Qwen.
7. **El tope lo pone una regla del motor:** «el campo ya lo llena otra columna de título reconocido». Quitarla subiría a Qwen
   de 281 a 299 en H6, sin perder nada en el repo, pero a Llama le costaría 42 puntos allí.

## Las cuatro variantes

Puntos aceptando todas las sugerencias del modelo, que es la métrica del umbral. Primer intento.

| modelo | variante | los 17 del repo | H4a+H4b (umbral) | H6 ciego |
|---|---|---|---|---|
| **sin modelo** | — | 735/840 (87,5 %) | 155/176 (88,1 %) | 168/328 (51,2 %) |
| Qwen 2.5 7B | ni formato ni ejemplos | 760/840 (90,5 %) | 155/176 (88,1 %) | **281/328 (85,7 %)** |
| Qwen 2.5 7B | (a) formato fijo, lo que ya había | 760/840 (90,5 %) | 155/176 (88,1 %) | **281/328 (85,7 %)** |
| Qwen 2.5 7B | (b) ejemplos | 760/840 (90,5 %) | 155/176 (88,1 %) | 274/328 (83,5 %) |
| Qwen 2.5 7B | (c) las dos | 760/840 (90,5 %) | 155/176 (88,1 %) | 271/328 (82,6 %) |
| Llama 3.1 8B | ni formato ni ejemplos | 760/840 (90,5 %) | 155/176 (88,1 %) | 225/328 (68,6 %) |
| Llama 3.1 8B | (a) formato fijo | 754/840 (89,8 %) | 155/176 (88,1 %) | 225/328 (68,6 %) |
| Llama 3.1 8B | (b) ejemplos | 760/840 (90,5 %) | 155/176 (88,1 %) | 259/328 (79,0 %) |
| Llama 3.1 8B | (c) las dos | 760/840 (90,5 %) | 155/176 (88,1 %) | 259/328 (79,0 %) |
| **modelo perfecto** | con el motor de hoy | 766/840 (91,2 %) | 155/176 (88,1 %) | 281/328 (85,7 %) |
| **modelo perfecto** | sin las reglas del motor | 772/840 (91,9 %) | 155/176 (88,1 %) | 313/328 (95,4 %) |

- **Repeticiones:** Qwen, 3 intentos por fichero, y la nota no cambió en ninguno. Llama, 1 intento: el sistema cortó la primera tanda
  por falta de memoria y la repetí más corta.
- **Respuestas que no se pudieron leer:** 0 en los dos modelos, también sin formato fijo.
- **Clientes inventados:** 1 en el repo y 1 en H6. Son los mismos que ya salen sin modelo.
- **Tiempo:** Qwen no pasó de 9,6 s en ninguna pregunta; el tope del cerebro es de 10 s. Llama se pasó en 9 de 46 sin ejemplos.
- **El modelo perfecto** es la mejor respuesta que encuentra una búsqueda que conoce la solución. El techo real podría ser algo
  mayor, nunca menor. Dejarle elegir también la fila de títulos no añade nada en H6 (313).

### El modelo solo, sin la red del motor

| en H6 | sin nada | (a) formato | (b) ejemplos | (c) las dos |
|---|---|---|---|---|
| Qwen | 301/328 | 309/328 (94,2 %) | 234/328 | 222/328 |
| Llama | 266/328 | 266/328 | 221/328 | 221/328 |

En los 17 del repo pasa lo contrario: Qwen solo con formato da 693 de 840, menos que los 735 del motor sin modelo. El motor hace falta;
lo que sobra es parte de una regla.

## Qué regla del motor se queda los puntos

El motor no se ha tocado: se han medido copias en memoria con reglas quitadas. Las siete salen de `laPistaSeTira` y de la condición
para preguntar al modelo, en `motor.ts`.

**Con un modelo perfecto en H6.** Sin clientes inventados, hoy llega a 278; los 281 de arriba llevan uno. La distancia hasta 313 es de 35:

| motor | puntos en H6 | gana |
|---|---|---|
| como está hoy | 278 | — |
| sin la regla 6: el campo ya lo llena otra columna de título reconocido | 301 | **+23** |
| sin la regla 4: «ignorar» sobre un título reconocido | 283 | +5 |
| sin cualquier otra, de una en una | 278 | 0 |
| sin la 4 ni la 6 | 301 | +23 |
| sin ninguna | 313 | +35 |

Los 12 últimos puntos (de 301 a 313) los frenan varias reglas a la vez. La otra que pesa es la 3, «la columna ya la decidió el contenido»:
dejándola sola, el techo baja de 313 a 303.

**Con los modelos de verdad, variante (a).** Cada sugerencia tirada, probada ella sola sobre lo que hoy se acepta. Entre paréntesis, los puntos:

| examen | modelo | regla | tiradas | aciertos que descarta | errores que evita | daban igual |
|---|---|---|---|---|---|---|
| H6 | Qwen | 6 · campo ya ocupado | 5 | 2 (28) | 1 (2) | 2 |
| H6 | Qwen | varias a la vez | 3 | 2 (7) | 0 | 1 |
| H6 | Llama | 6 · campo ya ocupado | 8 | 3 (70) | 4 (28) | 1 |
| H6 | Llama | 2 · texto sobre teléfono, correo, NIF o CP | 1 | 0 | 0 | 1 |
| H6 | Llama | varias a la vez | 7 | 2 (7) | 0 | 5 |
| repo | Qwen | 6 · campo ya ocupado | 3 | 0 | 0 | 3 |
| repo | Qwen | 4 · «ignorar» sobre un título | 4 | 0 | 3 (79) | 1 |
| repo | Qwen | 3 · ya la decidió el contenido | 3 | 0 | 2 (16) | 1 |
| repo | Qwen | 1 · el contenido lo desmiente | 1 | 0 | 0 | 1 |
| repo | Qwen | varias a la vez | 5 | 0 | 2 (3) | 3 |
| repo | Llama | 6 · campo ya ocupado | 7 | 0 | 5 (123) | 2 |
| repo | Llama | 3 · ya la decidió el contenido | 2 | 0 | 1 (10) | 1 |
| repo | Llama | 1 · el contenido lo desmiente | 1 | 0 | 0 | 1 |
| repo | Llama | varias a la vez | 15 | 0 | 10 (67) | 5 |

**De punta a punta, variante (a), aceptando todo:**

| modelo | examen | hoy | sin la regla 4 | sin la regla 6 | sin ninguna |
|---|---|---|---|---|---|
| Qwen | H6 | 281 | 281 | **299** | 309 |
| Qwen | repo | 760 | 691 | **760** | 693 |
| Llama | H6 | 225 | 225 | 272 | 266 |
| Llama | repo | 754 | 754 | 712 | 646 |

Lo que dice:
- **La 6 es la única que merece revisarse.** Con Qwen, quitarla gana 18 puntos en H6, borra el cliente inventado y no cuesta nada en el repo.
- **Quitarla del todo es arriesgado.** Con Llama cuesta 42 puntos en el repo, 23 de ellos en H4. Se puso por un daño medido (SCRUM-1956g).
- **Las demás se quedan como están.** La 4 le ahorra a Qwen 69 puntos en el repo y no le cuesta ninguno en H6.
- **Es una muestra corta:** las ganancias de Qwen en H6 salen de 2 sugerencias en 6 ficheros.

**Mi recomendación, sin hacer:** que la regla 6 deje de tirar la sugerencia y la enseñe como duda, con la marca `discrepa` que ya existe, para
que decida la persona. Antes hay que medirlo con el examen ampliado, no solo con estos seis ficheros.

## Controles positivos

| control | resultado |
|---|---|
| respuesta perfecta y respuesta vacía | 1168/1168 y 0 |
| mi nota es la del banco, sin modelo y con las cintas selladas | 6 de 6 juegos; H4 155/176 |
| mi H6 sin modelo es el del ejecutor oficial | 168/328 |
| corriendo las respuestas una columna, la nota se hunde (H6) | Qwen 309 → 0; Llama 266 → 14 |
| ninguna celda de los ejemplos está en un examen | 0 de 52; con una sembrada, 1 |
| mis siete reglas sueltas, juntas, son el motor de verdad | 2616 de 2616 pares columna-rol |

**Un control que no se cumplió:** Qwen ya no contesta igual que en las cintas selladas del 3-dic. Coinciden 70 de 79 columnas, y salen las mismas
con 4096 y con 8192 de contexto. Ollama ha pasado de la 0.40.19 a la 0.40.22; **que sea por eso es una hipótesis, no lo he probado**. La nota de H4
no cambia (155), pero una cinta no garantiza que el modelo conteste lo mismo mañana.

## Lo que no cubre

- El examen ampliado entró en `main` mientras medía (`tests/fixtures/banco-ia-importador/ampliado/`): no está en estas cifras.
- Un solo juego de 4 ejemplos, escrito antes de ver resultados y sin retocarlo después. Otros ejemplos podrían dar otra nota,
  pero no pasar del techo.
- Productos y proveedores: esta tarea del cerebro solo es de clientes.

## Cómo se repite

Con `dist/` compilado: `node docs/master/evidencias/SCRUM-2093/banco.mjs techo`, `medir` y `reglas`, sin red. `capturar --modelo <m>` y `repite`
preguntan al modelo local. Las respuestas del repo van junto al guion (solo roles); las de H6 se quedan fuera, en
`D:/yaqu-wt/_pruebas-fuera-del-repo/2093-ia/`.

## Aceptación → dónde se ve

| aceptación | dónde |
|---|---|
| cada variante con su antes y después | «Las cuatro variantes» |
| control positivo | «Controles positivos» |
| si ninguna llega, se dice y no se construye | «En corto», puntos 1 a 4; el diff no toca `src/` |
| qué regla se come los puntos, en aciertos y errores | «Qué regla del motor se queda los puntos» |

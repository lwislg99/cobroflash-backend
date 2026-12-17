# SCRUM-2092 · YaQu IA 1.6, paso 1: qué cubre hoy el examen de nuestra IA y cómo llevarlo a 50-100 casos (S5)

**Medido contra:** `origin/main` = `bb2e83e7c2d9571befb1b31fa60a219bfb7fcf8b` · 2026-12-17T20:24:00Z (hora de GitHub)

Versión: Tu IA (SCRUM-1936)

A9: sin fallo que generalice — medí mi contexto tarde (239k, cuando el aviso era a los 115k); la norma ya existe (A19) y no la cumplí.

Solo medir y diseñar. No se construye nada: ni casos, ni dependencias, ni textos de pantalla, ni esquema, ni IA de fuera.
Ningún dato de clientes ni del merchant 47. Las filas de H6 no se han abierto: aquí solo hay cifras de su ejecutor.

## En corto

1. **El examen solo pregunta una cosa: importar clientes.** Son 23 ficheros y 146 clientes. De tickets, dictados de
   parte y presupuestos hay **0 casos que se puedan pasar hoy**.
2. **El 88,1 % no mide a la IA.** Sale de 2 ficheros (H4a y H4b, 155 de 176 puntos) y da lo mismo con el modelo que sin él.
3. **20 de los 21 puntos que faltan en ese 88,1 % los pierde el examen, no el motor:** sus NIF de relleno tienen la letra
   mal y el motor los descarta. Con los NIF bien calculados, los mismos dos ficheros dan 175 de 176 (99,4 %).
4. **La cifra honrada de generalización es la del examen ciego H6: 168 de 328 (51,2 %)** sin tocar nada, y 271 de 328
   (82,6 %) con una corrección en la vista previa.
5. **Propuesta: 90 casos** en cuatro familias. Hay 33 que se aprovechan y 57 nuevos, todos sintéticos, con un tercio de
   los nuevos guardado a ciegas.

## El censo

### Qué hay, por tipo de trabajo

| trabajo | casos | ¿se puede pasar hoy? | qué instrumento lo mide |
|---|---|---|---|
| importar clientes, en el repo | 17 ficheros, 105 clientes, 840 puntos | sí, en la tanda (de H5a a H5d, solo las filas perdidas sin avisar) | `tests/_banco-ia-importador.mjs` |
| importar clientes, ciego (H6) | 6 ficheros, 41 clientes, 328 puntos | sí, a mano | `scripts/banco-ciego-h6.mjs` |
| presupuesto dictado | 10 frases | no: llama a la IA de fuera, que está cerrada (SCRUM-1919), y su resultado no está en git | `scripts/voice-eval.mjs` |
| ticket de gasto | 0 | no: la tarea está registrada «SIN BANCO» | ninguno |
| dictado del parte | 0 | no: la tarea está registrada «SIN BANCO» | ninguno |

Fuera del repo, en el laboratorio de SCRUM-1910, hay 6 tickets en texto y 4 frases de presupuesto, sintéticos. No están
conectados a nada: son material aprovechable, no examen.

### Qué mide cada instrumento

- **`_banco-ia-importador.mjs`** (SCRUM-1949, y SCRUM-1947 para los J): 8 campos por cliente, un punto por campo. Da la
  nota sin tocar nada, la nota con una corrección, la nota aceptando lo que dijo el modelo (grabado), los clientes
  inventados y las filas que se pierden sin avisar.
- **`banco-ciego-h6.mjs`** (SCRUM-1956f): lo mismo, sin la grabación del modelo, porque H6 no se le enseña a ninguno.
- **`scripts/cerebro/medir-tarea.mjs`**: sella la medida que mira el umbral. Solo sabe una métrica,
  `puntos_aceptando_sugerencias`, y solo mira H4a y H4b.
- **`voice-eval.mjs`**: concepto, cantidad y precio de cada línea. Aprueba con 8 de 10 frases.
- Los tests de los saneadores de ticket y de dictado (SCRUM-912, 683b, 1996…) usan respuestas inventadas. Prueban el
  código que limpia lo que dice la IA, no si la IA acierta. No cuentan como examen.

### Caso a caso, en el repo

| caso | separador | filas | clientes | sin tocar nada | con los NIF bien | una corrección | aceptando al modelo |
|---|---|---|---|---|---|---|---|
| H | `;` | 17 | 10 | 69/80 | 78/80 | 69/80 | 69/80 |
| H2 | tabulador | 20 | 11 | 82/88 | 87/88 | 82/88 | 82/88 |
| H3a | `;` | 21 | 11 | 72/88 | 87/88 | 77/88 | 72/88 |
| H3b | `;` | 20 | 11 | 63/88 | 78/88 | 71/88 | 71/88 |
| H4a | `;` | 19 | 11 | 78/88 | 88/88 | 78/88 | 78/88 |
| H4b | Excel | 17 | 11 | 77/88 | 87/88 | 77/88 | 77/88 |
| H5a | `;` | 6 | 4 | 32/32 | 32/32 | 32/32 | sin grabar |
| H5b | `;` | 7 | 4 | 32/32 | 32/32 | 32/32 | sin grabar |
| H5c | `;` | 5 | 3 | 15/24 | 15/24 | 24/24 | sin grabar |
| H5d | `;` | 5 | 3 | 24/24 | 24/24 | 24/24 | sin grabar |
| J0 (control) | `;` | 4 | 3 | 24/24 | 24/24 | 24/24 | sin grabar |
| J1 | `,` | 5 | 4 | 24/32 | 24/32 | 24/32 | sin grabar |
| J2 | `;` | 7 | 3 | 24/24 | 24/24 | 24/24 | sin grabar |
| J3 | tabulador | 5 | 4 | 24/32 | 24/32 | 28/32 | sin grabar |
| J4 | `;` | 5 | 4 | 31/32 | 31/32 | 31/32 | sin grabar |
| J5 | `,` | 5 | 4 | 32/32 | 32/32 | 32/32 | sin grabar |
| J6 | `,` | 7 | 4 | 32/32 | 32/32 | 32/32 | sin grabar |
| **Total** | | | **105** | **735/840 (87,5 %)** | **799/840 (95,1 %)** | | |

### H6, hoy (solo cifras)

| juego | clientes | sin tocar nada | una corrección |
|---|---|---|---|
| H6a | 7 | 23/56 | 28/56 |
| H6b | 7 | 0/56 | 42/56 |
| H6c | 6 | 42/48 | 48/48 |
| H6d | 7 | 0/56 | 42/56 |
| H6e | 7 | 49/56 | 56/56 |
| H6f | 7 | 54/56 | 55/56 |
| **Total** | **41** | **168/328 (51,2 %)** | **271/328 (82,6 %)** |

Un cliente inventado (H6a), 0 filas perdidas sin avisar, 0 intentos de red. La última medida del registro de SCRUM-1956f
(11-dic) era 74/328 y 174/328.

### Controles positivos

| control | resultado |
|---|---|
| el recuento sale del directorio y ve un fichero sembrado | 17 reales, 18 con el sembrado |
| respuesta perfecta y respuesta vacía, repo | 840/840 y 0/840 |
| J0, el fichero limpio, sale entero | 24/24 |
| mi cifra de H4 coincide con la sellada en el registro | 155/176 y 155/176 |
| `voice-eval`: tantas frases como identificadores | 10 y 10 |
| H6: respuesta perfecta, vacía, NIF válidos, réplica del banco | 328/328, 0/328, 40/40, 6/6 |
| H6: `--autoprueba` | 7/7, salida 0 |

Se repite con `node docs/master/evidencias/SCRUM-2092/censo.mjs` y `node scripts/banco-ciego-h6.mjs`, con `dist/` compilado.

## Lo que el 88,1 % no dice

- **El modelo no aporta nada en H4:** 155 puntos sin él y 155 aceptándolo, con 0 sugerencias que aceptar. En los seis
  ficheros con grabación aporta 8 puntos de 520 (441 → 449) con 2 sugerencias. Este examen no distingue un modelo bueno de
  uno malo.
- 🔴 **Riesgo:** si alguien arregla los NIF de H4, la cifra sube a 99,4 % y pasa el umbral del 98 % sin que la IA haya
  mejorado. El umbral dejaría encender el modelo con una prueba en la que no interviene. No he tocado nada; el orden sano es
  ampliar primero el examen y cambiar después lo que mira el registro.
- **H4 ya no es ciego.** El motor se ha ajustado con él delante (SCRUM-1956b en adelante).

## El hueco: trabajo real que no se pregunta

**Tareas enteras sin examen**
- **Tickets de gasto:** ferretería, almacén de material con varias páginas, gasolina, parking y peaje, comida, alquiler de
  maquinaria, factura con dos tipos de IVA, devolución, ticket borroso. La pantalla espera 9 datos; hoy se examinan 0.
- **Dictado del parte:** lo hecho contado de corrido, con cantidades que no se dicen, rectificaciones («no, tres»), material
  mezclado con trabajo y cosas que quedan pendientes.
- **Presupuesto dictado:** las 10 frases son todas de fontanería, contra el catálogo de la demo.

**Dentro del importador**, medido sobre los 17 del repo salvo donde se dice:
- Solo 2 de los 23 son Excel (H4b y H6e), y H4b tiene una sola hoja. Ninguno de los 17 es `.ods` ni `.docx`, que el
  importador ya lee (SCRUM-1956t).
- El más largo tiene 21 filas. No hay ninguno del tamaño de una cartera real.
- Los 17 traen clientes: ninguno comprueba que un fichero que NO es de clientes no importe a nadie.
- No hay casos de dos contactos para un cliente, dirección de la obra distinta de la fiscal ni teléfono extranjero
  *(leído en las cabeceras de los casos, no barrido fila a fila)*.
- Los importadores de proveedores y de tarifa (SCRUM-2050) tienen tests, pero no examen. Quedan fuera de esta propuesta.

## La propuesta: 90 casos

Un caso es un trabajo entero: un fichero, un ticket, un dictado o una frase de presupuesto.

| familia | hoy | nuevos | total | de los nuevos, a ciegas | acierto que se mide |
|---|---|---|---|---|---|
| importar clientes | 23 | 7 | **30** | 2 | puntos por campo, como hoy |
| ticket de gasto | 0 | 24 | **24** | 8 | ticket entero bien, sin editar |
| dictado del parte | 0 | 20 | **20** | 7 | dictado entero bien, sin editar |
| presupuesto dictado | 10 | 6 | **16** | 2 | líneas, cantidades y ningún precio inventado |
| **Total** | **33** | **57** | **90** | **19** | |

- **Importar (7):** Excel con varias hojas, Excel con celdas combinadas, `.ods`, una cartera de unas 200 filas, dos contactos
  por cliente, obra distinta de la fiscal y un fichero que no es de clientes.
- **Tickets (24):** 8 tipos de compra × 3 (limpio, con trampa, mal leído). Los 6 del laboratorio sirven de base y hay que
  ampliarlos de 3 a 9 datos. Primero en **texto**; la foto es otra capa y va después, porque hoy no hay lector propio.
- **Dictados (20):** 10 oficios × 2 (uno fácil y uno enredado). SCRUM-1996 pedía 15-20.
- **Presupuesto (6):** los 4 del laboratorio y 2 nuevos, de oficios que no sean fontanería.

**Reglas del examen**
- La respuesta buena se escribe antes de pasar ningún modelo, y el fichero se congela con su huella.
- Cada familia lleva un caso limpio que tiene que salir entero. Si falla, el examen se declara ciego.
- Cada familia lleva casos cuya respuesta correcta es «no lo sé». Inventar un dato resta más que dejarlo vacío.
- Los 19 ciegos viven fuera del repo, como H6, y los pasa quien no toca el código que se examina.
- La nota se da siempre **con y sin modelo**. Si son iguales, ese examen no sirve para encenderlo.

**Cuánto prueba.** Con 50 de 50 aciertos solo se puede afirmar, con un 95 % de confianza, que acierta más del 94,2 %; con
100 de 100, más del 97,0 %. Para afirmar el 98 % harían falta 149 de 149. Con 24 tickets, el 98 % significa **24 de 24**.
El umbral vale como listón, no como garantía.

## De dónde salen los casos

**Recomiendo el 100 % sintético.** Es gratis, se puede publicar en el repo y no arrastra licencias.

- **CORD v2:** 1.000 tickets con licencia CC BY 4.0, que permite el uso comercial citando al autor. Comprobado el 17-dic en
  huggingface.co/datasets/naver-clova-ix/cord-v2 y github.com/clovaai/cord. Son **tickets indonesios**: servirían para
  probar un lector de fotos, no los datos de un ticket español. No los propongo ahora.
- **SROIE (ICDAR 2019):** licencia **sin comprobar**; su web falló por el certificado. No se usa.

## Lo que cuesta

| pieza | qué incluye | tamaño estimado |
|---|---|---|
| A · tickets en texto | 24 casos, corrector de 9 datos, control y métrica en `medir-tarea.mjs` | ~35.000 tokens |
| B · dictado del parte | 20 casos, corrector de líneas, control y métrica | ~25.000 tokens |
| C · importador | 7 casos y que el registro deje de mirar solo H4 | ~15.000 tokens |
| D · presupuesto | 6 casos y pasar `voice-eval` a nuestro cerebro | ~15.000 tokens |

- **Dinero: 0 €.** Sin servicios de pago ni dependencias nuevas.
- **Tiempo de escritura de una sesión:** unos 11 minutos para las cuatro piezas (90.000 tokens a 7,25 s por cada 1.000).
  Es una estimación y no incluye leer el código, las pruebas ni el CI. Cuatro piezas, cuatro PR.
- **Tiempo de una persona:** alguien del oficio tiene que leer las 44 respuestas buenas de tickets y dictados. Sin eso, el
  examen mide lo que una IA cree que es correcto. No sé cuánto le llevaría.
- **Pasar los 90 por el modelo local:** unos 20 minutos por pasada en el PC del laboratorio, con los tiempos de SCRUM-1910
  (unos 30 s por fichero y de 2 a 4 s por ticket o frase). Hace falta el adaptador local de SCRUM-1930, sin construir. La
  respuesta se graba una vez y el CI la repite sin modelo.

**Orden que recomiendo:** A, B, C y D. A y B abren tareas que hoy no se pueden encender por falta de examen.

## Lo que hay que decidir antes de construir

1. **Quién lo construye.** El registro asigna los bancos de tickets y dictados al carril J (SCRUM-1947, de Javier). Hay que
   acordarlo con su equipo para no hacerlo dos veces.
2. **Sintéticos o reales.** El código dice «tickets reales anonimizados» (`src/core/cerebro/cerebro.ts`) y este ticket dice
   que nunca datos de clientes. Recomiendo sintéticos y corregir ese comentario al construir la pieza A.
3. **Presupuesto dictado.** No está registrado como tarea de nuestro cerebro. La pieza D necesita registrarlo antes.

## Aceptación → dónde se ve

| aceptación | dónde |
|---|---|
| cifras del censo con control positivo | «El censo» y «Controles positivos»; guion en `docs/master/evidencias/SCRUM-2092/censo.mjs` |
| la propuesta, con lo que cuesta construirla | «La propuesta: 90 casos» y «Lo que cuesta» |

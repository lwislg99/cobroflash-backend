# SCRUM-2098 · importador: lo que tumba la regla 6 del filtro se enseña como duda (S1) · rama `scrum-2098-regla6-como-duda`

**Medido contra:** `origin/main` = `603cde978d423f8e5a8a5c13221591e666b98fde` · 2026-12-21T00:57:22Z

A9: sin fallo que generalice — no es un fallo: es el cambio que decidió el orquestador en SCRUM-2093 c.23774 a partir de la medida de SCRUM-2093.

**Qué pasaba.** La regla 6 de `laPistaSeTira` («el campo ya lo llena otra columna de título reconocido») tiraba la sugerencia del modelo sin decir nada. Medido en SCRUM-2093: a Qwen le quitaba 23 puntos en el examen ciego H6.

**Qué hace ahora.** La regla se queda. Lo que tumba ya no se tira: sale como sugerencia con `discrepa: true`, también en una columna que el código dejó sin decidir. Las reglas 1 a 5 siguen tirando igual. La sugerencia no cambia el plan: si la persona no toca nada, se importa lo mismo que antes. Código: `importadorClientes/motor.ts` (la regla 6 pasa a su propia función, `pisaUnCampoReconocido`).

Sin texto nuevo: la vista previa ya enseña cualquier sugerencia como el botón «Sugerencia: …», y `discrepa` no cambia lo que se ve. D3 sigue en «ninguno»: la IA no se enciende para clientes. Sin dependencias, modelos, esquema ni datos reales.

## Lo medido

`node docs/master/evidencias/SCRUM-2098/medida.mjs medir`, el mismo guion en el árbol de antes y en el de después. Respuestas de Qwen 2.5 7B, el modelo local que ya se usaba, con la pregunta de producción (formato fijo, sin ejemplos), primer intento. Para el repo y H6 se usan las de SCRUM-2093; para el examen ampliado y H7, capturadas el 21-dic con `capturar`. El «perfecto» es la mejor respuesta encontrada conociendo la solución (`techo.mjs` de SCRUM-2093). Solo afecta a CLIENTES: productos y proveedores no preguntan a ningún modelo.

| examen | sin tocar nada | Qwen, aceptando todo | Qwen, aceptando solo lo que no es duda | sugerencias (dudas) | perfecto, aceptando todo |
|---|---|---|---|---|---|
| repo (17) | 735/840 → 735/840 | 760 → 760 | 760 → 760 | 10 (0) → 13 (3) | 766 → **771** |
| ampliado visible, clientes (5) | 1731/1736 → igual | 1731 → 1731 | 1731 → 1731 | 2 (0) → 2 (0) | 1731 → 1731 |
| H6 ciego | 168/328 → 168/328 | 281 → **300** | 281 → 281 | 7 (0) → 12 (5) | 281 → **302** |
| H7 ciego, clientes (2) | 32/80 → 32/80 | 73 → **64** | 73 → 73 | 7 (0) → 9 (2) | 76 → 76 |

- **Sin tocar nada no se mueve ningún caso**, y **aceptando solo lo que no es duda, tampoco**: quien no acepte una duda importa lo mismo que antes.
- **Un caso baja, y es este: H7 `clientes-a`.** Aceptando todo lo que sugiere Qwen pasa de 33 a 24 puntos, por las 2 dudas nuevas. Sin aceptarlas se queda en 33. Antes tampoco salía entero. Es lo que pidió el orquestador: el riesgo pasa a la vista de la persona.
- **H6 sube de 281 a 300 aceptando todo.** En SCRUM-2093, sin la regla 6, se midieron 299. Qwen sobra un cliente menos (1 → 0).
- **El examen ampliado visible no se mueve:** en sus 5 casos de clientes Qwen no choca nunca con un título reconocido. Lo que se ve del cambio sale del repo, de H6 y de H7.
- **Ningún caso que hoy sale entero deja de salir entero.**
- De H6 y H7 solo salen sumas y el nombre del caso; sus filas no se han abierto.

**Controles** (si falla uno, el guion sale CIEGO): respuesta perfecta = total y vacía = 0 en los 30 casos · sin modelo, repo 735/840 y H6 168/328, como SCRUM-2096 y el ejecutor oficial · sin modelo, los 5 de clientes del ampliado = su `ancla.json` · las respuestas de Qwen corridas una columna hunden H6 (antes 281 → 123, después 300 → 96).

## Pruebas

- `tests/scrum2098-regla6-como-duda.test.mjs`. ① lo que tumba la regla 6 sale con `discrepa`, en una columna sin decidir y en una reconocida. ② La duda no cambia el plan. ③ Las reglas 1 a 5 siguen tirando: es el control negativo, y pasaba ya antes del arreglo. ① y ② estaban **en rojo antes del arreglo**.
- `tests/scrum1956g-pista-que-contradice.test.mjs` exigía que la regla 6 TIRARA, con dos aserciones (`null`). Ahora exigen la misma detección con la consecuencia nueva: `'nombre!'` y `'telefono!'` (sugerencia marcada como duda). La mutación que quita la regla 6 sigue tumbándolas, porque sin la regla la pista de «Avisos» sale sin la marca. El trinquete «aceptar la pista ya no resta» del mismo fichero no se ha tocado y sigue en verde.
- Trinquete del banco (`tests/fixtures/banco-ia-importador/ancla.json`): re-anclado y con su línea en `historial`. Solo cambia `edicionesCinta`, porque ahora se cuentan las dudas: H 0→1, H2 0→1 y H4a 0→2, en las dos variantes. Los puntos con 0 y 1 edición y los de aceptar la cinta, iguales; H4/registro sigue en 155/176. Es el trinquete, no datos del examen.
- Tests del importador: 51 ficheros, 345/345, 0 saltados.
- Las 4 mutaciones de `scrum1956g` siguen cayendo, 4 de 4, con el código nuevo.

Mutaciones: catálogo → `tests/scrum2098-regla6-como-duda.test.mjs` (2 de 2 caen)

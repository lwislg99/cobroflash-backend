# SCRUM-2157 · scrum1405c ④ deja de caer por poca muestra

**Medido contra:** `origin/main` = `8d144732eb462ceca2de6dfb582d52f26e20385e` · 2026-12-23T15:25:29Z
A9: sin fallo que generalice — el juez estaba bien; le faltaba muestra en los runners rápidos.
Mutaciones: catálogo → `tests/scrum1405c-tuberia-bloqueante.test.mjs`

## Qué pasaba

④ compara, en la misma máquina, cuántos casos pierde la cobaya con el módulo de la tubería y sin él: con el módulo,
como mucho la mitad. Cuando el brazo SIN pierde poco (16, 21, 21 y 43 casos), una o dos pasadas malas del brazo CON
rompen el cociente. Así cayeron 4 PR ajenos entre el 21 y el 23-dic (4 de 262 corridas medidas); el último, #3850,
mientras se escribía este arreglo.

## Qué cambia

Solo el test (SCRUM-2157 c.24219). Si el brazo SIN suma menos de 50, se mide otra tanda de 4 pasadas en los dos brazos,
hasta 4 tandas, y se juzga lo acumulado una vez, al final. Repetir lo decide solo el brazo SIN. El cociente y el tope de 15
no cambian. Si tras 4 tandas no llega a 50, se juzga con lo que hay y la salida dice `MUESTRA CORTA`.

La decisión de SCRUM-1574 (medir, saltar o ciego) se sigue tomando con la primera tanda: en Windows ④ no repite.

| aceptación | dónde se ve |
|---|---|
| con el módulo roto (CON = SIN) cae: 99,97 % **simulado**, no «siempre» | `docs/master/evidencias/SCRUM-2157/simula.mjs`; y los sembrados de `tests/scrum1405c-tuberia-bloqueante.test.mjs` |
| con los valores del 23-dic ya no cae por falta de muestra | el mismo test, «SCRUM-2157 · ④ la muestra» |
| cuánto tiempo añade a la tanda | abajo |

## Simulado con las 262 corridas reales

| | antes | ahora |
|---|---|---|
| rojo falso | 1,53 % | 0,29 % |
| rojo falso en las 13 corridas más rápidas | 23,08 % | 4,37 % |
| módulo roto que se escapa | 0,15 % | 0,02 % |

El 99,97 % de la aceptación salió con 261 corridas; con la de #3850 dentro sale 99,98 %. No llega a cero: un runner muy rápido todavía puede dar un rojo falso.

**Tiempo:** una tanda son 2,8 s de mediana (la más lenta, 14,3 s). Repiten 29 de 262 corridas, con 1,13 tandas de media:
unos 0,4 s de media por corrida, y unos 8,5 s si hacen falta las cuatro.

## Cómo se reconoce el rojo falso si vuelve

La línea del fallo trae `tandas: N` y los `faltan` de cada pasada de los dos brazos. Apunta a rojo falso si se cumplen las tres:

- El único motivo es el cociente («no lo parte ni por 2»). Si alguna pasada CON pasa de 15, no es esto.
- La pérdida del CON viene de unas pocas pasadas y otras están a 0. Con el módulo roto, el CON pierde parecido al SIN.
- Relanzado una vez, sale verde. Si vuelve a caer, se trata como un fallo del módulo: no se relanza más.

En los dos casos la corrida se añade a `pasadas.json` y se repite la simulación. No se toca el cociente ni el 15.

## Queda por ver

La repetición real solo ocurre en el CI de Linux y en un runner rápido. Aquí se ha probado con pasadas dictadas: una tanda,
los valores del 21-dic, muestra corta y módulo roto. En el log del CI se lee `tandas: N`.

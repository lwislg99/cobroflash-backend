# SCRUM-2186 · La IA de presupuestos mira todo el catálogo, no los 40 primeros por orden alfabético

**Fecha:** 23-dic-2026 · **Carril:** S1 (`src/**`), hecho por una tarea programada sin puesto · **Gate:** sin gate
**Rama:** `scrum-2186-ia-mira-todo-el-catalogo` (nació como `claude/…`)
**Medido contra:** `origin/main` = `d34b95b16e641a405b6486a917be52a48d60e0b7` · 2026-12-23T22:32:37Z
A9: comprobación → `tests/scrum745-comparar-por-identidad.test.mjs`
Mutaciones: catálogo → `tests/scrum2186-la-ia-mira-todo-el-catalogo.test.mjs`

## El defecto

`suggestQuoteLines` pedía el catálogo con `take: 40, orderBy: { name: 'asc' }`. Con 500 productos, la IA solo
veía los de las primeras letras.

🔴 **Hoy no lo sufre nadie, porque esta IA está apagada:** `PUERTA_GEMINI` nace cerrada (SCRUM-1919) y la ruta
contesta 503 antes de llegar aquí. El arreglo se notará cuando se abra esa puerta o cuando otro motor use esta
función. Este cambio no la abre.

## Qué hace ahora

La consulta trae el nombre y el precio de todos los productos activos del comercio, y
`src/modules/ai/domain/catalogoParecido.ts` elige, sin red ni base:

- Se parece el producto que comparte una palabra con lo escrito, sin contar tildes, mayúsculas ni plurales
  sencillos. Reutiliza `normalizeSearch`.
- Los sinónimos que `SUGGEST_SYSTEM` ya le promete a la IA (váter → cisterna, calentador → termo…) se buscan
  también aquí: si la cisterna no viaja, la IA no puede aplicarlos. Son dos listas, y nada comprueba que casen.
- Si se parecen más de 40, entra un producto de cada palabra por turnos, empezando por la palabra más rara.
- Si ninguno se parece, viajan los 40 primeros, como antes.

- Un catálogo de 40 productos o menos viaja entero (decisión del orquestador, 23-dic): recortarlo sería peor que
  antes, porque la IA sí relaciona «enchufe» con «Toma de corriente».

La instrucción de la IA no cambia; solo cambia la lista de productos.

## Aceptación → dónde se ve

Todo en `tests/scrum2186-la-ia-mira-todo-el-catalogo.test.mjs`, que corre el `suggestQuoteLines` real y lee lo que
saldría hacia la IA, con `fetch` y la base sustituidos.

| aceptación | caso |
|---|---|
| 1. Con 500, el de la «Z» llega con su precio | «con 500 productos, el que empieza por Z…» |
| 2. Nunca más de 40 | «nunca viajan más de 40, aunque se parezcan 200» |
| 3. Si nada se parece, los mismos 40 de hoy | «si nada se parece, viajan los mismos 40 de hoy…» |
| 4. Filtra por `merchantId` | «solo viajan productos activos del comercio que pregunta» |
| 5. Tildes, mayúsculas y plurales | «tildes, mayúsculas y plurales sencillos…, en los dos sentidos» |
| 6. Falla antes, pasa después, con mutaciones | antes del arreglo, 7 de 9 en rojo; después, 9 de 9. Las 9 mutaciones declaradas tumban su caso |
| Visto en yaqu.app | NO HECHO → con la IA apagada no se puede ver |

Los dos que ya pasaban antes son los que guardan lo de hoy: nada se parece, y catálogo vacío.

## Lo que se midió

- Los 5 dictados del banco de SCRUM-952, pasados por la elección con su catálogo: llegan todos los productos que
  sus casos esperan, incluidos los que dependen de un sinónimo.
- Elegir entre 20.000 productos con una descripción de unos 2.000 caracteres: 37 ms.

- Fallo propio, ya cazado por la comprobación de la línea A9: declaré las mutaciones con la ruta del fichero en una
  constante, y el catálogo solo admite el texto escrito. Salía en rojo antes de subir nada.
- `scrum1325b` salió en rojo por cuatro expresiones regulares nuevas para el plural. El guard no se ha tocado: se
  escribieron sin expresión regular. El texto ya llega sin tildes ahí, por `normalizeSearch`.

## Lo que NO cubre

- Verbos y nombres de la misma familia no se juntan: «desatascar» no encuentra «Desatasco».
- **El albarán valorado tiene el mismo defecto** (`suggestAlbaranLines`, el mismo `take: 40`). El encargo era
  presupuestos, así que no se ha tocado.
- No se ha medido con ninguna IA de verdad si las propuestas mejoran.

---

## Apéndice b · 24-dic-2026 · el albarán valorado también (S1, hecho por un ayudante, rama `scrum-2187-hora-de-madrid-al-pintar`)

A9: comprobación → `tests/scrum2186-la-ia-mira-todo-el-catalogo.test.mjs`
Mutaciones: catálogo → `tests/scrum2186-la-ia-mira-todo-el-catalogo.test.mjs`

Cierra lo que quedaba fuera arriba. `suggestAlbaranLines` lee el catálogo activo del negocio entero y manda a la IA los
que elige `elegirProductosParecidos`, la misma función que el presupuesto: 40 como mucho, y los 40 de antes si nada se
parece. El albarán sin valorar sigue sin consultar el catálogo. La instrucción de la IA no cambia.

- Antes del arreglo, 2 de los 3 casos nuevos en rojo (el tercero guarda lo de hoy); después, 13 de 13 en verde.
- Visto en yaqu.app: NO HECHO → esa IA está apagada en producción (SCRUM-1919).

**Ancla de mutación, alargada (orquestador, 24-dic).** En el PR #3913 cayó `scrum836` (SCRUM-1321): al llevar 2186b la
misma consulta al albarán, el ancla «solo viajan productos activos del comercio que pregunta» casaba dos veces en
`ai.service.ts`. Se alarga hasta el final de la línea y vuelve a ser única. Comprobado aplicándola: cae ese test y solo
ese (12 bien, 1 mal), y al revertir `scrum836` y `scrum2186` salen en verde.

# SCRUM-1682 · El dictado del parte entiende las cantidades dichas con palabras, y las horas van al tiempo del parte (S1) · rama `scrum-1682-cantidades-dictadas`

**Medido contra:** `origin/main` = `64d9bb071a56f382475d76fdae2ca6c0b6744670` · 2026-12-23T04:19:25Z

Versión: Tu IA (SCRUM-1936)

**Skill UI:** cargada (yaqu-premium-ui; se reutiliza la caja `parte-duracion` que ya pinta «Tiempo en la obra». Ni un token, una clase ni un texto nuevos).

A9: sin fallo que generalice — leí las normas enteras en vez de con `norma.mjs --arranque`, que ya lo dice en su primera línea.

Mutaciones: catálogo → `tests/scrum1682-cantidades-dichas-con-palabras.test.mjs`

Mutaciones: catálogo → `tests/scrum1682b-horas-dichas-al-tiempo.test.mjs`

## Quién lo decidió

Javier, el 16-nov-2026: SCRUM-1682 c.21894 (un artículo más su cosa vale 1; el medio de detrás suma) y c.21938 (las horas van al tiempo, sin línea). El primero sustituye a lo decidido en SCRUM-683, y por eso `tests/scrum683-parte-dictado.test.mjs` se re-ancla citándolo.

## Qué se hizo

- **Saneador** (`src/modules/jobs/domain/parteDictado.ts`). Una cantidad 1 vale si el dictado dice el artículo junto a la cabeza de ESA descripción. Se pone tanto si el modelo la trae como si se la calla, porque el modelo no es determinista (c.21949). El control de SCRUM-683 sigue: lo que el texto no dice, no aparece.
- **Horas.** El saneador lee el tiempo del dictado (`minutosDichos`) y quita la línea que solo lo repite. Si se dicen dos tiempos, no elige ni suma: la línea se queda para que el técnico decida.
- **Pantalla** (`parteDetailView.js`). La propuesta enseña el tiempo antes de añadirlo, y «Añadir al parte» lo apunta por la ruta que ya existía (`POST /admin/partes/:id/tramos`). Va antes que las líneas para que un fallo a medias no lo duplique al repetir.
- **El prompt NO se toca.** La firma lo permitía, pero el arreglo no depende del modelo.
- `tests/_banco-vistas.mjs` suma `replaceWith`, que no existía y lo usa la sección del tiempo.

## Aceptación → dónde se ve

| aceptación (literal) | dónde se ve |
|---|---|
| Con este mismo dictado, la propuesta trae cantidad en las 5 líneas de material y trabajo (test con el texto literal en `tests/`). | A MEDIAS: las 3 de material sí, en `tests/scrum1682-cantidades-dichas-con-palabras.test.mjs`. Las 2 de trabajo (el cambio de latiguillos y llave, y la revisión del sifón) siguen en blanco: el dictado no dice cuántas, y la firma no cubre ese caso. NO HECHO → decisión del orquestador |
| Las horas dichas no crean una línea que repita «Tiempo en la obra», o la pantalla dice cuál cuenta. | `tests/scrum1682-cantidades-dichas-con-palabras.test.mjs` y `tests/scrum1682b-horas-dichas-al-tiempo.test.mjs` |

## Lo que hay que saber

- **Hoy no se ve en producción** (leído en `docs/master/SCRUM-1996.md`, no intentado): ordenar el dictado está oculto hasta que haya cerebro para el comercio y banco aprobado.
- La respuesta del modelo en los tests está fabricada con la forma de la captura del ticket. La real no se ha medido.
- Con el parte que ya tiene tiempo apuntado, el dicho no se enseña ni se suma. Y como los tramos mandan sobre la entrada y la salida (SCRUM-1939), lo dictado sale en la lista de tiempos y en su total.
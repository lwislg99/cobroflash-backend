# SCRUM-2173 — El pre-push ya no acusa «el apéndice se perdió» cuando la rama no añadía nada

**Puesto:** S5 · **Rama:** `scrum-2173-registro-sin-aporte-de-la-rama` · 23-dic-2026
**Medido contra:** `origin/main` = `56788778e531ebb19818452b6bd420cd7ae48309` · 2026-12-23T19:57:41Z
A9: sin fallo que generalice — «no hay nada» y «se perdió» daban la misma salida, y ese caso ya lo cubre la A3.
Mutaciones: catálogo → `tests/scrum2039b-apendice-al-final.test.mjs`

## Qué pasaba

`npm run pre-push` mira los registros que tocaron los dos lados de un merge de main. Si el resultado es igual a main, decía
«el apéndice se perdió». También lo es cuando la rama ya traía el registro igual que main, porque salía de otra rama que
entró entera, y ahí no hay nada que perder. Tres casos reales del 23-dic, con el mismo blob en la rama, en main y en el resultado:

| PR | merge | registro | blob |
|---|---|---|---|
| #3877 | `d4c1cb165` | `SCRUM-2134.md` | `87971a9da` |
| #3882 | `6678596be` | `SCRUM-1748.md` | `33d69fa2b` |
| #3882 | `6678596be` | `SCRUM-2155.md` | `eadbc8b2e` |

## Qué cambia

`apendiceAlFinal()` recibe también la rama antes de mezclar. Sin ningún tramo contra main, da BIEN solo si el blob es el
mismo en main, en el resultado y en todas las ramas mezcladas. Si alguna traía otra cosa, sigue siendo MAL. Si no se puede
leer, «no pude mirar». Sin la rama, contesta lo de antes.

El job `conflicto-de-registro.yml` no cambia de veredicto: solo mira ficheros en conflicto, y dos blobs iguales no chocan.

## Lo que sigue acusando, a propósito

Una rama que traía una versión ANTERIOR del registro, ya contenida entera en main, sigue saliendo MAL: por el blob no se
distingue de un apéndice perdido, y ante la duda se acusa. La salida lo dice como pista.

## De paso

`docs/master/SCRUM-2022.md` citaba el botón del panel como autorización. Ahora cita el GO escrito del fundador.

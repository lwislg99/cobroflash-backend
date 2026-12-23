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
distingue de un apéndice perdido, y ante la duda se acusa. La salida lo dice como pista. *(Resuelto en 2173b, abajo.)*

## De paso

`docs/master/SCRUM-2022.md` citaba el botón del panel como autorización. Ahora cita el GO escrito del fundador.

# SCRUM-2173b — La rama que traía el registro como lo cogió de main tampoco pierde nada

**Puesto:** S5 · **Rama:** `scrum-2173b-la-rama-no-aporto-nada`, encima de `05759d068` · 23-dic-2026
**Medido contra:** `origin/main` = `449f9e52d38f0e39b0e2609447b812d807a09c42` · 2026-12-23T21:39:13Z
A9: sin fallo que generalice — la 2173 dejó este caso escrito como duda, y #3880 lo trajo el mismo día.
Mutaciones: catálogo → `tests/scrum2039b-apendice-al-final.test.mjs`

## Qué pasaba

#3880 (`42a3a4fce`) salía en rojo por SCRUM-1233, 2155 y 2159. La rama no los había tocado: los traía como estaban en main
la vez anterior, y main siguió. El resultado es main, byte a byte.

## Qué cambia

Sin ningún tramo contra main, se compara el registro de la rama con el blob del que partieron los dos padres del merge. Si es
el mismo, la rama no aportó nada: BIEN.

**Un merge-base no basta.** En `b28e7e4b6` hay DOS (`a5406c4ad` y `916b6fa09`), porque otra rama entró por los dos lados, y
`git merge-base` a secas da el viejo, donde 2155 y 2159 ni existían. Con dos bases vale la que cambió el registro respecto a la
base de las dos, que es lo que hace git al mezclar. Aceptar «cualquiera de las dos» perdonaría a la rama que lo revirtió.

Por lo mismo, lo que tocó la rama se mira ahora contra todas las bases: contra una sola, esa reversión ni se listaba.

## Sigue en rojo

| caso | qué da |
|---|---|
| la rama añadió un tramo y la junta lo perdió | MAL |
| la rama revirtió el registro con un commit propio | MAL (con dos bases, antes no se listaba) |
| dos bases que lo cambiaron cada una por su lado, o más de dos distintas | MAL: no se elige |
| no se puede leer el merge-base | «no pude mirar» |

## Medido

- `42a3a4fce`: de 3 registros MAL a 0, con 9 mirados.
- 60 merges de main ya entrados, la versión de 2173 contra ésta: ningún veredicto cambia (57 BIEN, 3 MAL). Solo 6 traían registros
  tocados por los dos lados.

# SCRUM-1993 · PDF del parte: las dos firmas LADO A LADO y el bloque de firmas sin partir página (S4)

**Medido contra:** `origin/main` = `f82c10436fd5265f642e17098296b3879e8db12c` · 2026-12-09T08:25:58Z

Versión: 1.10 (SCRUM-1973)

A9: sin fallo que generalice — un tropiezo de herramienta, cazado por el propio control: la mutación se escribió con la línea del `.ts` y `tsc` la parte en dos en `dist/`; el script de mutación lo dijo («CIEGO: el texto aparece 0 veces en el .js») antes de dictar nada, y se rehízo sobre la forma compilada. El catálogo del test conserva la del fuente, que es la que aplica el meta-guard.

Puesto S4, encargo del orquestador (cabecera del 9-dic; firma SCRUM-1656 c.21408, delegación c.21978). Rama `scrum-1993-firmas-lado-a-lado`.

## Literal del fundador

9-dic-2026, con captura de su PDF de staging: «el pdf que descargas del parte salen las firmas en lista no horizontales». En su papel la firma del cliente quedaba al final de la página 1 y la del técnico caía sola a la página 2 con la huella.

## PASO 0 — el defecto, medido en `main` antes de tocar

Sonda sobre `generatePartePdf` (el de SCRUM-1952) con el caso del fundador —2 fotos, un tramo de tiempo y las dos firmas con trazo— y de 0 a 30 líneas de mano de obra. Página y posición de cada rótulo leídas del PDF (un flujo de contenido por página; `Tm` + `TJ`):

| líneas | qué pasaba |
|---|---|
| 0 | firmas en la p1, **la huella y el pie solos en la p2** |
| 1–6 | «Firma del cliente» en la p1, **«Firma del técnico» sola en la p2** con la huella (el caso del fundador) |
| 7–12 | **el título «Firmas» solo al pie de la p1**; las dos firmas en la p2 |
| 13–30 | todo en la p2, pero en lista (una debajo de otra) |

## La obra (sólo `src/modules/jobs/infra/partePdf.service.ts`)

- **① Lado a lado.** El PDF del presupuesto lleva UNA firma: no hay patrón de columnas que calcar. Dos celdas 50/50 (hueco de 20 pt), cada una con lo que ya llevaba: rótulo, trazo (≤ 200 × 80), «Firmado por», «En calidad de» y «Firmado el … a las …»; sin firma, el «Falta la firma del …» en su columna.
- **② Keep-together.** El bloque —título, las dos celdas, la huella y el pie— se MIDE antes de pintar con la misma función que pinta (`celdaDeFirma(…, pintar = false)`: las alturas salen de `heightOfString` y el cursor se fija a mano, así que medir y pintar no pueden divergir). Si no cabe, salta ENTERO de página; si ya está arriba del todo, no se añade una en blanco.
- **③ Pie del bloque.** La huella SHA-256 (tal cual se selló) y «Generado con YaQu · yaqu.app» van debajo de las firmas y dentro del bloque reservado.
- **Cero rótulos nuevos**: los mismos literales de SCRUM-1952. `sinMarcadoresEnElPapel(p)` (SCRUM-903) intacto, al entrar y fuera de todo `try`; las dos expresiones registradas en `tests/_expresiones-de-texto.json` siguen en el fichero, sin cambios.

## Después (la misma sonda)

| líneas | dónde |
|---|---|
| 0–4 | todo el bloque en la **p1**; cliente x=50 y técnico x=308 a la misma altura; el parte cabe en UNA página |
| 5–13 | el bloque **salta entero** a la p2 (título arriba del todo) |
| 14–30 | el bloque entero en la p2, lado a lado |

El caso del fundador (1 línea): **una página**, frente a las dos de antes.

## Tests

`tests/scrum1993-firmas-lado-a-lado.test.mjs` (sin banco, sobre el PDF real):

- las dos firmas a la misma altura y en columnas distintas, de 0 a 30 líneas (y «Israel» bajo su rótulo);
- título, firmas, huella y pie en la MISMA página y en ese orden, de 0 a 30 líneas; **control del barrido**: exige casos de los dos regímenes («cabe en la 1» y «salta entero»), o el salto no estaría probado;
- el caso del fundador cabe en una página;
- sin la firma del técnico, el «falta» ocupa su columna.

Base sin mutar: verde. Junto a `scrum1952-firma-y-pdf-del-parte` y `scrum903-marcador-no-se-imprime`: 26 tests · 25 pass · 0 fail · 1 skip (el de `LIBRO_PG_URL` de 1952).

Mutaciones: catálogo → `tests/scrum1993-firmas-lado-a-lado.test.mjs`

Ejecutadas a mano sobre `dist/` (y restauradas byte a byte): sin el salto entero → 2 tests en rojo; el técnico debajo del cliente → los 4 en rojo.

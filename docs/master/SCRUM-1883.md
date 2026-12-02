# SCRUM-1883 · El mismo parte firmado se facturaba dos veces: `num()` no leía el Decimal del libro (S1)

**Medido contra:** `origin/main` = `e602f08946427f3300970666070182e799f484e3` · 2026-11-28T21:16:43Z

Versión: 1.1 (SCRUM-1835)

A9: sin fallo que generalice — el banco se montó con la receta del traspaso; el primer `migrate diff` falló a la vista por usar `--to-schema` (este prisma pide `--to-schema-datamodel`) y no dio ningún dato falso: el esquema se aplicó con `ON_ERROR_STOP` y salida 0.

Puesto S1. Rama `scrum-1883-decimal-en-libro`, encima de `scrum-1871-tests-caminos-11` @ `814858cb4` (S3, PR #3521, aún sin mergear): el caso que es el rojo-primero vive en esa rama, y encenderlo aquí exige su fichero.

**GO del fundador:** literal «GO 1883», registrado en SCRUM-1883 c.23047 (camino de emisión: reglas 38 y 40). Alcance del GO, tal como lo trajo el orquestador: SOLO las líneas de `num()` en `src/modules/jobs/domain/albaranAFactura.ts:108`; nada más del camino.

## Qué pasaba

Lo midió S3 en SCRUM-1871 (ver `docs/master/SCRUM-1871.md`, «Defecto hallado»): el libro de lo facturado guarda `cantidad` como `Prisma.Decimal`, que es un objeto. `num()` solo convertía strings, así que con el Decimal devolvía `NaN`, el apunte se descartaba y el parte parecía sin facturar. Convertir otra vez el mismo albarán daba 201 y emitía una SEGUNDA factura con número nuevo (regla 29: esa factura ya no se borra).

## El cambio

`num()` lee también un objeto no nulo con `Number(v)` (un `Prisma.Decimal` se convierte por su `valueOf`). Ninguna otra línea del camino.

Y en los tests:
- `tests/scrum1871-caminos-11-en-banco.test.mjs`: el caso C7 «convertir OTRA VEZ el mismo parte da 409» pierde su `todo: FALTA_1883`, y el catálogo gana la mutación que devuelve `num()` a lo de antes.
- `tests/scrum419-ci-declara-lo-que-no-corre.test.mjs`: solo el comentario del inventario (la cifra, 15 gateados, no cambia: cuenta gateados, no `todo`).
- `docs/BUGS.md`: entrada `[x] SCRUM-1883`.

## ROJO primero, luego verde — contra Postgres DESECHABLE, por la ruta real

Banco: cluster propio (`initdb`, binarios de S3) en el scratchpad del job, puerto 55797, base `yaqu_1883_test`. Esquema: `migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script`, aplicado con `psql -v ON_ERROR_STOP=1` (salida 0). `LIBRO_PG_URL=postgresql://postgres@127.0.0.1:55797/yaqu_1883_test`.

| cuándo | caso | resultado |
|---|---|---|
| sin cura, C7 sin `todo` | convertir OTRA VEZ el mismo parte | ✖ **201** y segunda factura (`F260002`, «la segunda conversión del MISMO parte debía dar 409») |
| sin cura | los otros 14 del fichero | ✔ 14 · 0 saltados (el banco respondía: el rojo no es CIEGO) |
| con cura | los 15 del fichero | ✔ 15 de 15 · 0 saltados · 0 `todo` |
| con cura, sin banco | 26 ficheros que nombran `albaranAFactura`/`convertir-en-factura`/`scrum1871` + `scrum419` | 272 tests: 257 ✔ · 0 ✖ · 15 saltados (los gateados, con su motivo) |

Mutación: catálogo → `tests/scrum1871-caminos-11-en-banco.test.mjs` (`num()` sin la rama del objeto → cae «convertir OTRA VEZ el mismo parte da 409»).

## Lo que este verde NO es

- No es yaqu.app ni staging: el banco es desechable y se tira.
- No arregla la factura duplicada que ya se hubiera emitido en alguna base (regla 29: eso sería R1 o anulación, otro asunto). En producción NO HAY CLIENTES REALES aún.
- No toca otros `num()` parecidos del repositorio: el GO cubre solo éste.

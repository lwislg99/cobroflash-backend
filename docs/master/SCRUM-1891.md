# SCRUM-1891 · «fs.watch MUDO» de scrum754 caía a ratos: corría contra su propio reloj (S3, 24-dic-2026)

**Medido contra:** `origin/main` = `1223511b4719bef0e345ec744604ab5d352cf972` · 2026-12-24T01:45Z (hora de GitHub).

A9: comprobación → `tests/scrum1891-el-control-no-corre-contra-su-propio-reloj.test.mjs`
Versión: mantenimiento (SCRUM-1859)
Mutaciones: catálogo → `tests/scrum1891-el-control-no-corre-contra-su-propio-reloj.test.mjs`

## La causa

`controlPositivoDeVigilancia` (`scripts/_arbol-quieto.mjs`) crea un fichero viejo en `tests/`, hace la foto y crea y borra la
sonda. Con `fs.watch` mudo, la sonda solo se nota porque cambia el `mtime` del directorio. Si las dos escrituras caen en el
mismo paso del reloj, ese `mtime` es igual en las dos fotos y la sonda no se ve.

No es una carrera de `fs.watch`, que era la sospecha del ticket: con él apagado a propósito es cuando cae.

Función real, raíces temporales, 60 pasadas por fila:

| `fs.watch` | paso del `mtime` | caídas antes | caídas después |
|---|---|---|---|
| mudo | el real de hoy (salto mediano, 1 ms) | 2 | 0 |
| mudo | 4 ms (simulado) | 31 | 0 |
| mudo | 15,625 ms (simulado; el de Windows por defecto) | 51 | 0 |
| de verdad | los tres | 0 | 0 |

Que el ritmo de «1 de cada 3» del 2-dic saliera de un paso intermedio es **mi lectura**, no lo he medido aquel día. Otras
tandas de hoy con el reloj real dieron 0 de 100.

## La cura

Se esperan `MARGEN_MS` (25 ms) entre la foto y la sonda, más que el paso de Windows. El control exige lo mismo que antes: ver
la sonda. No se toca ninguna aserción de `scrum754`.

## Pruebas

- Prueba nueva, sin el arreglo: 11 de 12 pasadas no ven la sonda. Con él: 10 tandas seguidas en verde.
- Quitar la espera la tumba (en el catálogo). Lleva su control: con el reloj a pasos, dos escrituras seguidas comparten `mtime`.
- `scrum754` entero: 23 de 23.

## En el CI de Linux

No he corrido N pasadas allí. De los 25 últimos runs de CI en rojo, 17 tenían registro con pruebas caídas y en ninguno cae
SCRUM-754; los otros 8 no los pude leer o no tenían ninguna prueba caída. No demuestra que allí no parpadee: con un paso de
4 ms también caería. La cura cubre los dos.

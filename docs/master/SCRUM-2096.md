# SCRUM-2096 · importador: los cinco fallos que destapó el examen ampliado (S1) · rama `scrum-2096-importador-cinco-fallos`

**Medido contra:** `origin/main` = `9e6d14f60c1c09f68ad9aa5748fd7f6417fd60c9` · 2026-12-17T21:47:17Z

La rama salió de `origin/main` `d02be33e594c12560b3a4e08369986e08dffdb58`; se trajo con merge el de arriba, que no toca ningún fichero de esta rama, y después se volvieron a pasar el examen y los tests del importador.

A9: sin fallo que generalice — los cinco fallos los cazó el examen ampliado (SCRUM-2094) tal como estaba pensado: casos sintéticos con trampas que el motor no conocía.

**Qué pasaba** (los cinco casos del examen de SCRUM-2094 que no salían):
1. **«Descatalogado: Sí»** entraba como producto ACTIVO: la columna se leía como si dijera «Activo».
2. **Varias hojas:** solo se leía la primera. Con una portada delante, los clientes de la segunda hoja no entraban.
3. **Cabecera en dos filas:** un título partido en dos filas dejaba el fichero sin nombres.
4. **«Venta sin IVA»** no se reconocía como precio cuando al lado estaba «Venta con IVA»: con los dos, no entraba ninguno.
5. **NIF con «ES» delante** (`ES12345678Z`): se tiraba por mal formado.

**Qué hace ahora:**
1. Una columna titulada «Descatalogado», «Discontinuado», «Obsoleto», «Inactivo», «Baja», «De baja» o «Fuera de catálogo» se lee al revés que «Activo»: «Sí» es NO activo. También si la columna la elige la persona en la vista previa. «Activo» sigue igual.
2. Si la primera hoja no sirve (vacía, o una portada sin lista), se busca la primera que sirve para ESE importador. Al importar se lee la misma hoja que se enseñó. Una primera hoja con una lista no se cambia por otra, aunque no se entienda. Igual en `.xlsx` y `.ods`.
3. Dos filas de títulos se leen como una: el de abajo y, donde no hay, el de arriba. Una fila de cliente debajo de los títulos no se toma por títulos.
4. «Venta sin IVA» es el precio aunque al lado esté «Venta con IVA». Con solo «Venta con IVA» no se adivina: sigue la pregunta del IVA.
5. El «ES» delante de un NIF de nueve caracteres se quita, en clientes y en proveedores. Si la letra de control está mal, se sigue descartando y diciendo.

Código: `importadorClientes/motor.ts` y `odsYDocx.ts`; `importadorCatalogo/motor.ts`, `productos.ts`, `proveedores.ts` y `peticion.ts`. Ningún texto nuevo que vea el usuario, ninguna dependencia nueva, nada de esquema ni de IA.

**Lo medido** (`tests/scrum2094-examen-importador-ampliado.test.mjs`, el examen visible de SCRUM-2094):

| | Antes | Después |
| --- | ---: | ---: |
| Visible, en puntos | 2602/2854 (83,7 %) | **2744/2854 (93,6 %)** |
| Casos nuevos del examen ampliado | 76,3 % | 99,2 % |
| Casos ENTEROS | 15 | 19 |
| Los 17 casos de antes | 735/840 | 735/840 (iguales) |
| H7 | 53/184 | 53/184 (no sube) |
| H6 | 168/328 | 168/328 (no sube) |

Los cinco casos que suben (el resto, igual; ninguno baja):

| Caso | Antes | Después |
| --- | ---: | ---: |
| clientes-1 | 0/48 | 48/48 |
| clientes-2 | 0/48 | 43/48 |
| productos-1 | 0/48 | 48/48 |
| productos-3 | 46/48 · 2 inventados | 48/48 · 0 inventados |
| proveedores-2 | 29/30 | 30/30 |

- **Trinquete:** `tests/fixtures/banco-ia-importador/ampliado/ancla.json` sube esas cinco cifras, con su línea `2026-12-17 · S1 · SCRUM-2096` en el historial. Los datos del examen NO se tocan: `sha256` y `shaFichero` de cada caso, iguales (los comprueba el mismo test). La regla 6 del filtro (SCRUM-2093) tampoco se toca.
- `tests/scrum2096-importador-cinco-fallos.test.mjs`: 18 pruebas. Antes del arreglo caían 14; las otras 4 son controles negativos. Después, 18 de 18.
- Tanda del importador: 53 ficheros, 415 de 415.
- `tests/_expresiones-de-texto.json`: se declara `/^ES(?=[A-Z0-9]{9}$)/` (clase máquina: se aplica a un NIF ya pasado por `normalizarNif`). La `/\./g` de `esNumero` no lleva letras y el catálogo no la pide. `scrum1325b`, 10 de 10.
- `tests/_xlsx-de-prueba.mjs`: `xlsxDe(...hojas)` admite varias hojas.
- `scrum1194d`: se declaran los dos pares de `AL_REVES` (analizar y ejecutar de productos). No es la forma de SCRUM-1136: son palabras que se buscan en el título de una columna del fichero, no un valor que el cuerpo traiga ni que una pantalla deba ofrecer.
- `scrum836`: tres mutaciones ajenas apuntaban a código que esta rama cambió. Se re-anclan al código nuevo, con el mismo efecto: dos de `scrum1956r` (la condición suma `enDosFilas`) y una de `scrum2050` (el NIF se lee con `nifDe`). `mutar-un-catalogo`: 1956r 6 de 6, 2050 4 de 4.

Mutaciones: catálogo → `tests/scrum2096-importador-cinco-fallos.test.mjs` (7 de 7 caen)

**Fuera de alcance (ticket aparte; piden texto nuevo, y el texto lo firma el fundador):**
- Avisar de qué hoja se ha leído, o de que el libro tiene más hojas.
- Una etiqueta de «Descatalogado» en la vista previa, para que la persona vea que la columna se ha leído al revés.

**Límites (A18):**
1. clientes-2 se queda en 43/48: el código postal y la ciudad están en celdas COMBINADAS hacia abajo, y no se rellenan en las filas de debajo. Es otro arreglo.
2. Una hoja OCULTA puede elegirse como la que sirve.
3. Una primera hoja con una lista que no se entiende NO se cambia por otra: es a propósito (mejor preguntar que leer otra hoja sin decirlo).
4. H6 y H7 no suben: sus fallos no son estos cinco.
5. QA en yaqu.app tras el despliegue: la hace el orquestador.

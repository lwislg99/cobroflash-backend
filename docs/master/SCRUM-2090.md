# SCRUM-2090 · importador de proveedores: reconocer teléfono, correo y NIF también por su contenido (S1) · rama `scrum-2090-catalogo-por-contenido`

**Medido contra:** `origin/main` = `198af42dc36be951019b7b546541d5dc3ebb681a` · 2026-12-17T19:07:53Z (cabecera `Date:` de GitHub).

A9: sin fallo que generalice — mi control de «códigos que engañan» llevaba dos columnas de códigos en el mismo fichero: competían entre sí y ninguna ganaba, con la regla o sin ella. Lo cazó la mutación que no caía. Separados en un fichero cada uno, en el test y en el medidor, salieron los dos límites de abajo.

**Qué pasaba:** el importador de productos y proveedores solo reconocía una columna por su título. «Tfnos», «E-mial» o «Tax ID» quedaban en
`ignorar`. Y si no conocía dos títulos, no encontraba la fila de títulos: esa fila contaba como un dato más.

**Qué hace ahora, solo en proveedores:**
- Una columna de título desconocido es teléfono, correo o NIF si lo es la mayoría estricta de sus celdas escritas. Sin título, tienen que
  serlo todas, y dos como mínimo. Es la regla que clientes sigue desde SCRUM-1956e.
- Si ya hay una columna de título conocido para eso, manda ella. Si dos valen para lo mismo («Tel. fijo» y «Tel. oficina»), ninguna: lo dice la persona.
- Si no se conocen dos títulos, la fila de títulos es la primera con dos celdas escritas que rotula las columnas de datos de debajo.
- Para decidir que una columna es el teléfono, el número tiene que ser español o llevar su «+». Un código de barras no lo es.
- En productos no cambia nada: el precio y el IVA los sigue diciendo la persona.
- **El código postal queda fuera:** `Provider` no tiene dónde guardarlo. Añadirlo sería cambiar el esquema.

**Lo medido** (`docs/master/evidencias/SCRUM-2090/medir.mjs`: el mismo motor sin la regla y con ella):

| Ficheros | Columnas que hay | Antes | Después | Mal puestas |
| --- | ---: | ---: | ---: | ---: |
| Banco del importador de clientes (16, títulos no escritos para esta tarea) | 47 | 31 | 45 | 0 |
| Listas de proveedores inventadas aquí (10, con trampas) | 14 | 2 | 13 | 2 |

- La fila de títulos, que antes no veía, la encuentra en 3 ficheros del banco y en 3 de los inventados.
- Son ficheros sintéticos: no se ha medido con la lista de un proveedor real. Tampoco con `holdout4b`, que es un .xlsx.
- `tests/scrum2090-proveedores-por-contenido.test.mjs`: antes del cambio caían 3 de 8; ahora pasan los 8. Mutaciones: 6 de 6 caen, y 4 de 4 en el de `scrum2050-importar-proveedores`.
- Los tests que nombran el importador, proveedores o productos, más los guards sueltos: 111 ficheros, 1.033 tests. Cayeron 2: un teléfono de
  prueba mío sin su `+34` (SCRUM-262, corregido y en verde) y `scrum2050d` ⓪, que cae igual sin este cambio (SCRUM-2087). La tanda entera la corre el CI.

Mutaciones: catálogo → `tests/scrum2090-proveedores-por-contenido.test.mjs`

**Resto (A18):**
1. Las dos mal puestas son límites conocidos: un número de cliente de nueve cifras que empieza por 6, 7, 8 o 9, y un «Fax» cuando no hay ninguna
   columna de teléfono. Los dos se tomarían por el teléfono. La persona lo ve y lo cambia en la vista previa. Al importador de clientes le pasa lo mismo.
2. Un nombre con título desconocido («Nom», «Supplier») lo sigue eligiendo la persona: por dentro no se puede comprobar.
3. QA en yaqu.app en la cuenta +qa/46, tras el despliegue: `docs/master/evidencias/SCRUM-2090/destino-qa-2090.mjs` (solo analizar, no escribe).

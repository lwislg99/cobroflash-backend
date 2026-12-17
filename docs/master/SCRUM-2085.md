# SCRUM-2085 · importador de clientes: el fichero roto y el «.xls» que por dentro es HTML (S1) · rama `scrum-2085-clientes-fichero-roto-y-xls-html`

**Medido contra:** `origin/main` = `198af42dc36be951019b7b546541d5dc3ebb681a` · 2026-12-17T18:49:28Z (cabecera `Date:` de GitHub).

A9: sin fallo que generalice — escribí un control («un fallo de la base sigue siendo 500») que no puede ocurrir: la ruta ya convierte ese fallo en `error_al_guardar` por fila. Se vio al correrlo y se quitó, en vez de forzar un doble que no existe en el producto.

**Qué pasaba** (reproducido por HTTP contra `dist/app.js`, antes de tocar nada):
- Un .xlsx cortado por la mitad, en clientes: **500** `internal_error`. En productos y proveedores, `fichero_ilegible`.
- Un «.xls» que por dentro es HTML: **200**, con la etiqueta `<table border="1">…` como si fuera el nombre de un cliente.

**Qué hace ahora:**
- `leerFichero` lanza `FicheroIlegible` cuando el fichero es de los que sabemos leer y está roto. Las dos rutas de clientes
  (analizar y ejecutar) contestan `fichero_ilegible`, como productos y proveedores. Eso incluye el fichero que se hincha al
  abrirlo, que también daba 500.
- Lo que empieza por una etiqueta de página o de hoja XML de Excel 2003 contesta `formato_no_admitido`, en los tres
  importadores, porque el lector es el mismo. Se mira el principio del contenido y solo etiquetas conocidas: un CSV que empieza
  por «<Nombre>» o que lleva HTML en una celda se sigue leyendo.
- Los textos ya están firmados (SCRUM-2050 c.23629). Aquí no hay ninguno nuevo: el servidor contesta códigos.

**Lo medido:**
- `tests/scrum2085-clientes-fichero-roto-y-xls-html.test.mjs`: en la base caen los 2 casos y pasa el control; ahora 3/3. Cada caso
  recorre los tres importadores, en analizar y en ejecutar, y comprueba que no se escribe nada.
- `tests/scrum1956t-…`: 8/8. Cambia una aserción a propósito: el fichero que se hincha pasa de 500 a `fichero_ilegible`.
- Mutaciones: 5 de 5 caen en el catálogo nuevo y 7 de 7 en el de `scrum1956t`.
- Los tests que nombran el importador o su ruta, más los guards sueltos: 89 ficheros, 754 tests, 744 pasan, 9 saltan y 1 cae: `scrum2050d` ⓪, que ya caía en `main` (SCRUM-2087, S2). La tanda completa de vecinos no terminó: el sistema la paró por falta de memoria. La cubre el CI.
- `tests/_expresiones-de-texto.json`: declarada la expresión nueva, que pedía SCRUM-1325.

Mutaciones: catálogo → `tests/scrum2085-clientes-fichero-roto-y-xls-html.test.mjs`

**Resto (A18):**
1. La pantalla de clientes (`public/dashboard/js/importadorVistaPrevia.js`, S2) no tiene caso para `fichero_ilegible`: enseña su frase
   general, «No hemos podido leer el archivo.», hasta que S2 ponga el texto firmado.
2. Un texto en UTF-16 se sigue leyendo mal, sea CSV o HTML. Es anterior a este ticket.
3. QA en yaqu.app en la cuenta +qa/46, tras el despliegue: `docs/master/evidencias/SCRUM-2085/destino-qa-2085.mjs` (solo analizar, no escribe).

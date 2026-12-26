# Importador de productos y proveedores: errores y preguntas

**Aprobado por el orquestador por delegación del fundador** el 2026-12-15 — SCRUM-2050 comentario 23629.

Los errores del servidor llegan como código; la pantalla pone el texto. `{max}`, `{cabecera}`, `{valor}`,
`{valor leído como miles}` y `{valor leído como decimal}` son huecos que rellena la pantalla con lo que trae el
archivo; el resto es literal. Cuatro de los errores llevan el mismo texto que ya estaba firmado en clientes.

## Errores, literal

> No hemos recibido ningún archivo. Vuelve a elegirlo.

> Este archivo no lo podemos leer. Guárdalo como Excel (.xlsx) o CSV y vuelve a subirlo.

> No hemos podido leer el archivo. Ábrelo en Excel, guárdalo otra vez y vuelve a subirlo.

> El archivo está vacío.

> El archivo tiene más de {max} filas. Pártelo en varios.

> Revisa las columnas: falta el nombre o el precio, o hay una puesta dos veces.

> Revisa las columnas: falta el nombre o hay una puesta dos veces.

> Algo ha fallado con las filas que quitaste. Vuelve a cargar la vista previa.

> Elige qué IVA llevan los precios.

> Dinos si el punto separa los miles o los decimales.

> El archivo ha cambiado desde la vista previa. Vuelve a subirlo.

## Preguntas y respuestas, literal

> Los precios de “{cabecera}”, ¿llevan el IVA dentro?

> Sí, con IVA

> No, sin IVA

> ¿Qué IVA llevan los precios de tu tarifa? Lo quitamos para guardar el precio sin IVA.

> En “{valor}”, ¿el punto separa los miles o los decimales?

> Miles: {valor leído como miles} €

> Decimales: {valor leído como decimal} €

## Dónde se pinta

- `public/dashboard/js/importadorCatalogo.js`, desde Productos y desde Proveedores.
- Lo mide `tests/scrum2050d-pantalla-importador.test.mjs`.

# Importador de productos y proveedores: botones, columnas, motivos y dudas

**Aprobado por el orquestador por delegación del fundador** el 2026-12-17 — SCRUM-1656 comentario 23743.

Sobre la propuesta de S2 del 17-dic: c.23629 firmó los errores y las preguntas, pero no los rótulos, ni los motivos
de fila, ni las dudas. Firmado por el orquestador con la delegación general del 17-nov, con un cambio: «{columna} **es**
demasiado larga». «Email», como en clientes. `{n}` y `{valor}` son huecos que rellena la pantalla.

## Botones y títulos, literal

> ⬆ Importar productos

> ⬆ Importar proveedores

> ⬆ Importar productos desde CSV o Excel

> ⬆ Importar proveedores desde CSV o Excel

> Importar 1 producto

> Importar {n} productos

> Importar 1 proveedor

> Importar {n} proveedores

## Columnas, literal

> Nombre

> Descripción

> Precio sin IVA

> Precio con IVA

> Coste

> Referencia (SKU)

> Referencia del proveedor

> Unidad

> Activo

> Razón social

## Motivos de una fila que no entra, literal

> No tiene precio

> El precio no se entiende

> El precio tiene más de dos decimales

> No sabemos si el punto separa miles o decimales

> Falta decir qué IVA lleva el precio

> El precio es cero o negativo

> El precio es demasiado grande

> Está encima de la fila de los títulos

> Ya estaba en tu catálogo

> Ya estaba en tus proveedores

## Dudas de una fila que sí entra, literal

> Revisa: el coste es mayor que el precio ({valor})

> Revisa: el coste no se entiende, se importa sin él ({valor})

> Revisa: no sabemos si está activo, se importa como activo ({valor})

> Revisa: Referencia (SKU) es demasiado larga, se importa sin ella ({valor})

> Revisa: Referencia del proveedor es demasiado larga, se importa sin ella ({valor})

> Revisa: Unidad es demasiado larga, se importa sin ella ({valor})

> Revisa: teléfono no válido, se importa sin él ({valor})

> Revisa: email no válido, se importa sin él ({valor})

## La pregunta del separador, cuando el archivo trae coma, literal

> En “{valor}”, ¿la coma separa los miles o los decimales?

## Dónde se pinta

- `public/dashboard/js/importadorCatalogo.js`; los dos botones, en `productsView.js` y `providersView.js`.
- Lo mide `tests/scrum2050d-pantalla-importador.test.mjs`.

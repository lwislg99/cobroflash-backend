# SCRUM-2184 — Un producto se encuentra también por su código y por la referencia del proveedor

**Puesto:** ayudante del orquestador · **Rama:** `scrum-2184-buscar-por-codigo` · 23-dic-2026
**Medido contra:** `origin/main` = `d34b95b16e641a405b6486a917be52a48d60e0b7` · 2026-12-23T22:09:32Z
**Skill UI:** cargada
A9: sin fallo que generalice — `sku` y `supplierRef` llegaron en SCRUM-1008 y nadie los enganchó a los dos buscadores.
Mutaciones: catálogo → `tests/scrum2184-lista-por-codigo.test.mjs`

## Qué pasaba

El producto guarda `sku` y `supplierRef`, pero el buscador del presupuesto sólo miraba el nombre, y el de la lista
de Productos, el nombre y la descripción. Teclear el código no sacaba nada.

## Qué cambia

- **Servidor** (`searchProducts`): busca también por el código y la referencia, enteros o por el principio, sin mirar
  mayúsculas. El código exacto sale el primero y la referencia exacta, detrás. Lo usan el presupuesto rápido del Inicio
  y el editor de presupuestos, que pintan la respuesta en el orden en que llega.
- **Lista de Productos**: el mismo criterio, en el navegador.

Sin cambio de esquema ni de textos.

**El tope de 10 pasa a ser de 15 en un caso.** Los que casan por nombre son los de antes, hasta 10. Si ya llenan la
lista y además hay productos que casan sólo por código, se añaden hasta 5. Con un tope fijo de 10 había que elegir entre
quitar resultados por nombre o no enseñar el código que se está tecleando, y la aceptación pide las dos cosas.

**El técnico recibe las mismas claves que antes** en el buscador: id, nombre, descripción, precio, IVA, proveedor (id) y
activo. Sin coste. El código no se añade a la respuesta. La lista ya le mandaba `sku` y `supplierRef`, y no se toca.

**Sin cobertura** no hay búsqueda de productos: `/admin/` va siempre a la red (`public/sw.js`).

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Un código o una referencia, entera o el principio, saca el producto en el buscador del presupuesto | `tests/scrum2184-buscar-por-codigo.test.mjs` (por la ruta, contra Postgres) |
| … y en la lista | `tests/scrum2184-lista-por-codigo.test.mjs` (la pantalla montada, admin y técnico) |
| La coincidencia exacta de código sale la primera, también con más de 10 resultados | los dos ficheros |
| Buscar por nombre sigue igual | los dos ficheros; el de servidor compara con la consulta de antes |
| Siempre filtrado por `req.merchantId` | `tests/scrum2184-buscar-por-codigo.test.mjs`, con dos empresas |
| Al técnico no le llega coste ni margen de más | `tests/scrum2184-buscar-por-codigo.test.mjs`, con sesión de técnico |
| La prueba falla antes del arreglo, en las dos mitades | 9 de 10 en rojo sobre el código de `main`; la décima es «por nombre sigue igual» en la lista, y tiene que pasar antes y después |
| Visto en yaqu.app | NO HECHO → al desplegar, con una cuenta de +qa |

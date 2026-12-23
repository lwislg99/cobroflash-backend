# SCRUM-2185 · Actualizar los precios de los productos que ya existen al volver a importar una tarifa: el servidor (S1, 23-dic-2026)

**Medido contra:** `origin/main` = `b0f509d668885bfcb5d99091012d6152cbc3a30c` · 2026-12-23T22:40:13Z

Propuesta en c.24442, aprobada en c.24443. Las dos acciones del registro de actividad y qué pasa con los productos
nuevos, en SCRUM-1656 c.24451. Aquí va el servidor; la pantalla es de S2 y lleva los textos firmados.

**Cambia precios de clientes: no se empuja sin el sí escrito del fundador.** Sin esquema nuevo, y sin tocar nada del
camino de emisión.

## Qué hace

Importar sigue saltando lo que ya existe. Aparte, y siempre con un sí explícito:

1. **Comparar** (no escribe): qué productos casan con el archivo, y el antes y el después de cada uno.
2. **Actualizar**: cambia el precio y el coste de los marcados, si siguen teniendo el «antes» que la persona vio.
3. **Deshacer** la última actualización, sin pisar lo que alguien haya cambiado después.

Casa por código, por referencia del proveedor o por nombre, sin contar mayúsculas ni espacios. Si encaja más de un
producto, o dos filas van al mismo, no se propone nada.

## Contrato para la pantalla (S2)

Las tres rutas son POST, de administrador, y contestan los errores como `{ error }`.

### `/admin/products/import/comparar`

Recibe lo mismo que `/import/analizar` (`fichero`, y si los hay `mapeo`, `excluidas`, `iva`, `decimal`,
`codificacion`), más `precioEs`: `'coste'` («Lo que yo pago»), `'venta'` («Lo que yo cobro») o nada si no ha contestado.
El `mapeo` admite un archivo sin precio, con el nombre y el coste.

| campo | qué es |
|---|---|
| `huella`, `hoja`, `mapeo` | para mandarlos de vuelta al actualizar |
| `preguntaPrecio` | si hay que enseñar «¿Qué es el precio de este archivo?». Es `false` si el archivo solo trae el coste |
| `precioEs` | lo contestado, o `null`. Con la pregunta sin contestar, `productos` va vacío |
| `emparejados` | cuántos productos casan. Sirve para saber si se enseña el bloque antes de contestar |
| `productos[]` | los que cambiarían: `id`, `fila`, `nombre` (el del catálogo), `nombreEnArchivo`, `antes` y `despues` (`{ precio, coste }`, `coste` puede ser `null`), `avisos`, `dudas` |
| `productos[].avisos` | `cambio_grande` · `bajo_coste` · `nombre_distinto` |
| `noTocados[]` | `fila`, `nombre` y `motivo`: `varios_candidatos` · `repetido_en_el_fichero` |
| `sinCambios`, `nuevos` | cuántos |
| `filasQueYaEstan` | filas que ya están en el catálogo, también las dudosas |

### `/admin/products/import/actualizar`

El mismo cuerpo, con `huella` y `mapeo` obligatorios, y `marcados: [{ id, antes, despues }]` copiados tal cual de
`productos`. Contesta `{ ok, lote, actualizados, noActualizados: [{ id, motivo }] }`, con motivo `cambio_entre_medias` o
`error_al_guardar`. `lote` es `null` si no cambió nada; si no, sirve para deshacer.

Errores 400: `falta_que_es_el_precio`, `nada_marcado`, `marcados_no_validos`, `precio_es_no_valido`, y los de siempre
(`mapeo_no_valido`…). Error 409: `fichero_distinto`.

### `/admin/products/import/actualizar/deshacer`

Recibe `{ lote }` y contesta `{ ok, devueltos, noDevueltos }`. Errores: 400 `sin_lote`; 409 `no_es_la_ultima` y
`ya_deshecha`; 500 `error_al_guardar`, que se puede repetir (sigue por donde se quedó).

### `/admin/products/import/ejecutar`, dos cosas

- **Mandarle `precioEs`.** Con `'coste'`, los productos nuevos no entran y salen `rechazada` con `sin_precio`: si no,
  entrarían con lo que se paga como precio de venta. Si el archivo trae además el precio de venta, la persona pone la
  columna de compra en «Coste» y la de venta en «Precio», y contesta «Lo que yo cobro».
- **Mandarle `filasQueYaEstan` dentro de `excluidas`.** El alta solo mira el nombre, así que un producto con el mismo
  código y el nombre retocado por el proveedor seguiría entrando repetido.

## Decisiones de construcción

- **Con «Precio» y «Coste» en el archivo, el coste es el de la columna «Coste»**, también si el precio es «Lo que yo pago».
- **El «después» también viaja y se comprueba.** Con solo el «antes», un nombre cambiado entre medias podría llevar el
  producto a otra fila y a un precio que nadie vio.
- **El apunte va en la transacción del cambio**, por bloques de 200, y guarda los importes de antes: de ahí sale el
  deshacer. Lleva el número de producto, sin nombres.
- **La hoja de un libro es la misma que al importar.** Solo si ninguna sirve para altas se busca una con el coste.

## Pruebas

| qué | dónde |
|---|---|
| presupuesto, factura y plantilla idénticos después de actualizar y de deshacer | `tests/scrum2185-actualizar-precios-en-base.test.mjs` |
| solo lo marcado y lo que siga como se vio; nada de otro negocio; sin apunte no hay cambio; dos bloques; deshacer | el mismo |
| cómo casa, las dudas, la pregunta del precio, el archivo solo con coste, los avisos, la hoja | `tests/scrum2185-comparar-precios.test.mjs` |
| las tres rutas, solo para administradores | `tests/scrum365-permisos-tarifario.test.mjs` |

En `scrum2050-importar-tarifa`, el ancla de la primera mutación sigue a la línea que se ha movido a `signoDeLaTarifa`:
muta lo mismo y sigue tumbando el mismo test.

Mutaciones: catálogo → `tests/scrum2185-comparar-precios.test.mjs` (4 de 4 caen)
Mutaciones: catálogo → `tests/scrum2185-actualizar-precios-en-base.test.mjs` (3 de 3 caen)
Mutaciones: catálogo → `tests/scrum2050-importar-tarifa.test.mjs` (7 de 7 caen)

## Qué falta

- El sí escrito del fundador para empujar.
- La pantalla (S2), con los textos firmados en c.24443.

A9: sin fallo que generalice — una mutación sobrevivió en la primera pasada y destapó un caso sin probar (precio y coste en el archivo, sin contestar); el caso está ya en el test.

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

## SCRUM-2185b · La pantalla: «Ya están en tu catálogo» (S2, 24-dic-2026)

Construida sobre la rama del servidor (`8e01bd075`); suben juntas. Cambia precios de clientes: sube con el sí escrito del
fundador, «sube el 2185», uuid c71dc572-ccc0-4e8a-8a48-370b75ffc053, 2026-12-23T23:29:47.917Z.

**Skill UI:** cargada

Textos: `docs/microcopy/2026-12-23-SCRUM-2185-actualizar-precios.md` (SCRUM-2185 c.24443 y c.24466).

### Qué hace

- Al importar una tarifa sale un bloque con los productos que ya están: precio, coste y margen, antes y después. Las
  casillas nacen sin marcar y el botón, apagado.
- «¿Qué es el precio de este archivo?» nace sin respuesta. Sin contestarla no hay lista ni botón. Cambiar la respuesta o
  una columna desmarca lo marcado, porque el «después» es otro.
- Un archivo que solo trae el coste ya no pide revisar las columnas si algún producto casa: sirve para actualizar.
- La vista previa cuenta como ignorados los que ya están, también los que solo casan por el código. Antes decía
  «se importarán 4» y luego creaba 1.
- Con «Lo que yo pago», los nuevos salen rechazados en la propia vista previa.
- «Deshacer la actualización» pregunta antes. Importar los nuevos no quita el bloque ni el deshacer.

### Decisiones de construcción

- **A las filas excluidas se añaden las repetidas del archivo.** Si se quita la primera porque ya está, el servidor daría
  por nueva a su repetida, y entraría algo que la vista previa no había contado.
- **El servidor llama «La has dejado fuera» a lo que esta pantalla excluye.** En el resultado se dice el motivo de verdad.
- **Si el servidor compara otra hoja del libro, no se enseña el bloque** y se dice que no se ha podido comprobar: las
  columnas que ve la persona son de una hoja concreta. Puede pasar en un libro de varias hojas en el que solo una trae el
  coste y ninguna el precio.
- **Repetir «Deshacer» tras un fallo es seguro:** cada bloque deshecho deja su apunte y no se vuelve a tocar
  (`deshacerActualizacion`), que era la condición para usar «Vuelve a intentarlo».

### Pruebas

| qué | dónde |
|---|---|
| sin marcar, sin respuesta, solo lo marcado; importar sin repetir; solo coste; deshacer; fallos; textos | `tests/scrum2185b-pantalla-actualizar-precios.test.mjs` |
| lo de antes del importador sigue igual | `tests/scrum2050d-pantalla-importador.test.mjs` (su doble del servidor ahora también compara) |
| a 390 y 1280: nada se sale, y en el móvil casillas y botones de 44 px o más | `docs/master/evidencias/SCRUM-2185b/capturas.mjs` |

Mutaciones: catálogo → `tests/scrum2185b-pantalla-actualizar-precios.test.mjs` (7 de 7 caen)

### Qué falta

- El sí escrito del fundador, y subirla junto al servidor o después.
- Verla en yaqu.app con la cuenta de pruebas.

### Los tres rojos del CI de #3905 (24-dic-2026)

Los tres se arreglan en lo nuevo de esta rama; ningún guard ni tope cambia.

- `scrum1306` y `scrum553`: la prueba nueva buscaba su ficha por el final de la ruta y pegaba el `>` de una etiqueta.
- `scrum601` (173 en vez de 172): el censo casa por NOMBRE. La función `YA.boton` de esta pantalla le hacía contar la clave
  `boton` de `presupuestoDelTrabajo.js` («Factura del trabajo»), que ya existía. Se llama ahora `rotuloActualizar`: 172, sin
  ningún texto que entre ni salga, medido por conjuntos contra `origin/main` b92d000f1.

El fundador autorizó cambiar esa cifra a 173 («sube el 2185 y cambia esa prueba», uuid 4b3e679a-5106-4224-a9cb-d5c6abbde958).
**Ese permiso queda SIN USAR:** se pidió con una causa equivocada (S2 culpó al texto «Tus presupuestos y facturas ya hechos no
cambian…» sin medirlo). La cifra sigue en 172 y la prueba no se toca.

A9: sin fallo que generalice — la prueba destapó que, después de importar, contestar la pregunta del precio rompía la pantalla (buscaba la vista previa, que ya no está); arreglado y dentro del caso ②.

# SCRUM-2185c · Un producto repetido en el archivo se nombra una vez

**Medido contra:** `origin/main` = `3a0520fd146e920a5abd1de84b3e79880fa1bdcb` · 2026-12-24T02:44:49Z

A9: comprobación → `tests/scrum2185b-pantalla-actualizar-precios.test.mjs`

Mutaciones: catálogo → `tests/scrum2185b-pantalla-actualizar-precios.test.mjs` (una más, la de este caso).

**Skill UI:** no cargada · se quita una línea repetida; ni texto, ni estilo, ni componente nuevos

S3 lo vio en yaqu.app (comentario 24556): un producto repetido en la tarifa salía dos veces seguidas en «No lo cambiamos».
El servidor manda una entrada por fila; la pantalla dice ahora una vez cada nombre con su motivo. Si las filas repetidas
llevan nombres distintos salen todas, porque la persona busca por el nombre de su archivo. Ningún texto cambia.

**No hecho aquí:** «Entraron 8 filas» con 7 productos. El número lo da el servidor (`motor.ts`, `recuento.entrada`), que
cuenta también la fila de títulos: es de S1.

| aceptación | dónde se ve |
|---|---|
| El repetido sale una vez | `tests/scrum2185b-pantalla-actualizar-precios.test.mjs`, caso SCRUM-2185c |
| El recuento cuenta solo productos | NO HECHO → S1 |
| Visto en yaqu.app | NO HECHO → al servirse, S3 |

# SCRUM-2185d · Cuatro mutaciones que el meta-guard no podía juzgar, juzgadas sin base

**Medido contra:** `origin/main` = `23fa5f7869b8e2350e44bc77927b27ff8ecd71a4` · 2026-12-24T05:01:18Z

A9: sin fallo que generalice — la primera versión de la prueba nueva esperaba la clave en `null` y la supresión la deja tapada con su texto; se vio al correrla, antes del commit.

Mutaciones: catálogo → `tests/scrum2185-actualizar-precios-en-base.test.mjs`

Mutaciones: catálogo → `tests/scrum2151b-conexiones-en-base.test.mjs`

El meta-guard corre sin Postgres (SCRUM-812). Las tres mutaciones de `actualizarPrecios.ts` y la de `supresionMerchant.service.ts`
estaban declaradas sobre casos que piden `LIBRO_PG_URL`: allí se saltan y las cuatro salían CIEGAS (comentario 24721, run 51506174005).

Cada mutación sigue declarada, con el mismo texto, y muere ahora en un caso «sin base» del mismo fichero. El doble en memoria
filtra por TODO lo que pide el `where` y deshace si la transacción falla; si no hiciera las dos cosas, la mutación no se vería.
Los casos contra Postgres no se tocan y siguen en el check obligatorio. No cambia nada de `src/`.

**Límite.** El doble compara el importe como texto («10.00»), que es como lo manda el código. Que Postgres lo compare igual con
un `Decimal` lo mira el caso contra la base, no éste.

| aceptación | dónde se ve |
|---|---|
| Cada mutación muere en un test que corre sin base | los cuatro casos «sin base» de los dos ficheros de arriba |
| No se quita ninguna declaración sin sustituto | 3 y 3 declaraciones, las mismas que en `main`; solo cambia `cae` en cuatro |

# SCRUM-2185e · El recuento de una tarifa no cuenta la fila de títulos

**Medido contra:** `origin/main` = `c560a8d5783f8f25631a1210b6ee0e5e29cf3d6c` · 2026-12-24T05:12:42Z

A9: comprobación → `tests/scrum2050-importar-tarifa.test.mjs`

Mutaciones: catálogo → `tests/scrum2050-importar-tarifa.test.mjs`
Mutaciones: catálogo → `tests/scrum2185b-pantalla-actualizar-precios.test.mjs`

**Skill UI:** no cargada · solo cambia un número que ya se enseñaba; ni texto, ni estilo, ni componente nuevos

Es el punto 1 de SCRUM-2185c: «Entraron 8 filas» con 7 productos en el archivo (S3, comentario 24556). La fila de títulos
(o las dos, si van en dos filas) sigue en `filas` con su motivo, pero ya no suma en «Entraron» ni en «ignoradas»: ni en la
vista previa, ni en el resultado, ni en el apunte de la importación. Vale para productos y para proveedores, que comparten motor.

- La pantalla rehacía el recuento por su cuenta y sacaba de él el tope de «Fila de los títulos». Las dos cosas van aquí: sin
  la segunda, en un archivo corto no se podría elegir la última fila.
- Cambian de cifra las pruebas que fijaban la cuenta de antes (una menos en «entrada» y en «ignoradas»). Siguen exigiendo la
  cifra exacta.
- **No cambia:** la importación de clientes tiene su propio motor y sigue contando su fila de títulos. La lista de motivos del
  resultado sigue diciendo la fila de títulos aparte.

| aceptación | dónde se ve |
|---|---|
| El recuento cuenta solo productos | `tests/scrum2050-importar-tarifa.test.mjs`, caso SCRUM-2185e |
| La vista previa y el resultado dicen lo mismo | `tests/scrum2185b-pantalla-actualizar-precios.test.mjs`, caso ② |
| Visto en yaqu.app | NO HECHO → al servirse, S3 |

**Permiso para cambiar esas cuatro pruebas y subirlo:** escrito por el fundador en la ventana del orquestador,
2026-12-24T12:34:17Z, uuid `5ed139b9-4bdb-43dc-bee2-339d51bf9b49`: «sí a las siete: la consultoría con sus vigilantes, las tres
huellas de Hacienda en pruebas, el libro y el parte, los dos textos, el recuento del importador, la hora del albarán y el total
del correo, con sus pruebas». Repetido suelto después: «sí, sube el recuento del importador y cambia esas cuatro pruebas».
Alcance (tarjeta `recuento-importar-24dic`): las cifras de `scrum2050-importar-proveedores`, `scrum2050-importar-tarifa`,
`scrum2050d-pantalla-importador` y `scrum2185b-pantalla-actualizar-precios`. Ninguna otra prueba existente cambia.

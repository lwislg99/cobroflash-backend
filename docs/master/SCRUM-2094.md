# SCRUM-2094 · YaQu IA 1.6, paso 2 (PR 1 de 4): casos nuevos del examen del importador (S5) · rama `scrum-2094-casos-importador`

**Medido contra:** `origin/main` = `0dc4b99b5c3ba38037e30bfd54133376d00367a0` · 2026-12-17T20:45:01Z (cabecera `Date:` de GitHub).

Versión: Tu IA (SCRUM-1936)

Mutaciones: catálogo → `tests/scrum2094-examen-importador-ampliado.test.mjs`

A9: sin fallo que generalice — nada salió mal que pida una norma nueva.

Hijo de SCRUM-2092, por encargo del orquestador de Luis. Solo examen: no se toca el motor, ni el umbral, ni una pantalla,
ni el esquema. Todo es sintético y escrito a mano. Ninguna IA de fuera ha generado ni visto un caso, y no hay
dependencias nuevas.

## En corto

1. **Entran 18 casos: 13 visibles y 5 a ciegas.** El examen del importador pasa de 23 a 41 casos, y por primera vez
   pregunta productos y proveedores.
2. **La nota baja al ampliarlo, y eso es lo que se buscaba:** los casos visibles pasan del 89,3 % al 83,7 % de media. Los 5
   ciegos nuevos dan un 33,5 %.
3. **Hay dos huecos en los que el profesional se queda sin nadie importado:** un Excel con los clientes en la segunda hoja
   (0 de 6, y no se arregla corrigiendo una columna) y una cabecera en dos filas (0 de 6).
4. **Corregir una columna salva casi todo en productos:** de 0 a 48 de 48 en la tarifa con «Venta sin IVA».

## Antes y después

La nota es la media por caso: **cada caso pesa lo mismo**, tenga 3 filas o 200. Se añade porque la cartera de 200 clientes
vale ella sola 1.600 puntos, y sumando puntos la cifra habría subido al 91,2 % sin que nada mejorase.

| conjunto | casos | salen enteros | nota media | con una corrección | puntos |
|---|---|---|---|---|---|
| **Antes**, en el repo | 17 | 7 | 89,3 % | 93,1 % | 735/840 |
| nuevos de clientes | 5 | 3 | 60,0 % | 75,4 % | 1640/1736 |
| nuevos de productos | 4 | 2 | 74,0 % | 99,0 % | 126/176 |
| nuevos de proveedores | 4 | 3 | 99,2 % | 99,2 % | 101/102 |
| **Después**, en el repo | 30 | 15 | **83,7 %** | 91,8 % | 2602/2854 |
| ciegos de antes (H6) | 6 | 0 | 52,1 % | 83,0 % | 168/328 |
| ciegos nuevos (H7) | 5 | 0 | **33,5 %** | 95,5 % | 53/184 |

Estas cifras son **sin modelo**. Los casos nuevos no tienen respuesta grabada del modelo: para grabarla hace falta el
adaptador local (SCRUM-1930). Hasta entonces, estos casos miden el importador, no si el modelo aporta.

## Los 13 casos visibles

La respuesta esperada (`ESPERADO`) y el porqué (`PORQUE`) van dentro de cada fichero, en
`tests/fixtures/banco-ia-importador/ampliado/`.

| caso | qué pone a prueba | hoy | con una corrección |
|---|---|---|---|
| `clientes-1` | Excel de tres hojas, con los clientes en la segunda | **0/48** | 0/48 |
| `clientes-2` | celdas combinadas y cabecera en dos filas | **0/48** | 37/48 |
| `clientes-3` | `.ods` de LibreOffice, nombre y apellidos separados, CP sin su cero | 40/40 | 40/40 |
| `clientes-4` | 200 clientes por páginas, con seis repetidos y un total | 1600/1600 | 1600/1600 |
| `clientes-5` | no es de clientes: inventario de herramienta con teléfonos | nadie, que es lo correcto | igual |
| `productos-0` | control: tarifa limpia | 32/32 | 32/32 |
| `productos-1` | coste, venta sin IVA y venta con IVA; un precio «consultar» | **0/48** | 48/48 |
| `productos-2` | Excel que guarda 8,47 como `8.4700000000000006`; código de barras | 48/48 | 48/48 |
| `productos-3` | tienda en línea: decimales con punto, comillas y «Descatalogado» | 46/48 | 46/48 |
| `proveedores-0` | control: lista limpia | 18/18 | 18/18 |
| `proveedores-1` | el fax antes que el teléfono, cuenta bancaria y web | 30/30 | 30/30 |
| `proveedores-2` | NIF escritos a mano: con «ES», con puntos, en minúsculas | 29/30 | 29/30 |
| `proveedores-3` | libro de facturas de compra: cuatro proveedores en nueve líneas | 24/24 | 24/24 |

**Lo que falla hoy** (medido; no se arregla aquí, porque es del motor):

- `clientes-1`: solo se lee la primera hoja, que es la portada. La vista previa rechaza sus 4 filas y no avisa de que hay más.
- `clientes-2`: toma como cabecera una sola fila, la de «Móvil» y «Email», y «Cliente» y «NIF» están en la primera.
- `productos-1`: no reconoce «Venta sin IVA» como precio. Pierde los 6 artículos, pero una corrección los salva.
- `productos-3`: 🔴 los dos artículos descatalogados entran como **activos**. Es el único dato equivocado que entra sin avisar.
- `proveedores-2`: el NIF con «ES» delante se descarta, aunque es correcto.

## Los 5 ciegos (H7)

Viven fuera del repo, en `D:/MILLONARIO/cobroFlash/banco-ciego-h7/`: 2 de clientes, 2 de productos y 1 de proveedores. Se
pasan con `node scripts/banco-ciego-h7.mjs`, que solo imprime cifras. Quien toque el motor no los abre. Aquí no se dice qué
forma tienen ni en qué fallan. **Límite:** la propuesta de SCRUM-2092, que es pública, enumeraba las formas de clientes que
faltaban, así que las dos de clientes se pueden deducir; su contenido, no.

Huella del conjunto: `f5fd45b9315bf540aa299672812cca8e60ab3ebd45fb0e23069aaae3043ed674`.

## Controles

| control | resultado |
|---|---|
| los 17 casos de antes dan lo mismo que en SCRUM-2092 | 735/840 |
| H6, antes de tocar nada | 168/328 y 271/328, como en SCRUM-2092 |
| los tres casos limpios salen enteros | 24/24, 32/32 y 18/18 |
| respuesta perfecta, vacía, un error sembrado y una fila de más | total, 0, un punto menos y un sobrante |
| el ancla caza un punto de menos, un byte cambiado y un caso sin anclar | un aviso por cada uno |
| `banco-ciego-h7.mjs --autoprueba` | 5/5 |

Se repite con `node docs/master/evidencias/SCRUM-2094/medida.mjs`, con `dist/` compilado.

## Lo que se declara y no se toca

- 🔴 **Los NIF con la letra mal de H4a y H4b siguen mal.** Arreglarlos subiría la cifra del registro del 88,1 % al 99,4 % y
  pasaría el umbral del 98 % sin que la IA mejorase (SCRUM-2092 c.23767 lo prohíbe).
- **El umbral sigue mirando solo H4.** Cambiar lo que mira es código del cerebro, y no está en este encargo.
- **La lista era de 7 casos de importador, todos de clientes.** El encargo añadió productos y proveedores, y por eso son 18.
- **Una regla de las respuestas es criterio mío:** cuando un proveedor solo trae el fax, el teléfono se queda vacío. Las
  demás salen de lo que pone el fichero. Conviene que alguien del oficio las lea.

## Aceptación → dónde se ve

| aceptación | dónde |
|---|---|
| cada caso lleva su respuesta y su porqué | `ESPERADO` y `PORQUE` de cada caso; lo exige `tests/scrum2094-examen-importador-ampliado.test.mjs` |
| cifras antes y después, con control positivo | «Antes y después» y «Controles» |
| los NIF de H4a/H4b, declarados y sin corregir | «Lo que se declara y no se toca» |

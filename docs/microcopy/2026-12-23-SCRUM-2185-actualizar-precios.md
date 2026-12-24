# Actualizar los precios de los productos que ya existen, al importar una tarifa

**Aprobado por el orquestador por delegación del fundador** el 2026-12-23 — SCRUM-2185 comentario 24443 y comentario 24466.

La propuesta es de S1 (c.24442); c.24443 la firma con dos cambios y c.24466 firma los errores y el coste ilegible.
`{n}`, `{nombre}` y `{valor}` son huecos que rellena la pantalla.

## El bloque, literal

> Ya están en tu catálogo

> Marca los que quieras actualizar. Los demás se quedan como están.

> ¿Qué es el precio de este archivo?

> Lo que yo pago

> Lo que yo cobro

> Precio

> Coste

> Margen

> Marcar todos

> 1 producto sin cambios

> {n} productos sin cambios

> Actualizar 1 producto

> Actualizar {n} productos

> Tus presupuestos y facturas ya hechos no cambian. Tus plantillas tampoco.

## Avisos de un producto, literal

> Revisa: cambia más de la mitad

> Revisa: el precio queda por debajo del coste

> En tu catálogo se llama «{nombre}»

> Revisa: el coste no se entiende, se queda el que tenías ({valor})

> Revisa: el coste no se entiende y no se guarda

## Los que no se cambian, literal

> Hay más de un producto que encaja. No lo cambiamos.

> Sale más de una vez en el archivo. No lo cambiamos.

> Ha cambiado mientras lo revisabas. No lo cambiamos.

## El resultado y deshacer, literal

> 1 producto actualizado

> {n} productos actualizados

> Deshacer la actualización

> ¿Volver a los precios de antes?

> Cancelar

> Hemos vuelto a los precios de antes.

> 1 se queda como está: lo has cambiado después.

> {n} se quedan como están: los has cambiado después.

## Errores, literal

> No hemos podido comprobar qué productos ya están en tu catálogo. Vuelve a elegir el archivo.

> No sabemos si se han cambiado todos los precios. Vuelve a elegir el archivo para comprobarlo.

> No hemos podido recuperar todos los precios de antes. Vuelve a intentarlo.

> Has actualizado precios otra vez después. Solo se puede deshacer la última actualización.

## Dónde se pinta

- `public/dashboard/js/importadorCatalogo.js`, al importar productos.
- Lo mide `tests/scrum2185b-pantalla-actualizar-precios.test.mjs`.

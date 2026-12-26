# SCRUM-1438 · el beneficio con IVA lo dice, y las tablas de Informes van sobre la base

**Aprobado por el fundador** el 2026-12-26 (17:59:58Z, ventana del orquestador, uuid
`56947c28-bd33-4c64-9a83-fe90bea7dd66`): «sí, sube Informes con las tablas sobre la base y pon «con IVA» en los
beneficios de Inicio y de la ficha del cliente». La frase la transcribe el orquestador en su encargo.

## Texto aprobado

Inicio, tarjeta «Beneficio neto» (`public/dashboard/js/homeView.js`); `{estado}` es la etiqueta «En positivo» o
«En pérdida», que ya estaba:

> {estado}ingresos − gastos, con IVA

Ficha del cliente, tarjeta «Beneficio» (`public/dashboard/js/customerDetailView.js`):

> con IVA

Antes: «ingresos − gastos» en Inicio, y nada en la ficha.

## Informes, con «Sobre la base» puesto

La leyenda del gráfico y las cabeceras de las dos tablas (`public/dashboard/js/reportsView.js`) llevan los tres nombres
que ya tenían las tarjetas de esa pantalla:

- Ingresos (base)
- Gastos (base)
- Beneficio sobre la base

La frase aprueba las tablas sobre la base; no cita estos tres nombres uno a uno.

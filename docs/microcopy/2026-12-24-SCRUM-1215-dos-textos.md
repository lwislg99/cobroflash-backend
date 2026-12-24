# Dos textos que confundían: la fecha de Cobros y el fallo al facturar

**Aprobado por el fundador** el 24-dic-2026 (12:34:17Z, ventana del orquestador, uuid `5ed139b9-4bdb-43dc-bee2-339d51bf9b49`), con la
propuesta de la cabecera en SCRUM-1215 comentario 24737: «sí a las siete: la consultoría con sus vigilantes, las tres
huellas de Hacienda en pruebas, el libro y el parte, los dos textos, el recuento del importador, la hora del albarán y el total del
correo, con sus pruebas». Los dos textos son los de la tarjeta `dos-textos-24dic`.

## Cobros, la primera columna

`public/dashboard/js/cobrosView.js`, `COBROS_COPY.cabeceras`. Antes, «Fecha». Es el día en que se creó el cobro o la factura, no el día en
que entró el dinero.

> Creado el

## Generar la factura desde un presupuesto, si falla

`public/dashboard/js/quotesDetailView.js`, en los dos sitios donde se cuenta el fallo. Antes, «Error generando factura: » y detrás, a veces, un código interno.

> No se ha podido generar la factura. Antes de repetir, mira en Facturas si ha salido.

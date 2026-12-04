# «Poner precios»: el parte firmado sin valorar enseña el camino a la factura

**Aprobado por el orquestador por delegación del fundador** el 3-dic-2026 — SCRUM-1656 comentario 23161
(uso nº41 de la delegación), sobre la propuesta de S4 para SCRUM-1899 (pieza P1; opción A de dos).

El técnico cierra el parte sin precios, así que el caso normal es «firmado y sin valorar». Ahí no sale
«+ Nueva factura» (SCRUM-1780) y el hueco se quedaba vacío, sin decir adónde ir. Ahora ese hueco lleva un
botón que abre «Partes por valorar» con ese parte ya abierto.

La opción B que se descartó era reutilizar «Partes por valorar» (N2, SCRUM-1686), ya firmado: es el nombre
de una lista, no la acción que hace el botón sobre este parte.

## Texto aprobado, literal

El rótulo del botón secundario:

> Poner precios

## Dónde se pinta

- `public/dashboard/js/parteDetailView.js`, `salidaValorarDelParte`: en la lateral del detalle del parte
  firmado (hueco de «+ Nueva factura») y, por `window.parteSalidaFactura`, en la fila del parte de la lista
  de Partes de la ficha del trabajo (`jobDetailView.js`, sin cambios en ese fichero).
- Sólo para el admin, en modo factura estricto, con el parte firmado, sin facturar y `sinValorar === true`.
- Lo fija `tests/scrum1899-parte-sin-valorar-a-factura.test.mjs`.

# Importador: qué hoja se ha leído y la columna «de baja»

**Aprobado por el orquestador por delegación del fundador** el 2026-12-21 — SCRUM-1656 comentario 23779.

Propuesta de S2 en SCRUM-2099 (21-dic): cuando el libro trae más de una hoja, el importador leía la primera que
servía sin decir cuál; y una columna «Baja» / «Descatalogado» se ofrecía como «Activo» aunque el motor la lee al revés.
Firmado por el orquestador con la delegación general del 17-nov, tal cual. `{nombre}` es el nombre de la hoja, que
la pantalla ESCAPA (lo escribe quien hizo el archivo); `{n}`, cuántas hojas tiene el libro. El primero sale solo si el
libro tiene más de una hoja, encima del recuento, en clientes, productos y proveedores. El segundo es el rótulo de la
opción «activo» del desplegable en la columna que el motor marca `alReves` (solo productos).

## Aviso de la hoja leída, literal

> Hemos leído la hoja “{nombre}”, de las {n} que tiene el archivo. Si tu lista está en otra, ponla la primera y vuelve a subirlo.

## Rótulo de la columna leída al revés, literal

> De baja (“Sí” = no activo)

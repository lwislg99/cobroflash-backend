# El trabajo cambia con su factura a medias

**Aprobado por el orquestador por delegación del fundador** el 2026-12-27 — SCRUM-1656 comentario PENDIENTE.

Se pinta en la tira «Del trabajo…» del editor que abre «Factura del trabajo» (`public/dashboard/js/presupuestoDelTrabajo.js`),
cuando el servidor no emite porque un parte de los elegidos ya no es el que se cargó (`trabajo_cambiado`). Se sale con
«Cambiar lo elegido», que vuelve a la lista cargada de nuevo.

## El texto, literal

> El trabajo acaba de cambiar. Míralo de nuevo antes de continuar.

Lo que ya se ha facturado mientras tanto conserva su texto, el R21 de SCRUM-1980.

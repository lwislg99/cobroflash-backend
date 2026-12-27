# El parte cambia mientras se emite su factura

**Aprobado por el orquestador por delegación del fundador** el 2026-12-27 — el número del comentario de SCRUM-1656 lo apunta el
orquestador.

Se pinta donde se ofrece «+ Nueva factura» de un parte: la ficha del parte (`public/dashboard/js/parteDetailView.js`), su fila en
la ficha del trabajo (`jobDetailView.js`) y «Partes por valorar» (`parteOficinaView.js`). Sale cuando el servidor no emite porque
el parte ya no es el que se estaba viendo (`parte_cambiado`), después de volver a leerlo y pintarlo.

## El texto, literal

> El parte acaba de cambiar. Míralo de nuevo antes de continuar.

Cualquier otro rechazo conserva su texto, el de SCRUM-1780.

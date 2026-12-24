# SCRUM-2159 · la tarjeta «Solicitudes de consultoría» de Informes

**Aprobado por el orquestador por delegación del fundador** el 2026-12-23 — SCRUM-1656 comentario 24246.

**Aplicado en el mismo acto** (regla 30). Es una firma del orquestador (delegación general de SCRUM-1656 c.21978),
NO del fundador. Solo la ve el dueño de la plataforma.

## Texto aprobado, tal cual está en el código

Título:

> Solicitudes de consultoría

Etiquetas de cada solicitud (el nombre y la fecha van arriba, sin etiqueta; sin mensaje, esa línea no sale):

> Empresa

> Contacto

> Personas

> Mensaje

Sin solicitudes:

> Todavía no hay solicitudes.

Error, y su botón:

> No se han podido cargar las solicitudes. Vuelve a intentarlo.

> Reintentar

Cuando hay más de las que se enseñan:

> Se enseñan las 200 más recientes. Hay más.

## Dónde se pinta

- `public/dashboard/js/reportsView.js`, `cargarSolicitudesConsultoria` y `solicitudConsultoria`.

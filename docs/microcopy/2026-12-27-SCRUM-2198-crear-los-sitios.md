# Crear los sitios que faltan, en «Traer de un Excel»

**Aprobado por el orquestador por delegación del fundador** el 2026-12-27 — SCRUM-2198 comentario 25203.
El 203 y el 204, cambiados el mismo día: comentario 25231.

Se pinta en `public/dashboard/js/traerInstalaciones.js`, en el paso «Revisar», en el resultado y al deshacer. Lo que va entre llaves lo pone la
pantalla. La numeración sigue la de las otras dos fichas de «Traer de un Excel». Detrás del 209, con dos puntos, va el sitio.

El 205 se firmó a condición de comprobarlo en el código: `src/modules/maintenance/app/routes/maintenance.routes.ts`, `POST /planes/:id/visitas`. La
dirección del trabajo sale solo del sitio de la instalación; sin sitio queda vacía.

203.

> 1 fila trae un sitio que falta en la ficha de su cliente

204.

> {n} filas traen un sitio que falta en la ficha de su cliente

205.

> Guardamos la dirección en la instalación, pero la visita saldrá sin ella. Si creas el sitio, la llevará.

206.

> Crear los sitios que faltan en la ficha de cada cliente

207.

> Se crea también 1 sitio.

208.

> Se crean también {n} sitios.

209.

> Sitio nuevo en la ficha del cliente

210.

> Se ha creado también 1 sitio.

211.

> Se han creado también {n} sitios.

212.

> También se quita 1 sitio que creó esta importación.

213.

> También se quitan {n} sitios que creó esta importación.

214.

> También se ha quitado 1 sitio.

215.

> También se han quitado {n} sitios.

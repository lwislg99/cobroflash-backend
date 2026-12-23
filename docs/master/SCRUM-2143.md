# SCRUM-2143 — Un parte que ya está en un albarán sale de «Partes por valorar»

**Puesto:** S1 · **Rama:** `scrum-2143-parte-en-albaran-sale-de-por-valorar` · 23-dic-2026
**Medido contra:** `origin/main` = `a8afe059341b3e67a709f8ce6850fb964b79b311` · 2026-12-23T10:49:22Z (cabecera `Date:` de `gh api -i zen`)
A9: comprobación → `tests/scrum2143-parte-en-albaran-sale-de-por-valorar.test.mjs`
Mutaciones: catálogo → `tests/scrum2143-parte-en-albaran-sale-de-por-valorar.test.mjs`

Decisión del orquestador en el ticket, con la delegación de SCRUM-1656 c.21978: desde SCRUM-1695 el precio de ese
trabajo se pone en el albarán, no en el parte.

## Lo que cambia

`GET /admin/partes/oficina/pendientes` quita de la lista los partes sin precios que ya tienen albarán en ese negocio.
El número del menú sale de la misma respuesta, así que baja a la vez. Es una consulta más, una para toda la lista.

- `firmadosLeidos` sigue contando todos los firmados leídos: la pantalla lo usa para distinguir «no queda ninguno» de
  «no se han podido leer».
- Si los albaranes no se pueden leer, la ruta contesta 500 y la pantalla dice que no ha podido leer.
- Sin texto nuevo, y sin tocar cómo se valora, se factura ni se hace un albarán.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Un test que cae con el código de hoy y pasa con el arreglo, con su mutación | `tests/scrum2143-parte-en-albaran-sale-de-por-valorar.test.mjs`: antes la lista enseñaba los partes 1 y 2, con el 1 en un albarán |
| Control: un parte firmado sin precios y sin albarán sigue saliendo | el primer caso del mismo test (el parte 2) |
| Los tests de 1695 (② y ⑤) siguen en verde sin tocar lo que esperan | `tests/scrum1695-pantalla-albaran-de-este-parte.test.mjs`, sin cambios en esta rama |
| Medido en yaqu.app (+qa): el contador y la lista, antes y después | NO HECHO → el orquestador, cuando esté desplegado |

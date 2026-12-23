# «Hacer albarán con este parte»: los dos textos de la pantalla (N5 y N13)

**Aprobado por el fundador** el 11-nov-2026 — SCRUM-1686 comentario 21471.

Son la N5 y la N13 de la tanda N1-N13, escrita en SCRUM-1686 comentario 21470. El fundador respondió «si
firmo» a la tanda entera. Se aplican el 23-dic-2026, con SCRUM-1695.

## Textos aprobados, literales

N5, el rótulo del botón:

> Hacer albarán con este parte

N13, en la hoja de «Nuevo albarán», de dónde salen las líneas. El número es el del parte:

> Desde el parte PT-2026-005

## Dónde se pintan

- N5: `public/dashboard/js/parteDetailView.js`, `salidaAlbaranDelParte`. Sale en el parte firmado, debajo de
  «Volver al trabajo», y en «Partes por valorar» (`parteOficinaView.js`) tras guardar los precios. Sólo para
  la oficina, y sólo si el servidor dice que ese parte puede dar un albarán.
- N13: `public/dashboard/js/jobDetailView.js`, `rotuloDesdeElParte`, en la hoja de alta del albarán.
- Lo fija `tests/scrum1695-pantalla-albaran-de-este-parte.test.mjs`.

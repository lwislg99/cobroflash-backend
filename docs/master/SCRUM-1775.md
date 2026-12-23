# SCRUM-1775 · los adjuntos que no son foto se descargan, no se abren en el panel

**Medido contra:** `origin/main` = `59ae138b0e740de2610da6c65474024d719005e6` · 2026-12-23T06:17:06Z

A9: sin fallo que generalice — el arreglo es de una función y su rojo salió a la primera.
Mutaciones: catálogo → `tests/scrum1775-adjunto-no-se-abre-en-el-panel.test.mjs`

Parte 1 de 2 del ticket. La parte 2 (la fusión de clientes no mueve sus documentos) va en su propio PR.

`GET /admin/attachments/:id` sirve ahora TODO con `nosniff`, y con `Content-Disposition: attachment` lo que no sea
una foto (`kind = 'photo'` y JPEG, PNG o WebP). Es la opción (a) del ticket, con el mismo saneador de nombres que la ruta
de documentos del cliente (`contentDispositionAdjunto`).

Las fotos siguen abriéndose en pantalla a propósito: la ficha del cliente las enlaza en otra pestaña
(`public/dashboard/js/customerDetailView.js`), y con `attachment` pasarían a descargarse.

| aceptación | dónde se ve |
|---|---|
| punto 1, test en la tanda con control positivo | `tests/scrum1775-adjunto-no-se-abre-en-el-panel.test.mjs`, por la app real: 3 de 5 casos en rojo antes del arreglo, 5 de 5 después |
| punto 2, la fusión | NO HECHO aquí → PR aparte, en borrador hasta el sí del fundador |
| sin texto nuevo, sin tocar `src/app.ts` ni el parser global | el diff de este PR |

**No medido:** en yaqu.app, hasta que se despliegue.

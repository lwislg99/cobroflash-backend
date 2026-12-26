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

# SCRUM-1775b · la fusión de clientes mueve también sus documentos

**Medido contra:** `origin/main` = `d7deefd06d4f8798af5b6378fe44609ac5bec623` · 2026-12-23T06:22:56Z

A9: sin fallo que generalice — el hueco ya lo describía el ticket y salió rojo a la primera.
Mutaciones: catálogo → `tests/scrum1291-fusion-mueve-direcciones-de-obra.test.mjs`

Al fusionar, los documentos del cliente que desaparece (`attachments`, `entityType = 'customer'`, sin FK) se quedaban
colgados de un número de cliente borrado: seguían en la base y ninguna pantalla los enseñaba. Ahora pasan al principal dentro
de la misma transacción, y su `url` guardada deja de apuntar al cliente borrado.

- El mismo fichero en los dos clientes se queda dos veces: deduplicar sería borrar.
- El tope de 100 MB por cliente solo se mira al subir. Dos clientes fusionados pueden pasarlo; no se pierde nada y la
  siguiente subida contesta el aviso de tope de siempre.
- La vista previa de la fusión no cuenta los documentos: enseñarlo pediría un texto nuevo (regla 39).
- Los documentos que ya quedaron colgados de fusiones anteriores NO se recuperan aquí. Cuántos hay en producción: no medido.

| aceptación | dónde se ve |
|---|---|
| punto 2, rojo primero, dentro de la transacción, con control positivo | `tests/scrum1291-fusion-mueve-direcciones-de-obra.test.mjs` (⑥ y ⑦) y, contra Postgres, `tests/scrum1057b-fusion-clientes-postgres.test.mjs` |
| sin texto nuevo, sin tocar `src/app.ts` ni el parser global | el diff de este PR |

**STOP de datos de clientes:** el PR nace en BORRADOR y espera el sí del fundador.

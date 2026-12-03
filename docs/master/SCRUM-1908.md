# SCRUM-1908 · la fila de la lista de Partes no enseñaba «+ Nueva factura»

**Medido contra:** `origin/main` = `d5ae6d6b7b41e2c1afd8021b406adc72c32d9fee` · 2026-12-02T17:31:23Z

**Versión:** Hotfix del piloto (SCRUM-1893). Puesto: S2 (pantalla), con el `select` en un fichero de S1 por encargo del orquestador (ticket con `area-s1` + `area-s2`).

A9: comprobación → `tests/scrum1908-fila-con-boton.test.mjs`

**Skill UI:** no cargada · en `public/` solo cambia un COMENTARIO de `jobDetailView.js`; ningún cambio visual (el botón y su pieza ya existían, 1780j). **Microcopy:** ninguna nueva.

## Qué pasaba (PASO 0: reproducido)

S3 lo midió en yaqu.app el 2-dic (r42-mini de SCRUM-1780): el detalle del parte firmado y valorado sí lleva «+ Nueva factura»; su fila en la ficha del trabajo no (literal `["PT-2026-002","+ Nuevo presupuesto"]`).

Recibo propio con la cuenta +qa, solo GET, el mismo día: `GET /admin/jobs/76` sirve para el parte #10 exactamente `{"id":10,"numero":"PT-2026-002","fecha":"2026-09-29T16:17:41.224Z","estado":"firmado"}`. La fila se pinta con eso (`jobDetailView.js`, `partesDelTrabajo = job.partes`) y la puerta fail-closed del botón (`parteDetailView.js` `puedeFacturarse`, 1780 nº18 B) calla.

**Lo que el ticket no decía, medido aquí:** la puerta no pide dos datos sino **cuatro**. Además de `invoiceId === null` y `sinValorar === false`, `firmadoYSinFacturar` (`parteDetailView.js:1034`) exige `puedeEditarContenido.ok === false` y `puedeEditarPrecios.ok === true`. Con solo los dos del ticket, la fila seguía sin botón (rojo visto: el «Llegó» del test con `invoiceId:null, sinValorar:false` y la fila callada).

## La cura (aditiva, misma consulta)

| pieza | dónde |
|---|---|
| El `select` de los partes del detalle pide además `invoiceId` y `lineas`; la fila se escribe CAMPO A CAMPO: id, numero, fecha, estado + los dos candados (de las MISMAS funciones de dominio que el serializador del parte) + `invoiceId` + `sinValorar`. Las `lineas` solo sirven para derivar `sinValorar` y NO viajan. | `src/modules/jobs/app/routes/jobs.routes.ts` (`serializeJobDetail`) |
| `lineasSinValorar` baja de `partes.routes.ts` al dominio, para que la lista de partes y el detalle del trabajo lean la MISMA regla. | `src/modules/jobs/domain/parteTrabajo.ts`, `partes.routes.ts` |
| Al técnico, `invoiceId` y `sinValorar` no le llegan (como en la lista de partes, 1780i `datosDeOficina`: las claves NO viajan). Los candados sí, como ya los recibe en su vista del parte. | `src/modules/jobs/domain/trabajoParaElRol.ts` |
| Comentario de la fila corregido: decía que «la lista ya trae `invoiceId` y `sinValorar`», y la fila no se pinta con la lista sino con `job.partes`. | `public/dashboard/js/jobDetailView.js` |

## Tests

- **Nuevo** `tests/scrum1908-fila-con-boton.test.mjs` (5 casos): la ruta REAL `GET /:id` con la base doblada (el doble de `parteTrabajo.findMany` respeta el `select`, como Prisma), y su salida pintada en la ficha REAL del trabajo. Rojo-primero visto (4/5 rojos antes de la cura, el «Llegó» es la fila corta de producción); verde después. Mutaciones del catálogo: **4/4 mueren** (quitar `invoiceId`, `sinValorar` o `puedeEditarContenido` de la fila → cae el caso medido; quitar el recorte del técnico → cae su control). Volver al `select` corto ya no compila (tsc).
- **Re-especificado** `tests/scrum1671-partes-en-el-detalle-del-trabajo.test.mjs` caso 4: fijaba el `select` exacto de 4 columnas, que ES el defecto. Su garantía («sin contenido del parte») pasa a medirse en lo que VIAJA (claves exactas de la fila: ni líneas ni notas), y fija el nuevo `select`. Cambio de espec por este ticket, no un guard silenciado (r41).
- Regresión dirigida (todo test que nombra `jobs.routes`, `trabajoParaElRol`, `partes.routes`, `domain/parteTrabajo` o `jobDetailView`): 218 ficheros · 1792 tests · 0 fallos · 32 saltados (gateados por BD, motivo declarado).

## Pendiente

- r42: cotejo en yaqu.app tras el merge (la fila de PT-2026-002 en el trabajo 76 de +qa debe enseñar «+ Nueva factura»).

# SCRUM-2086 · el aviso «ya facturado» cuenta solo la parte de cada trabajo

**Medido contra:** `origin/main` = `c3488b3da5bcbd266fcff09e5bcc029534f64f94` · 2026-12-23T05:22:49Z
A9: sin fallo que generalice — el doble de SCRUM-1980 sembraba facturas sin `createdAt`, columna obligatoria; se completó, sin tocar ningún assert.
Mutaciones: catálogo → `tests/scrum2086-aviso-ya-facturado-por-trabajo.test.mjs`

## Qué pasaba

Al facturar un trabajo, la pantalla avisa: «Este trabajo ya tiene X € facturados». De una recapitulativa de varios
trabajos sumaba la factura entera en cada uno: con una de 300 € repartida en 3 trabajos, los tres decían 300 €.

## Qué cambia

`GET /admin/jobs/:id/facturable` (`jobs.routes.ts`) resta del aviso lo que es de los otros trabajos, con el reparto al
céntimo de `facturasDeAlbaran.ts` (SCRUM-2016). El número de facturas y el texto no cambian.

**`facturableDelTrabajo()` no se toca.** La llama el emisor de la factura del trabajo antes de emitir
(`facturaDelTrabajo.ts`): es camino de emisión (regla 40). Opción A, decidida en SCRUM-2086 c.23996.

| aceptación | dónde se ve |
|---|---|
| el aviso cuenta solo la parte de ese trabajo | `tests/scrum2086-aviso-ya-facturado-por-trabajo.test.mjs` |
| 300 € en 3 trabajos → 100,00 € cada uno | el mismo, primer test |
| los céntimos cuadran, también si no es exacto | el mismo: 100,00 € → 33,34 + 33,33 + 33,33; y 86,96 € con pesos distintos |

## La emisión, antes y después

- Se cargó el emisor compilado y se compararon por hash los 53 módulos propios que arrastra: ninguno cambia. En todo
  `dist/`, el único `.js` distinto es `jobs.routes.js`.
- `scrum1980b` y `scrum2014` (las dos formas de emitir la factura del trabajo) siguen en verde sin tocarlas.
- El último test de 2086 cae si alguien mete el reparto dentro de `facturableDelTrabajo()`.

## Queda fuera

El aviso tampoco resta la rectificativa de una factura de albarán: una recapitulativa anulada con R1 sigue contando su
parte. Ya pasaba, y no está en la aceptación.

**Falta:** verlo en yaqu.app con el despliegue hecho. En +qa no se emiten facturas, así que hace falta un trabajo que ya
tenga una recapitulativa.

# SCRUM-2086b · el mismo caso, contra Postgres

**Medido contra:** `origin/main` = `1679e1d7add815ad196e114f395f147b54bb6505` · 2026-12-23T14:14:58Z (hora de GitHub)
A9: comprobación → `tests/scrum419-ci-declara-lo-que-no-corre.test.mjs`

Fallo mío, cazado antes de empujar: puse la condición de salto en una variable (`const SALTO`) y el censo de tests que no corren no la sigue,
así que los dos casos no se contaban. El pre-push salió verde sin verlo; lo vio `scrum419`.

En yaqu.app no se puede mirar una factura de 300 € repartida entre 3 trabajos sin emitirla, y el test de SCRUM-2086 usa la base
doblada. `tests/scrum2086b-aviso-ya-facturado-postgres.test.mjs` siembra el caso en un Postgres desechable y pregunta a la ruta
real, `GET /admin/jobs/:id/facturable`. No llama a ninguna función que emita. No cambia `src/`.

| código | 300 € en 3 trabajos | 100 € en 3 trabajos |
|---|---|---|
| el de antes (`jobs.routes.ts` idéntico a `8668e2d30^1`, comparado por hash) | 300 · 300 · 300, ROJO | 100 · 100 · 100, ROJO |
| el de ahora | 100 · 100 · 100, verde | 33,34 · 33,33 · 33,33, verde |

Postgres 16 propio en `127.0.0.1`, base terminada en `_test`; al acabar no queda ninguna fila. Sin `LIBRO_PG_URL` los dos casos
se saltan y lo dicen; en CI corren, y están contados en el inventario de `scrum419`. Sin catálogo de mutaciones propio: la prueba
de que caen es el código anterior entero. Las del reparto están en el test de SCRUM-2086.

**Sigue sin verse en yaqu.app.**

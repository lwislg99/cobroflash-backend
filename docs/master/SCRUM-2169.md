# SCRUM-2169 — Preguntar antes de enviar: el albarán, «Cobrar el resto» y Cobros

**Puesto:** S4 (pasado de S2, c.24316) · **Rama:** `scrum-2169-preguntar-antes-de-enviar` · 23-dic-2026
**Skill UI:** cargada
**Medido contra:** `origin/main` = `9cb3cecd399d295c508b2fccf010434ebc7e18a2` · 2026-12-23T18:26:51Z
A9: comprobación → `tests/scrum2169-preguntar-antes-de-enviar.test.mjs`
Mutaciones: catálogo → `tests/scrum2169-preguntar-antes-de-enviar.test.mjs`

La rama lleva dentro las de SCRUM-1748 y SCRUM-2155c, que aún no estaban en `main` al medir.

## Lo que cambia

Cuatro botones enviaban al primer toque. Ahora preguntan con la pieza que ya existía (`confirmarEnvio.js`), que enseña a
quién va, y solo «Enviar» sigue. Rutas, destinatarios y plantillas, los mismos; ningún envío nuevo.

| botón | pregunta |
|---|---|
| Albarán · enviar para firmar | «Vas a enviar el albarán para que lo firme por WhatsApp a {nombre} · {móvil}.» |
| Albarán · enviar por WhatsApp | «Vas a enviar el albarán por WhatsApp a {nombre} · {móvil}.» |
| Lista de Trabajos · «Cobrar el resto» | la frase de la factura y «Vas a enviar la petición de cobro por WhatsApp a…» |
| Cobros · «Enviar de nuevo» | «Vas a enviar la factura (o el justificante) por correo a {nombre} · {correo}.» |

La ficha del trabajo ya preguntaba al cobrar; gana la frase de la factura. Textos y firmas:
`docs/microcopy/2026-12-23-SCRUM-2169-preguntar-antes-de-enviar.md`.

**Qué factura se crea.** Leído en `jobs.routes.ts` (`collect-rest`, sin tocarlo): siempre que contesta bien crea UNA factura,
la del SIGUIENTE tramo. «Lo que queda por cobrar» solo es verdad si ese tramo es todo lo pendiente, así que la pantalla
compara `nextStage` con `remaining` (en céntimos y en la misma moneda). Si no coinciden o falta un dato, dice «del siguiente
cobro», que es cierto siempre.

**El correo en Cobros.** `cobros.service.ts` añade a `correoNoSalio` el nombre y el correo del cliente del DOCUMENTO, el
mismo que lee `POST /admin/invoices/:id/send-email`. Solo lectura, filtrada por `merchantId`, y solo si hay algún aviso.

**De paso, en la misma celda:** a 390 px el aviso de Cobros se salía de su caja (la celda no partía renglón). Corregido.

## Medido en navegador

`scripts/capturas-antes-de-enviar.mjs`, con datos inventados y servidor local: 5 pantallas, a 390 y a 1280, antes y después.
Antes, 4 de las 5 enviaban al primer toque (la ficha del trabajo ya preguntaba); después, 0 envíos en las 10 escenas, la
pregunta cabe, su texto no se sale y a 390 los dos botones miden 44 px. Capturas en `docs/master/evidencias/SCRUM-2169/`.

La primera pasada cazó un defecto: en la lista a 390 la pregunta medía 677 px y se cortaba. Por eso el guion mira también si
el texto cabe en su caja: la página lo recorta y «sin desborde» no lo veía.

## Pruebas que cambian

`scrum1205`, `scrum1235`, `scrum1351` y `scrum49e` pulsaban y daban por hecho el envío: ahora pulsan y confirman. Lo que
exigían después sigue igual. `scrum1235` fija además el nombre y el correo que manda el servidor.

Al traer `main` (`916b6fa09ca5eb061056364623bcef051b7123e1`), dos más: `scrum1233k` contesta la pregunta nueva, y el
censo de `scrum1257` declara la palabra «justificante» de la pregunta de Cobros, firmada en SCRUM-1656 c.24320 (10 → 13).

`scripts/guard-lista-trabajos-917.mjs` (navegador) pulsaba «Cobrar el resto» y esperaba el cobro: ahora exige que pregunte, que
mientras pregunta no pida nada y que al confirmar salga un solo cobro. Quitando la pregunta, cae. Cambiar este guard lo aprobó el orquestador el
23-dic-2026 tras leer el diff de `3e7637f2c6c792b50c9e5325ae5382bb7c448ae2`: la conducta nueva es la que mandó el fundador
(«sube el 2169») y el guard exige más que antes, no menos.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Cada una pregunta antes, con el texto ya firmado | `tests/scrum2169-preguntar-antes-de-enviar.test.mjs`, 9 casos, los 9 en rojo antes del arreglo |
| Cancelar no envía ni crea nada | el mismo test: cada viaje cancela primero y cuenta 0 envíos |
| Solo pantalla, sin tocar el camino de emisión | el diff: en `src/` solo cambia la lectura de `cobros.service.ts` |
| Sí del fundador antes de subir | «sube el 2169», 2026-12-23T19:38:16.874Z, transcripción `ed676fd1-feb4-4658-bda2-01f4bf9fb3fc.jsonl`, uuid `659ca424-ae29-4240-914d-b0dec8596a2e`; la cita, en el PR |
| Visto en yaqu.app | NO HECHO → QA de S3 tras el despliegue |

---

## SCRUM-2169c · La pregunta del albarán enseña también el número (S4, 24-dic-2026)

**Medido contra:** `origin/main` = `b54b2bb58b5876bff12a54cbf1e0773157fc724f` · 2026-12-24T02:57:34Z
**Skill UI:** cargada

La pregunta prometía «{nombre} · {móvil}» y en yaqu.app salía solo el nombre (c.24600): `GET /admin/albaranes/:id` no
manda el número. El test de 2169 no lo vio porque escribía el móvil a mano en la respuesta; ahora la imita bien.

**El camino que NO se tomó.** El primer commit de la rama (`2582c36de`) añadía el número a esa ruta. Lo prohíbe
`scrum1302f` («basta con decir si hay canal»), y el orquestador no aprobó cambiar esa prueba. El segundo commit lo quita.

**El que sí.** Al pulsar «Enviar para firmar» o «Enviar por WhatsApp», la ficha del albarán pide
`GET /admin/customers/:id` y la pregunta enseña el número que elige `numeroDeWhatsApp`, la función que ya usaba. Mientras
llega, sale «Procesando…», el aviso que esa ficha ya tenía, y el botón queda apagado. Si la petición falla, tarda más que el
plazo de red de la casa (10 s, `PLAZO_RED_MS`) o da 404, la pregunta sale como antes, solo con el nombre. Nada se envía sin pulsar «Enviar».

**Quién lo ve:** quien ya podía. Esa ruta está declarada para el técnico y no recorta el teléfono. En `src/` no cambia nada.

**Límite que ya existía.** `numeroDeWhatsApp` no valida: si el móvil guardado no es un teléfono, el servidor escribe al fijo
y la pregunta enseña lo que hay en «Móvil». Vale para todas las preguntas que la usan, no solo para esta.

Mutaciones: catálogo → `tests/scrum2169c-la-pregunta-del-albaran-ensena-el-movil.test.mjs`
A9: comprobación → `tests/scrum2169c-la-pregunta-del-albaran-ensena-el-movil.test.mjs`

---

## SCRUM-2169b · La pregunta antes de cobrar dice el importe de la factura (28-dic-2026)

**Medido contra:** `origin/main` = `43988f7ec54728ea28a24dc2e4a6d78fc475c3d5` · 2026-12-28T19:30:00Z, encima de `scrum-2202f-solo-el-plazo-que-se-ve` (`6897e69a4`)
**Skill UI:** cargada (yaqu-premium-ui; en `public/` solo cambian dos frases)
A9: comprobación → `tests/scrum2169b-la-pregunta-dice-el-importe.test.mjs`

**Pedido por Luis**, en la ventana del orquestador, 2026-12-28: «sí, que la pregunta antes de cobrar diga el importe de la factura, cambia
esa prueba y súbelo». Textos y firma: `docs/microcopy/2026-12-23-SCRUM-2169-preguntar-antes-de-enviar.md`.

En un trabajo a medias de 1.210 €, el botón dice «Cobrar el resto (1.210,00 €)» y la factura sale por 605 €. La pregunta, en la lista y en la ficha
del trabajo, dice ahora «Esto genera la factura del siguiente cobro, de 605,00 €. …»; en el último plazo, «… de lo que queda por cobrar, 605,00 €. …».

- El importe es `siguienteCobro.importe` (SCRUM-2202f): lo calcula el servidor como la factura, y es el mismo que se manda al pulsar. Si al pulsar
  ya no es ése, no se factura. La prueba lo compara con la factura que crea la ruta, con descuentos, dos tipos de IVA, plazos que no salen exactos y un adicional.
- Sin ese dato, con importe cero, sin moneda o con presupuestos en monedas distintas, sale la frase de antes, sin cifra.
- La ficha del presupuesto ya decía el importe de la factura (SCRUM-2163): no se toca. Al operario no le llega el dato ni ve el botón.
- La prueba de SCRUM-2169 no ha hecho falta cambiarla: sus trabajos no traen `siguienteCobro` y comprueban la frase sin cifra.

**Límites:** el rótulo del botón sigue diciendo todo lo que queda. La moneda no viene en `siguienteCobro`: se toma la del trabajo.

Mutaciones: catálogo → tests/scrum2169b-la-pregunta-dice-el-importe.test.mjs

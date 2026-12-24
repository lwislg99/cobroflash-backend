# SCRUM-2155 · S2 · Las fichas de factura y presupuesto dicen lo que consta (trozo ①: el estado)

**Medido contra:** `origin/main` = `1679e1d7add815ad196e114f395f147b54bb6505` · 2026-12-23T14:26:20Z (hora de GitHub).

A9: sin fallo que generalice — los cuatro primeros rojos del test nuevo eran suyos (leía el rótulo «Estado» como si fuera el del importe) y se vieron al correrlo.

Mutaciones: catálogo → `tests/scrum2155-las-fichas-dicen-lo-que-consta.test.mjs` (4 en `MUTACIONES_QUE_ME_TUMBAN`, las 4 caen).

**Skill UI:** cargada

**Qué entra (puntos 1, 3 y 4 del ticket).**
- Presupuesto a medias: «Cobrada» sale hecha solo con todo el dinero cobrado, y «Ver factura» deja de ser el siguiente paso cuando queda otra por hacer. Con un cobro a medias se lee «Te falta por cobrar» con lo pendiente y «Cobrado X de Y».
- «Enviada» se afirma solo con algo que lo demuestre: un WhatsApp o un correo registrados, el estado del presupuesto, o la respuesta del cliente desde su enlace. Estar cobrada o aceptada desde la oficina no lo demuestra.
- El paso que toca sale hueco y la raya verde no llega a él. En una cobrada, anulada o rectificativa que no consta enviada, el paso queda gris.
- Factura con enlace de cobro creado y sin pagar: ya no sale ningún importe bajo «Cobro».

**Qué no cambia.** Ni emisión, ni cobro, ni anulación, ni un importe: solo se tocan dos vistas y el CSS. Lo pendiente es un importe que manda el servidor (la factura abierta o el último tramo sin facturar). Si faltan varios, se queda «Total»: no se suma en la pantalla.

**Límites que se declaran.**
- Un presupuesto enviado por correo y aceptado después desde la oficina sale con «Enviada» en gris: la ficha no recibe los correos del presupuesto.
- La fecha del paso «Cobrada» del presupuesto ya no se pinta: era la de creación de la factura, porque el servidor no manda la del pago en esa lista.
- La línea de pasos sigue. Quitarla es del trozo ⑤ (panel, tarjeta rotulos-fichas-2155, 2026-12-23T14:21:10Z).

**Rojo primero.** Con las vistas de `main`, los 11 casos nuevos caen; con el arreglo, 11/11. De 199 ficheros vecinos (1.587 casos) cayó uno, `scrum1532d`: su control de ceguera exigía el bloque «Cobro» en una factura pendiente. El fundador autorizó cambiar esa línea («Sí, cámbiala», panel, tarjeta prueba-bloque-cobro-2155, 2026-12-23T14:25:04Z). Ahora exige el rótulo y el importe, y el caso sigue cayendo si se pinta «Cobro cancelado» cuando no toca, y también si falta el importe.

**Capturas.** `node scripts/capturas-2155-fichas.mjs <carpeta>`: ocho estados a 390 y 1280, antes y después. Sin desplazamiento lateral en ninguna. No se suben al repo.

| aceptación (literal) | dónde se ve |
|---|---|
| un test por punto que caiga con el código de hoy | puntos 1, 3 y 4: `tests/scrum2155-las-fichas-dicen-lo-que-consta.test.mjs` |
| un test por punto que caiga con el código de hoy (puntos 2, 5, 6 y 7) | NO HECHO → S2, trozos ② y ③ de este mismo ticket |
| capturas a 390 y 1280 | `scripts/capturas-2155-fichas.mjs`, los ocho estados |

## SCRUM-2155b · S2 · trozo ②: enviar por correo, el motivo a la vista y el siguiente paso

**Medido contra:** `origin/main` = `4942b9dfdcc8684ba9905f87c0439473de0819d7` · 2026-12-23T15:10Z (hora de GitHub). La rama sale del trozo ① (`01430c4c8`).

A9: sin fallo que generalice — el primer intento quitaba el botón de WhatsApp de la factura sin teléfono; lo pararon `scrum600d` y `scrum1302f`. Se cambió el código, no esos guards.

Mutaciones: catálogo → `tests/scrum2155b-enviar-y-siguiente-paso.test.mjs` (5 en `MUTACIONES_QUE_ME_TUMBAN`, las 5 caen).

**Skill UI:** cargada

**Qué entra (puntos 5, 6 y 7 del ticket).**
- Factura, cliente sin teléfono y con correo: «Enviar por correo» ocupa el sitio del WhatsApp. El botón de WhatsApp, apagado, baja junto al motivo, que ahora está escrito. «Añadir teléfono» abre la ficha del cliente. Con teléfono, «Enviar por correo» está en el «⋯».
- El correo pide confirmar con el destinatario a la vista (`confirmarEnvio`), como los demás envíos.
- Un cliente que solo tiene móvil ya no sale como «sin teléfono»: la ficha recibe `tieneNumeroDeContacto`, un sí o no, como la del presupuesto.
- Presupuesto en borrador sin teléfono: el correo es el botón principal y el motivo está escrito.
- Rechazado y caducado: «Siguiente paso» es «Duplicar», que baja de la cabecera. Pendiente de aprobación: «Aprobar», solo para el administrador. Lo decide `QUOTE_ACTION_REGISTRY`, que ya lo declaraba.
- A 390, la cabecera del presupuesto baja de línea y un botón largo parte en dos.

**Qué no cambia.** Ni emisión, ni cobro, ni anulación, ni un importe. No hay ruta nueva: `POST /admin/invoices/:id/send-email` y `POST /admin/quotes/:id/approve` ya existían.

**Tablas de otros tests que suman la acción nueva** (`btnEmail`): `scrum283` (9 → 10 y su rótulo) y `scrum707` (pendiente y cobrada). `scrum601`: 171 → 172, autorizado en SCRUM-1656 c.24220. `scrum713c`: 318 → 317, baja.

**Capturas.** `node scripts/capturas-2155-fichas.mjs <carpeta>`: 12 estados a 390 y 1280. Ningún botón de la ficha queda fuera de la ventana. No se suben al repo.

| aceptación (literal) | dónde se ve |
|---|---|
| un test por punto que caiga con el código de hoy (5, 6 y 7) | `tests/scrum2155b-enviar-y-siguiente-paso.test.mjs` |
| un test por punto que caiga con el código de hoy (2) | NO HECHO → S2 (relevo), trozo ③ |
| capturas a 390 y 1280 | `scripts/capturas-2155-fichas.mjs` |

## SCRUM-2155c · S2 · trozo ③: preguntar antes de hacer una factura

**Medido contra:** `origin/main` = `8d144732eb462ceca2de6dfb582d52f26e20385e` · 2026-12-23T15:29Z (hora de GitHub). La rama sale del trozo ② (`f6874b84a`).

A9: sin fallo que generalice — de paso se vio que `cabeceraModal` ignoraba `idTitulo`; arreglado aquí.

Mutaciones: catálogo → `tests/scrum2155c-preguntar-antes-de-facturar.test.mjs` (4 en `MUTACIONES_QUE_ME_TUMBAN`, las 4 caen).

**Skill UI:** cargada

**Qué entra (punto 2 del ticket).**
- «Cobrar ahora» emitía la factura al primer toque. Ahora se llama «Generar factura» y abre una hoja con el presupuesto, el cliente, el importe y el aviso de que no se puede editar ni borrar. Solo su botón deja salir la petición.
- La pregunta está en el clic del botón de la sección Facturas, donde acaban los dos caminos de la ficha.
- A medias, «Siguiente paso» ofrece «Generar 2ª factura»; antes no ofrecía nada. En modo justificante sigue sin ofrecerse facturar.
- El importe lo manda el servidor: `nextStage.amount`, o `quote.total` si no hay tramos.
- `cabeceraModal` pone el `idTitulo` que recibe: el diálogo de anular ya lo pasaba y se quedaba sin nombre para un lector de pantalla.

**Qué no cambia.** `src/` no se toca: las rutas que emiten y sus importes son las mismas.

**Límite.** Sin tramos (`MANUAL`), la ruta deriva el total de las líneas, y la hoja enseña el total guardado del presupuesto. Si los dos redondeos difirieran, la hoja y la factura no dirían el mismo céntimo. Leído en el código, no medido.

**Tests que cambian un literal**, y solo ese (SCRUM-2155 c.24185): `scrum421` y `scrum984`. `scrum1215g` no hizo falta: su «Cobrar ahora» es una muestra propia.

**Capturas.** `node scripts/capturas-2155-fichas.mjs <carpeta>`: suma `hoja-facturar-entera` y `hoja-facturar-segunda`.

| aceptación (literal) | dónde se ve |
|---|---|
| un test por punto que caiga con el código de hoy (2) | `tests/scrum2155c-preguntar-antes-de-facturar.test.mjs` |
| capturas a 390 y 1280 | `scripts/capturas-2155-fichas.mjs` |

# SCRUM-2155s · S1 · La ficha del presupuesto recibe si salió por correo (solo servidor)

**Medido contra:** `origin/main` = `8f143d91864e6dadfdacbd364f5bc25f42da65c9` · 2026-12-23T18:07:00Z (hora de GitHub).

A9: comprobación → `tests/scrum854-todo-merge-deja-entrada.test.mjs`

Mutaciones: catálogo → `tests/scrum2155s-correo-en-la-ficha.test.mjs`

El registro completo de esta mitad está en `docs/master/SCRUM-1558.md`, tramo «SCRUM-1558b». Se había dejado solo allí
para no chocar con el de S2, y el guard de entrada lo pide también con el número de la rama.

## SCRUM-2155t · S4 · la ficha del presupuesto enseña qué fue del correo (pantalla; cierra también SCRUM-1558 b)

**Medido contra:** `origin/main` = `92b048b82dc54a2872c154040e789ba49e520308` · 2026-12-23T20:48:19Z (hora de GitHub).

A9: sin fallo que generalice — el primer rojo del test era de su banco (sin la base doblada) y se repitió antes de construir.

Mutaciones: catálogo → `tests/scrum2155t-correo-a-la-vista.test.mjs` (5 en `MUTACIONES_QUE_ME_TUMBAN`, las 5 caen).

**Skill UI:** cargada

**Qué entra.**
- Una etiqueta junto a la de WhatsApp con el último correo: «Enviado», «Entregado», «No entregado» o «No enviado», y la
  fecha del intento. Sin correos, o con un estado desconocido, nada.
- Si el último rebotó, debajo sale la frase firmada en SCRUM-1558 c.22575, salvo que el presupuesto ya esté aceptado o
  rechazado: ahí se queda solo la etiqueta.
- El paso «Enviada» sale hecho si algún correo salió. Si solo constan rebotes y ningún WhatsApp, no, aunque el presupuesto
  esté en «Enviado»: el paso que toca vuelve a ser enviarlo.
- «No consta que lo hayas enviado desde YaQu» no sale en un borrador del que consta un correo que salió o rebotó.

**Qué no cambia.** `src/` no se toca: ni envíos, ni emisión, ni importes. El WhatsApp fallido sigue como estaba.

**Límites que se declaran.**
- Un WhatsApp fallido en un presupuesto «Enviado» deja el paso «Enviada» hecho, al revés que un correo rebotado.
- Si un correo rebota y el reintento falla antes de salir, la ficha solo recibe el último («fallo») y «Enviada» sigue hecha.

**Capturas.** `node scripts/capturas-2155-fichas.mjs <carpeta>`: seis estados más, a 390 y 1280.

| aceptación | dónde se ve |
|---|---|
| Enviado, rebotado, sin correo y dos intentos en los dos órdenes | `tests/scrum2155t-correo-a-la-vista.test.mjs` |
| Capturas a 390 y 1280 | `scripts/capturas-2155-fichas.mjs`, los casos `correo-*` |
| Visto en yaqu.app | NO HECHO → S4, al desplegar: en +qa solo existe el caso sin correo |

## SCRUM-2155u · S4 · un WhatsApp fallido no da «Enviada» por hecha

**Medido contra:** `origin/main` = `b186d22cd639b67e1d279239f488478040293842` · 2026-12-23T21:01:22Z (hora de GitHub). La rama
sale de la 2155t (`8291e847d`).

A9: comprobación → `tests/scrum2155u-whatsapp-que-no-llego.test.mjs`

Mutaciones: catálogo → `tests/scrum2155u-whatsapp-que-no-llego.test.mjs` (3 en `MUTACIONES_QUE_ME_TUMBAN`, las 3 caen).

**Skill UI:** cargada

**El hueco que dejó la 2155t, y que cierra esta rama.** La ficha recibe en `waDelivery` solo el ÚLTIMO WhatsApp. Con uno
entregado, un reenvío fallido y además el correo rebotado, la 2155t pinta «Enviada» sin hacer, y al cliente sí le llegó.

**Qué entra.**
- `GET /admin/quotes/:id` añade `whatsappEnviado` (sí o no): si algún WhatsApp de ese presupuesto salió. Solo lectura,
  filtrado por empresa. «Salió» es `SENT_OR_MORE`, la regla que ya usa la factura.
- Un WhatsApp fallido se trata como un correo rebotado: si es lo único que consta, «Enviada» no se da por hecha.

**GO del fundador** para subirlo: «sube el 2155», transcripción `ed676fd1-feb4-4658-bda2-01f4bf9fb3fc.jsonl`, uuid
`493b0dc2-e1bc-4900-b018-7eb29a2c2dfa`, 2026-12-23T21:13:37.166Z, origen humano. Sube junto con la 2155t, en su misma rama.

**Qué no cambia.** Ni envíos, ni el registro de WhatsApp, ni el estado guardado, ni el esquema, ni un texto. El primer límite
de la 2155t deja de valer; el segundo sigue.

| aceptación | dónde se ve |
|---|---|
| Otra empresa, entregado con reenvío fallido, y además con el correo rebotado | `tests/scrum2155u-whatsapp-que-no-llego.test.mjs`, por la app entera |
| Visto en yaqu.app | NO HECHO → S4, al desplegar |

## SCRUM-2155v · S4 · un correo que no salió no da «Enviada» por hecha, y fuera la franja vacía

**Medido contra:** `origin/main` = `a47acd2554fdcd12721622b4906273450411fb05` · 2026-12-23T21:58:04Z (hora de GitHub).

A9: comprobación → `tests/scrum2155v-correo-no-enviado-y-franja.test.mjs`

Mutaciones: catálogo → `tests/scrum2155v-correo-no-enviado-y-franja.test.mjs` (2 en `MUTACIONES_QUE_ME_TUMBAN`, las 2 caen).

**Skill UI:** cargada

Las dos dudas del QA de #3890 (c.24421).

**1. «Correo: No enviado» y «Enviada» hecha a la vez.** Contradecía el punto 3 del ticket. A «Enviado» solo se pasa cuando un
envío sale, así que ese caso es un correo que rebotó y un reintento que ni salió: al cliente no consta que le llegara. Ahora
«Enviada» queda como el paso que toca. Si antes llegó por correo o por WhatsApp, sigue hecha. Cierra el segundo límite de la 2155t.

**2. La franja vacía sobre «Estado».** Era la caja de confirmar «Eliminar presupuesto» (SCRUM-1897b): su contenido estaba
oculto, pero ella conservaba el relleno de sección, 37 px. Salía a todos los anchos cuando se puede eliminar. Ahora se oculta
con su contenido y vuelve al pulsar «Eliminar presupuesto».

**Qué no cambia.** `src/` no se toca: ni envíos, ni estados guardados. Ningún texto nuevo.

**Límite que se declara.** Un envío que salió sin dejar constancia, seguido de un correo que falla, también se ve sin hacer.

| aceptación | dónde se ve |
|---|---|
| Rebote y reintento que no salió; y lo mismo habiendo llegado antes | `tests/scrum2155v-correo-no-enviado-y-franja.test.mjs` |
| Sin franja a 390 y 1280 | el mismo test, y `scripts/capturas-2155-fichas.mjs` |
| Visto en yaqu.app | NO HECHO → S3, al desplegar |

## SCRUM-2155u (zona) · S4 · la prueba de la etiqueta del correo no fijaba su zona

**Medido contra:** `origin/main` = `d5529eb2ca4d6c65d8e023085b05f7830a5c83d8` · 2026-12-23T23:58:38Z (hora de GitHub).

A9: sin fallo que generalice — la clase «una prueba que mide la zona de la máquina» ya la caza el trinquete de zona
(SCRUM-813), que es quien la encontró (run 8988).

Mutaciones: catálogo → `tests/scrum2155t-correo-a-la-vista.test.mjs` (6 en `MUTACIONES_QUE_ME_TUMBAN`, las 6 caen, corridas en Midway).

**El defecto era de la prueba, no del producto.** La etiqueta «Correo: … · 21 dic» sale con el día del reloj de quien mira,
igual que la de WhatsApp. Los intentos de la prueba son de las 09:00Z, que en Midway todavía es el día anterior, y la prueba
exigía «21 dic» sin decir en qué zona: 6 de 12 en rojo allí, 12 de 12 en verde en Kiritimati, Madrid y Canarias.

**Qué cambia.** La prueba fija `Europe/Madrid` antes de cargar nada. Lo que exige no baja: siguen los mismos literales con su
día, y entra una mutación nueva que quita la fecha de la etiqueta y la tumba.

**Qué no cambia.** Ni `src/` ni `public/`.

| aceptación | dónde se ve |
|---|---|
| Verde en Midway, Kiritimati y Madrid | `tests/scrum2155t-correo-a-la-vista.test.mjs`: 12 de 12 en las tres |
| Rojo si cambia la etiqueta o pierde la fecha | su catálogo de mutaciones |

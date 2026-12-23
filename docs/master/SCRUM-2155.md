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
# SCRUM-2155s · S1 · La ficha del presupuesto recibe si salió por correo (solo servidor)

**Medido contra:** `origin/main` = `8f143d91864e6dadfdacbd364f5bc25f42da65c9` · 2026-12-23T18:07:00Z (hora de GitHub).

A9: comprobación → `tests/scrum854-todo-merge-deja-entrada.test.mjs`

Mutaciones: catálogo → `tests/scrum2155s-correo-en-la-ficha.test.mjs`

El registro completo de esta mitad está en `docs/master/SCRUM-1558.md`, tramo «SCRUM-1558b». Se había dejado solo allí
para no chocar con el de S2, y el guard de entrada lo pide también con el número de la rama.

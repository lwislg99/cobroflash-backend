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

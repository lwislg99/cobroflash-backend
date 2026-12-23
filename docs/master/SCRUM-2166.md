# SCRUM-2166 — La factura pregunta antes de enviar: WhatsApp, recordatorio y correo de respaldo

**Puesto:** S2 · **Rama:** `scrum-2166-preguntar-antes-de-enviar-factura` · 23-dic-2026
**Skill UI:** cargada
**Medido contra:** `origin/main` = `c0a421a36e374e60ae69dddbab4b995e2693f883` · 2026-12-23T19:34:11Z
A9: comprobación → `tests/scrum1907b-confirmaciones-de-envio.test.mjs`
Mutaciones: catálogo → `tests/scrum1907b-confirmaciones-de-envio.test.mjs`

## Lo que cambia

En la ficha de la factura, tres envíos salían al primer toque. Ahora preguntan con la pieza que ya existía
(`confirmarEnvio.js`, sin tocarla), y solo «Enviar» sigue. Rutas, destinatarios y plantillas, los mismos.

| botón | pregunta |
|---|---|
| «Enviar por WhatsApp» | «Vas a enviar la factura por WhatsApp a {nombre}.» |
| «Enviar recordatorio de pago» | «Vas a enviar un recordatorio de pago por WhatsApp a {nombre}.» |
| Correo que se ofrece si el WhatsApp falla (2 sitios) | «Vas a enviar la factura por correo a {nombre} · {correo}.» |

Ningún texto nuevo: los firmó el orquestador por delegación en SCRUM-1656 c.23103. En el WhatsApp no sale el número
porque el servidor no manda el móvil a esta ficha (`invoiceAdmin.ts`) y enseñar el fijo podría ser enseñar otro destino.
Sin nombre ni correo que enseñar, no se envía.

**De paso, en la misma barra:** al abrirse la pregunta, los botones vecinos se estiraban a su altura (`waFallbackBar`).

## Censo: los demás envíos al cliente desde pantalla que salen al primer toque

Leído en el código, no pulsado. Población: las llamadas de `public/dashboard/js` a rutas de envío, cruzadas con las rutas de
`src/` que mandan WhatsApp o correo. Es el censo de SCRUM-2166 c.24292, repasado contra el `main` de arriba.

| pantalla y botón | sitio | canal | quién lo arregla |
|---|---|---|---|
| Albarán · enviar para firmar | `albaranDetailView.js` | WhatsApp | SCRUM-2169 (S4) |
| Albarán · enviar por WhatsApp | `albaranDetailView.js` | WhatsApp | SCRUM-2169 (S4) |
| Lista de Trabajos · «Cobrar el resto» | `jobsView.js` | WhatsApp, y crea la factura | SCRUM-2169 (S4) |
| Cobros · reenviar el correo que no salió | `cobrosView.js` | correo | SCRUM-2169 (S4) |

Con 2166 y 2169 dentro no queda ninguno de los censados. Fuera del censo: los `wa.me` (abren el WhatsApp del
profesional), la invitación a un compañero y los envíos automáticos o que dispara el cliente.

## Medido en navegador

`scripts/capturas-2166-factura.mjs`, panel real con datos inventados y un servidor local que no manda nada: 3 escenas, a 390 y
1280. Antes, las 6 enviaban sin preguntar; después, 0 sin preguntar. La pregunta cabe, el foco cae en «Cancelar» y a 390 los
dos botones miden 44 px. Capturas en `docs/master/evidencias/SCRUM-2166/`.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Los dos botones llaman a `confirmarEnvio`: destinatario a la vista y Cancelar no envía nada | `tests/scrum1907b-confirmaciones-de-envio.test.mjs`, 6 casos nuevos, los 6 en rojo antes del arreglo |
| Textos: los ya firmados, ninguno nuevo | el diff: `confirmarEnvio.js` no cambia |
| Prueba en rojo antes y censo de los demás envíos | el mismo test y la tabla de arriba |
| Capturas a 390 y 1280 | `docs/master/evidencias/SCRUM-2166/` |
| El fundador lo aprueba antes de empujar | su GO escrito, abajo |
| Visto en yaqu.app | NO HECHO → QA tras el despliegue |

Queda: en un justificante la pregunta dice «la factura». La palabra «el justificante» está firmada (SCRUM-1656 c.24320) y
vive en la rama de SCRUM-2169; se usa aquí cuando esa rama esté en `main`.

## GO del fundador

«sube el 2166», escrito por él en la ventana del orquestador: 2026-12-23T19:58:08.065Z, transcripción
`ed676fd1-feb4-4658-bda2-01f4bf9fb3fc.jsonl`, uuid `cbcc6fc7-2ea3-4343-850a-c4cb4bd4465f` (leído en su origen por la S2).
Cubre lo que vio: `2e25767b9253e429358788e557e85bc8bc5b1928`. Al traer `main`, el cambio propio de `public/` y `src/` es el
mismo (mismo `git patch-id`, `547fb70b9a85`). «el justificante» en la pregunta va en otra entrega: no lo vio y SCRUM-2169
aún no está en `main`.

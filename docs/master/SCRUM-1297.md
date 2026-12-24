# SCRUM-1297 — Copiar el enlace de un presupuesto cuenta como entregarlo

**Medido contra:** `origin/main` = `c3b199299ed0311f7397d5e8e09cadefba35d928` · 2026-12-24T11:05:43Z (hora de GitHub).

A9: comprobación → `tests/scrum1297-copiar-el-enlace-es-enviar.test.mjs`

Mutaciones: catálogo → `tests/scrum1297-copiar-el-enlace-es-enviar.test.mjs`

**Skill UI:** cargada

**Quién lo decidió.** El fundador, el 27-nov-2026: «4-A» (SCRUM-1297 comentario 22935).

**Qué pasaba.** El panel seguía diciendo «Borrador» de un presupuesto cuyo enlace el profesional ya había copiado, y que el
cliente ya podía firmar.

**Qué cambia.**

- Ruta nueva, `POST /admin/quotes/:id/enlace-copiado`, con la puerta de send-email y filtrada por comercio. Un borrador pasa a
  `sent` y queda una línea `quote_sent` en el historial, con `meta.canal = 'enlace'`. Estado y línea van en la misma transacción.
  Lo que ya no es borrador no cambia. Pendiente de aprobar: 409. No envía nada.
- La ficha copia primero, dentro del toque, y luego avisa al servidor. El único botón que copia el enlace de un presupuesto es
  el de la barra que sale cuando falla el WhatsApp. En las demás pantallas esa barra no cambia.
- La línea de estados dice «Enviada» aunque el WhatsApp fallara antes, que es justo cuando sale ese botón.
- Las líneas de WhatsApp y correo llevan ahora en `meta` su presupuesto y su canal. No se ve en ninguna pantalla.

**Ningún mensaje automático nuevo.** El recordatorio de WhatsApp deja fuera los que solo se entregaron por enlace. Si después se
envía de verdad, sale 24 h después de ese envío. Si el historial no se puede leer, esa pasada no manda nada. Los que quedan
fuera no ocupan sitio en el lote de 50.

**Quién lee `sent` o «no es borrador», y qué le cambia.**

| Quién | Qué cambia en uno entregado por enlace |
|---|---|
| Recordatorio (`reminder.service.ts`) | nada: queda fuera |
| Caducidad (`expire.service.ts`) | caduca al pasar su fecha y el cliente ya no puede firmarlo; no manda nada |
| Correo del día 3 al profesional (`lifecycle.service.ts`) | deja de recibir «aún no has enviado tu primera cotización» |
| Inicio, embudo, servicios y equipo (`metrics.service.ts`, `teamOverview.service.ts`) | cuenta como enviado |
| Embudo del dueño (`embudoDelDueno.ts`) | la línea cuenta como envío de esa semana |
| Portal del cliente (`customerPortal.routes.ts`, J2, solo leído) | el cliente lo ve, con «Ver y responder» |
| Bot (`whatsappIncoming.routes.ts`, `botFlow.service.ts`, J2, solo leído) | si el cliente escribe, lo encuentra como pendiente y puede contestarlo por texto; no escribe él primero |
| Página del enlace, archivar, revisiones | nada: tratan igual borrador y enviado |
| Mantenimiento (`maintenance.service.ts`) | al aplazar o cancelar ya no borra ese presupuesto |

**Límites.**

- Sin portapapeles sale el cuadro del navegador con el enlace: aceptar cuenta como copiar, cancelar no.
- Los envíos anteriores no llevan canal. No les hace falta: solo se excluye lo que tiene línea de enlace.
- Que Postgres serialice dos pulsaciones a la vez no se ha medido contra una base real; el doble comprueba la condición.

| aceptación | dónde se ve |
|---|---|
| Borrador → enviado con una línea | caso ① «borrador» del test |
| Dos veces y dos a la vez → una línea | caso ① «dos veces seguidas» |
| Aceptado, rechazado, caducado sin cambio | caso ① «enviado, aceptado…» |
| Pendiente de aprobación, rechazado | caso ① «pendiente de aprobar» |
| Otro negocio → 404 | caso ① «otro negocio» |
| El recordatorio no alcanza al de solo enlace y sí al enviado después | casos ② |
| Pantalla a 390 y 1280 | banco local con datos inventados, fuera del repo |
| Visto en yaqu.app | NO HECHO → quien lo suba |

**Permiso del fundador (24-dic-2026, 12:29:47Z, en la ventana del orquestador, uuid 9572d566-0ace-4738-ad24-756b272c79f3):** «sí, sube lo
de copiar el enlace y los Top de Inicio lado a lado, y cambia sus pruebas». Con él, tres casos de
`tests/scrum1653-la-llave-no-nace-al-mirar.test.mjs` esperan una petición más, la de apuntar la copia. Siguen comparando la lista exacta.

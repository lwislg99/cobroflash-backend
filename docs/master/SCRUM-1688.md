# SCRUM-1688 — El parte firmado se manda al cliente por WhatsApp desde un botón

**Puesto:** S1 · **Rama:** `scrum-1688-parte-firmado-por-whatsapp` · 23-dic-2026
**Skill UI:** cargada
**Medido contra:** `origin/main` = `9efcb5bf8f2fb05a6c0d2a5ccdda143e9c863cc2` · 2026-12-23T13:01:40Z (cabecera `Date:` de `gh api -i zen`)
A9: comprobación → `tests/scrum1688-parte-firmado-por-whatsapp.test.mjs`
Mutaciones: catálogo → `tests/scrum1688-parte-firmado-por-whatsapp.test.mjs`

Decisión del fundador del 23-dic-2026: la copia del parte firmado no sale sola. Hay un botón en el parte y una
confirmación con el cliente y su teléfono delante. Sustituye a lo que esta misma rama hacía antes (mandarla al firmar),
que no llegó a `main`.

## Lo que cambia

- **Firmar un parte no manda nada.** El disparo se ha quitado de la ruta de la firma; no queda detrás de un interruptor.
- **Botón «Enviar por WhatsApp»** en la ficha, sólo con la firma del cliente. Pregunta a quién y a qué teléfono, y sólo
  «Sí, enviar» manda. Es la confirmación de SCRUM-1907b (`confirmarEnvio.js`) con la pregunta del parte.
- **La pregunta y el envío leen el mismo destinatario** (`destinatarioDelParte`). Si el parte y su trabajo dicen clientes
  distintos, no se le manda a ninguno: el PDF nombra al del parte.
- **Una vez por parte y teléfono, sin columna nueva.** Lo dicen las filas de `whatsapp_messages`. Dos toques o dos
  pestañas se cierran con un cerrojo corto por parte y una fila `queued` mientras se habla con Meta. Enviado, el botón
  deja paso a la fecha y la hora; vuelve si WhatsApp lo da por fallido o si cambia el teléfono del cliente.
- **Sin respuesta de Meta** no se sabe si salió: se dice, y durante 10 minutos no se manda otro.
- **Canal:** ventana de 24 h abierta, el PDF como documento; cerrada, la plantilla `albaran_firmado_es`.
- **Quién puede:** lo mismo que en el albarán. Plan activo, sin rol; el técnico, sólo en los partes de sus trabajos.
- **Horario:** no aplica. La regla J6 (`docs/YAQU_MASTER.md`, línea 326) pide 09:00-21:00 a los «automatismos», y esto lo
  pulsa una persona; el envío manual del albarán tampoco lo mira. Decidido por el orquestador el 23-dic-2026.
- El tope por cliente y día, la baja, el botón de emergencia y el silencio son los de siempre.
- `sendWhatsAppDocument` admite un `media_id` además de un enlace: el PDF sólo se sirve con sesión.

Textos firmados por el orquestador por delegación (SCRUM-1656 c.21978). Sin plantilla nueva y sin esquema.

## Límites

- El cerrojo de Postgres no se ha probado contra una base real: el test usa la base doblada y prueba lo que decide la
  fila `queued`. El patrón es el de la reserva de plantillas (SCRUM-1513), que sí se midió.
- Si el proceso muere a mitad de un envío, queda una fila `queued` y a los 10 minutos se puede volver a mandar.
- La ficha del cliente enseña estos mensajes con «—» en la columna del documento, igual que los albaranes.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Firmar un parte no manda ningún mensaje | `tests/scrum1688-parte-firmado-por-whatsapp.test.mjs`, «firmar un parte no manda NADA»; cae si se repone el disparo |
| Botón sólo con el parte firmado por el cliente, y pregunta con nombre y teléfono | el mismo test, los tres casos «PANTALLA»; `docs/master/evidencias/SCRUM-1688/` (390 y 1280) |
| Sin teléfono no manda nada y lo dice | el mismo test, «un cliente sin teléfono…» y «PANTALLA: sin teléfono…» |
| Doble toque o dos pestañas: un mensaje | el mismo test, «dos toques a la vez» y «ya enviado: otra pestaña…» |
| Después se ve que se envió y cuándo | el mismo test, y `enviado-390.png` / `enviado-1280.png` |
| Prueba en yaqu.app | NO HECHO → el orquestador, cuando esté desplegado |

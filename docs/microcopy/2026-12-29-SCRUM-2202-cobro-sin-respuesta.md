# Al cobrar un trabajo, cuando no se sabe si ha salido

**Aprobado por el fundador** el 2026-12-29 — SCRUM-2202 (16:15:32.387Z, ventana del orquestador, uuid
`4245b0e7-9eee-4b0b-a95a-c72b94e31c76`; sin comentario propio en Jira): «sí, que al cobrar un trabajo diga que no sabe si ha salido cuando se corta la
conexión, cambia las pruebas que esperan la frase de antes y súbelo». La frase y el dato de que vio este texto en la tarjeta `cobro-red-cortada-28dic`
los transmite el orquestador en su encargo.

## 1 · «Cobrar el resto», sin respuesta clara

`public/dashboard/js/api.js`, `ENVIO_NO_SE_SABE.cobro`. Sale en ámbar en la ficha del trabajo y en el aviso flotante de la lista de trabajos.

> No sabemos si el cobro ha salido. Míralo en Cobros antes de volver a intentarlo.

Solo con la conexión cortada, el plazo vencido o un fallo del servidor sin motivo. Si el servidor da un motivo, se lee ese motivo, en rojo.

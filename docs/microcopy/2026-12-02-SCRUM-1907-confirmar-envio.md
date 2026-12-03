# La confirmación con el destinatario antes de enviar al cliente · SCRUM-1907b

**Aprobado por el orquestador por delegación del fundador** el 2026-12-02 — SCRUM-1656 comentario 23103.

**Firmado por el orquestador** el 2-dic-2026 con la delegación general de firma del fundador
(**SCRUM-1656**, uso **nº27**; la delegación en c.21978). Los propuso S2 en la obra de SCRUM-1907b; el
orquestador contestó «FIRMADOS tal cual … No cambies letra». Lo escribe aquí la sesión que los aplica
(S2): es quien los aplicó contando que se firmaron, no la firma; la firma es el registro del uso nº27.

Se pintan en `public/dashboard/js/confirmarEnvio.js` (`CONFIRMAR_ENVIO_TEXTOS` y `fraseDeEnvio`). La
frase se compone con los huecos {QUÉ}, {CANAL}, {NOMBRE} y {CONTACTO}; sin contacto sale L1b, y sin
nombre {NOMBRE} es «este cliente» (L1c). Sin nombre NI contacto no hay frase y no se envía (fail-closed).

## Textos aprobados, literales

> Vas a enviar {QUÉ} por {CANAL} a {NOMBRE} · {CONTACTO}.

> Vas a enviar {QUÉ} por {CANAL} a {NOMBRE}.

> este cliente

> el presupuesto

> la factura

> un recordatorio de pago

> el albarán

> el albarán para que lo firme

> la petición de cobro

> WhatsApp

> correo

> Enviar

> Cancelar

## Dónde

En la página y junto al botón que envía (`.alert.info` + `.alb-confirmar-fila`, el patrón de «Entregar y
enviar a firmar»), sin modal y sin título. En «Entregar y enviar a firmar» la frase firmada de SCRUM-993 se
queda tal cual y L1 va DEBAJO.

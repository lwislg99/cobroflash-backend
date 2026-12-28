# Lo que se dice antes de cobrar y de reenviar · SCRUM-2169

**Aprobado por el orquestador por delegación del fundador** el 2026-12-23 — SCRUM-1656 comentario 24320.

**Aprobado por el orquestador por delegación del fundador** el 2026-12-23 — SCRUM-1656 comentario 24321.

La delegación general de firma está en SCRUM-1656 comentario 21978. Los aplica S4, que es quien cuenta que se firmaron,
no la firma: los números de los comentarios los dio el orquestador.

## Textos aprobados, literales

> Esto genera la factura de lo que queda por cobrar. Una factura generada no se puede editar ni borrar.

Comentario 24320. Delante de la pregunta de «Cobrar el resto», en la lista de Trabajos y en la ficha del trabajo, cuando
el siguiente tramo es todo lo pendiente (`public/dashboard/js/confirmarEnvio.js`, `COBRO_TEXTOS.resto`).

> Esto genera la factura del siguiente cobro. Una factura generada no se puede editar ni borrar.

Comentario 24321. En el mismo sitio, cuando queda más de un tramo o la pantalla no puede saberlo (`COBRO_TEXTOS.siguiente`).

> el justificante

Comentario 24320. Qué se envía, en Cobros, cuando lo que no salió es un justificante: «Vas a enviar el justificante por
correo a…» (`CONFIRMAR_ENVIO_TEXTOS.que.justificante`).

## Con el importe · SCRUM-2169b

**Pedido por Luis** en la ventana del orquestador, 2026-12-28: «sí, que la pregunta antes de cobrar diga el importe de la factura, cambia
esa prueba y súbelo». Textos del orquestador; firma: SCRUM-1656 comentario ______ (lo pone él).

> Esto genera la factura del siguiente cobro, de {importe}. Una factura generada no se puede editar ni borrar.

`COBRO_TEXTOS.siguienteConImporte`. `{importe}` es el de la factura que va a salir: «605,00 €».

> Esto genera la factura de lo que queda por cobrar, {importe}. Una factura generada no se puede editar ni borrar.

`COBRO_TEXTOS.restoConImporte`, cuando esa factura es todo lo pendiente. Si no se sabe el importe, salen las dos de arriba, sin él.

## Lo que no cambia

El resto de la frase y los dos botones son los de SCRUM-1656 comentario 23103 (la ficha de SCRUM-1907).

# Fusionar dos clientes: el motivo cuando una factura no tiene guardados sus datos · SCRUM-1058

**Aprobado por el fundador** el 2026-10-23 — SCRUM-1058 comentario 20493.

El comentario lo transcribe el orquestador del equipo de Javier: «Firmo», dado en el chat el 23-oct-2026 a la propuesta
de J2 del comentario 20484. Lo escribe aquí la sesión que lo aplica (jv-j2ha, J2) el 2026-12-17, cuando entra en el
código: entre la firma y la obra se esperó a que se decidiera el carril de `fusionClientes.ts`. Por eso la fecha del
nombre de este fichero es la de aplicarlo y la de la firma es la de arriba.

## Texto aprobado, literal

> No se puede fusionar: una factura del cliente que desaparece no tiene guardados su nombre y su NIF.

## Dónde se pinta

`public/dashboard/js/customerDetailView.js`, `FUSION_CLIENTE.TEXTOS.MOTIVOS.factura_sin_congelar`: el aviso del modal
«Fusionar con otro cliente» de la ficha del cliente, sólo para el rol admin. Sale en dos momentos, con el mismo texto:
cuando la previsualización ya viene bloqueada, y si el servidor contesta 409 `factura_sin_congelar` al confirmar.

## Qué cambió y por qué

Sustituye al motivo `factura_emitida`, firmado en SCRUM-1126 («No se puede fusionar: uno de los dos tiene una factura
emitida, y una factura emitida no se modifica.»). Con la opción A (SCRUM-1058 comentario 20474) esa frase deja de ser
verdad: las facturas emitidas del cliente que desaparece se enlazan al que se queda, y sólo bloquea la que no tiene
guardado el nombre de su cliente. La ficha de SCRUM-1126 no se toca.

## Queda sin firmar

La línea `todoPasa` del mismo modal (SCRUM-1126) enumera lo que pasa al cliente que se queda y no nombra las facturas
ni los equipos, que ahora también pasan. Es texto firmado: no se ha tocado y necesita una firma nueva.

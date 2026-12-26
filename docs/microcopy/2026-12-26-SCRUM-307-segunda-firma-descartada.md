# Se firmó dos veces y vale la primera

**Aprobado por el fundador** el 2026-12-26 — SCRUM-307 comentario 25034.

El sí, escrito por Luis en la ventana del orquestador (2026-12-26T18:00:20Z, uuid 6e5c1593-9ec4-48fb-8f88-fccea47fb7de) y transmitido por el orquestador: «sí, que el recuadro de la firma se cierre solo cuando suba, y cambia esas cuatro pruebas». El texto literal del aviso no está en ese comentario ni en el 24994: iba en la tarjeta del panel a la que responde (`firma-sin-red-cierra-24dic`).

## Aviso al subir la firma de un parte o de un albarán

`public/dashboard/js/colaDeFirmas.js` (`decirQueValeLaAnterior`), en el aviso de abajo de siempre, en ámbar. Sale cuando se ha dado una segunda firma y el servidor ya se había quedado con la primera.

> Ya había subido la firma anterior. Es la que vale.

- Si no se sabe cuál de las dos se quedó el servidor, no sale.
- Si vale la segunda, no sale.

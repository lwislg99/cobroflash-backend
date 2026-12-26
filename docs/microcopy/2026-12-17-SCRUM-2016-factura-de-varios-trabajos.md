# La factura que junta varios trabajos, en la ficha del trabajo · SCRUM-2016 (punto 3)

**Aprobado por el orquestador por delegación del fundador** el 2026-12-17 — SCRUM-1656 comentario 23750.

Lo aplica la S4 el 2026-12-17, en `public/dashboard/js/jobCobroHuecos.js` (`avisoVariosTrabajos`). Lo pinta la fila
de la factura en `public/dashboard/js/jobDetailView.js`.

## Texto aprobado, literal

> Junta varios trabajos: {parteDelTrabajo} son de este.

Ejemplo: «Junta varios trabajos: 100,00 € son de este.»

- **Dónde:** en la fila de la factura, dentro de la ficha del trabajo, debajo del estado, la fecha y el importe.
- **Cuándo sale:** solo si la parte del trabajo no coincide con el total de la factura.
- **La cifra:** `parteDelTrabajo`, con el formato de importe de la casa.
- El resto de la fila no cambia. El importe que se ve sigue siendo el del documento, porque «Marcar pagada» cobra la
  factura entera.

## Lo que queda sin firmar en esta pantalla

Nada nuevo.
